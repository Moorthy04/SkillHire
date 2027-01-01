"""Runs candidate code against test cases.

CODE_RUNNER=judge0 sends code to a Judge0 server, which sandboxes it. Use it in production.
CODE_RUNNER=local runs code as a child process on this machine with a timeout and resource
limits. It is NOT a sandbox and exists only so the coding round works in development.
"""

import os
import resource
import shutil
import subprocess
import tempfile
import time
from dataclasses import asdict, dataclass

import requests
from django.conf import settings

# Every language SkillHire can grade, in the order candidates see them. judge0_id is the language's id on a
# Judge0 CE server (GET /languages on yours lists them). "binary" is what must be installed for CODE_RUNNER=local;
# a language whose binary is missing is simply not offered on that machine.
LANGUAGES = {
    "cpp": {"label": "C++", "judge0_id": 54, "file": "main.cpp",
            "compile": ["g++", "-O2", "-std=c++17", "-o", "main", "main.cpp"], "run": ["./main"], "binary": "g++"},
    "java": {"label": "Java", "judge0_id": 62, "file": "Main.java", "run": ["java", "Main.java"], "binary": "java"},
    "python": {"label": "Python 3", "judge0_id": 71, "file": "main.py", "run": ["python3", "-I", "main.py"],
               "binary": "python3"},
    "javascript": {"label": "JavaScript", "judge0_id": 63, "file": "main.js", "run": ["node", "main.js"],
                   "binary": "node"},
    "typescript": {"label": "TypeScript", "judge0_id": 74, "file": "main.ts",
                   "compile": ["tsc", "--target", "es2020", "--module", "commonjs", "--types", "node", "main.ts"],
                   "run": ["node", "main.js"], "binary": "tsc"},
    "csharp": {"label": "C#", "judge0_id": 51, "file": "main.cs", "compile": ["mcs", "-out:main.exe", "main.cs"],
               "run": ["mono", "main.exe"], "binary": "mcs"},
    "c": {"label": "C", "judge0_id": 50, "file": "main.c", "compile": ["gcc", "-O2", "-o", "main", "main.c", "-lm"],
          "run": ["./main"], "binary": "gcc"},
    "go": {"label": "Go", "judge0_id": 60, "file": "main.go", "compile": ["go", "build", "-o", "main", "main.go"],
           "run": ["./main"], "binary": "go"},
    "kotlin": {"label": "Kotlin", "judge0_id": 78, "file": "main.kt",
               "compile": ["kotlinc", "main.kt", "-include-runtime", "-d", "main.jar"],
               "run": ["java", "-jar", "main.jar"], "binary": "kotlinc"},
    "swift": {"label": "Swift", "judge0_id": 83, "file": "main.swift",
              "compile": ["swiftc", "-O", "-o", "main", "main.swift"], "run": ["./main"], "binary": "swiftc"},
    "rust": {"label": "Rust", "judge0_id": 73, "file": "main.rs", "compile": ["rustc", "-O", "-o", "main", "main.rs"],
             "run": ["./main"], "binary": "rustc"},
    "ruby": {"label": "Ruby", "judge0_id": 72, "file": "main.rb", "run": ["ruby", "main.rb"], "binary": "ruby"},
    "php": {"label": "PHP", "judge0_id": 68, "file": "main.php", "run": ["php", "main.php"], "binary": "php"},
    "scala": {"label": "Scala", "judge0_id": 81, "file": "Main.scala", "compile": ["scalac", "Main.scala"],
              "run": ["scala", "Main"], "binary": "scalac"},
    "haskell": {"label": "Haskell", "judge0_id": 61, "file": "main.hs", "compile": ["ghc", "-O", "-o", "main", "main.hs"],
                "run": ["./main"], "binary": "ghc"},
    "elixir": {"label": "Elixir", "judge0_id": 57, "file": "main.exs", "run": ["elixir", "main.exs"], "binary": "elixir"},
    "r": {"label": "R", "judge0_id": 80, "file": "main.r", "run": ["Rscript", "main.r"], "binary": "Rscript"},
    "perl": {"label": "Perl", "judge0_id": 85, "file": "main.pl", "run": ["perl", "main.pl"], "binary": "perl"},
    "lua": {"label": "Lua", "judge0_id": 64, "file": "main.lua", "run": ["lua", "main.lua"], "binary": "lua"},
    "bash": {"label": "Bash", "judge0_id": 46, "file": "main.sh", "run": ["bash", "main.sh"], "binary": "bash"},
}

# Node, the JVM, Go, .NET and GHC reserve large virtual address ranges, so an address-space cap breaks them.
_MEMORY_CAPPED = {"python", "cpp", "c", "rust", "ruby", "php", "perl", "lua", "bash"}
_MEMORY_LIMIT = 512 * 1024 * 1024
_OUTPUT_LIMIT = 64 * 1024


@dataclass
class RunResult:
    status: str  # accepted | wrong_answer | runtime_error | compile_error | time_limit | error
    stdout: str = ""
    stderr: str = ""
    time_ms: int = 0


def available_languages():
    if settings.CODE_RUNNER == "judge0":
        return {key: lang["label"] for key, lang in LANGUAGES.items()}
    return {key: lang["label"] for key, lang in LANGUAGES.items() if shutil.which(lang["binary"])}


def outputs_match(actual, expected):
    def normalise(text):
        return [line.rstrip() for line in text.strip().splitlines()]

    return normalise(actual) == normalise(expected)


def run_code(language, code, stdin="", time_limit=5):
    if language not in LANGUAGES:
        return RunResult("error", stderr=f"Unsupported language: {language}")
    if settings.CODE_RUNNER == "judge0":
        return _run_judge0(language, code, stdin, time_limit)
    return _run_local(language, code, stdin, time_limit)


def run_against(language, code, cases, time_limit=5):
    """Run code on each test case; returns per-case results with pass/fail."""
    results = []
    for case in cases:
        result = run_code(language, code, case.input, time_limit)
        if result.status == "accepted" and not outputs_match(result.stdout, case.expected_output):
            result.status = "wrong_answer"
        results.append({"case_id": case.id, "is_sample": case.is_sample, "weight": case.weight,
                        "passed": result.status == "accepted", **asdict(result)})
        if result.status == "compile_error":
            break  # Every other case would fail the same way.
    return results


def _limits(language, time_limit):
    def apply():
        resource.setrlimit(resource.RLIMIT_CPU, (time_limit, time_limit + 1))
        resource.setrlimit(resource.RLIMIT_FSIZE, (_OUTPUT_LIMIT * 4, _OUTPUT_LIMIT * 4))
        if language in _MEMORY_CAPPED:
            resource.setrlimit(resource.RLIMIT_AS, (_MEMORY_LIMIT, _MEMORY_LIMIT))
        os.setsid()

    return apply


def _run_local(language, code, stdin, time_limit):
    lang = LANGUAGES[language]
    if not shutil.which(lang["binary"]):
        return RunResult("error", stderr=f"{lang['label']} is not installed on this server.")
    env = {"PATH": os.environ.get("PATH", "/usr/bin:/bin"), "HOME": "/tmp", "LANG": "C.UTF-8"}
    with tempfile.TemporaryDirectory(prefix="skillhire-run-") as workdir:
        with open(os.path.join(workdir, lang["file"]), "w") as source:
            source.write(code)
        if "compile" in lang:
            compiled = subprocess.run(lang["compile"], cwd=workdir, capture_output=True, text=True, timeout=30, env=env)
            if compiled.returncode != 0:
                return RunResult("compile_error", stderr=compiled.stderr[-_OUTPUT_LIMIT:])
        started = time.monotonic()
        try:
            proc = subprocess.run(
                lang["run"], cwd=workdir, input=stdin, capture_output=True, text=True,
                timeout=time_limit + 1, env=env, preexec_fn=_limits(language, time_limit),
            )
        except subprocess.TimeoutExpired:
            return RunResult("time_limit", time_ms=int((time.monotonic() - started) * 1000))
        elapsed = int((time.monotonic() - started) * 1000)
    stdout, stderr = proc.stdout[:_OUTPUT_LIMIT], proc.stderr[-_OUTPUT_LIMIT:]
    if proc.returncode < 0 or elapsed > time_limit * 1000:
        return RunResult("time_limit", stdout, stderr, elapsed)
    if proc.returncode != 0:
        return RunResult("runtime_error", stdout, stderr, elapsed)
    return RunResult("accepted", stdout, stderr, elapsed)


_JUDGE0_STATUS = {3: "accepted", 4: "wrong_answer", 5: "time_limit", 6: "compile_error"}


def _run_judge0(language, code, stdin, time_limit):
    headers = {"Content-Type": "application/json"}
    if settings.JUDGE0_API_KEY:
        headers["X-Auth-Token"] = settings.JUDGE0_API_KEY
    payload = {
        "language_id": LANGUAGES[language]["judge0_id"], "source_code": code, "stdin": stdin,
        "cpu_time_limit": time_limit, "memory_limit": _MEMORY_LIMIT // 1024,
    }
    try:
        response = requests.post(
            f"{settings.JUDGE0_URL.rstrip('/')}/submissions?base64_encoded=false&wait=true",
            json=payload, headers=headers, timeout=time_limit + 30,
        )
        response.raise_for_status()
    except requests.RequestException as exc:
        return RunResult("error", stderr=f"Code runner unavailable: {exc}")
    data = response.json()
    status_id = data.get("status", {}).get("id", 13)
    status = _JUDGE0_STATUS.get(status_id, "runtime_error" if 7 <= status_id <= 12 else "error")
    stderr = data.get("compile_output") or data.get("stderr") or ""
    time_ms = int(float(data.get("time") or 0) * 1000)
    return RunResult(status, data.get("stdout") or "", stderr, time_ms)
