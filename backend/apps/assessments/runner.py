"""Runs candidate code against test cases.

Every language below is always offered: like LeetCode or HackerRank, SkillHire runs code on an execution service,
never on the candidate's machine, so what happens to be installed where Django runs doesn't limit the catalog.

CODE_RUNNER picks the service:
  judge0  a Judge0 CE server (self-hosted from runner/, or hosted on RapidAPI). Sandboxed. Use it in production.
  piston  a Piston server (self-hosted from runner/). Sandboxed.
  local   child processes on this machine, with a timeout and resource limits. NOT a sandbox: development only,
          and it can only run the languages whose compilers are installed here.
  auto    (the default) judge0 if JUDGE0_URL is set, else piston if PISTON_URL is set, else local.
"""

import os
import resource
import shutil
import subprocess
import tempfile
import threading
import time
from dataclasses import asdict, dataclass

import requests
from django.conf import settings

# Every language SkillHire can grade, in the order candidates see them. judge0_id is the language's id on a
# Judge0 CE server (GET /languages on yours lists them). "piston" lists the names a Piston runtime may go by (its
# language or one of its aliases). "binary", "compile" and "run" are only for CODE_RUNNER=local.
LANGUAGES = {
    "cpp": {"label": "C++", "judge0_id": 54, "piston": ["c++", "cpp", "g++"], "file": "main.cpp",
            "compile": ["g++", "-O2", "-std=c++17", "-o", "main", "main.cpp"], "run": ["./main"], "binary": "g++"},
    "java": {"label": "Java", "judge0_id": 62, "piston": ["java"], "file": "Main.java", "run": ["java", "Main.java"], "binary": "java"},
    "python": {"label": "Python 3", "judge0_id": 71, "piston": ["python", "python3", "py"], "file": "main.py", "run": ["python3", "-I", "main.py"],
               "binary": "python3"},
    "javascript": {"label": "JavaScript", "judge0_id": 63, "piston": ["javascript", "node", "js"], "file": "main.js", "run": ["node", "main.js"],
                   "binary": "node"},
    "typescript": {"label": "TypeScript", "judge0_id": 74, "piston": ["typescript", "ts"], "file": "main.ts",
                   "compile": ["tsc", "--target", "es2020", "--module", "commonjs", "--types", "node", "main.ts"],
                   "run": ["node", "main.js"], "binary": "tsc"},
    "csharp": {"label": "C#", "judge0_id": 51, "piston": ["csharp", "csharp.net", "cs", "mono"], "file": "main.cs", "compile": ["mcs", "-out:main.exe", "main.cs"],
               "run": ["mono", "main.exe"], "binary": "mcs"},
    "c": {"label": "C", "judge0_id": 50, "piston": ["c", "gcc"], "file": "main.c", "compile": ["gcc", "-O2", "-o", "main", "main.c", "-lm"],
          "run": ["./main"], "binary": "gcc"},
    "go": {"label": "Go", "judge0_id": 60, "piston": ["go", "golang"], "file": "main.go", "compile": ["go", "build", "-o", "main", "main.go"],
           "run": ["./main"], "binary": "go"},
    "kotlin": {"label": "Kotlin", "judge0_id": 78, "piston": ["kotlin", "kt"], "file": "main.kt",
               "compile": ["kotlinc", "main.kt", "-include-runtime", "-d", "main.jar"],
               "run": ["java", "-jar", "main.jar"], "binary": "kotlinc"},
    "swift": {"label": "Swift", "judge0_id": 83, "piston": ["swift"], "file": "main.swift",
              "compile": ["swiftc", "-O", "-o", "main", "main.swift"], "run": ["./main"], "binary": "swiftc"},
    "dart": {"label": "Dart", "judge0_id": 90, "piston": ["dart"], "file": "main.dart", "run": ["dart", "run", "main.dart"],
             "binary": "dart"},
    "rust": {"label": "Rust", "judge0_id": 73, "piston": ["rust", "rs"], "file": "main.rs", "compile": ["rustc", "-O", "-o", "main", "main.rs"],
             "run": ["./main"], "binary": "rustc"},
    "ruby": {"label": "Ruby", "judge0_id": 72, "piston": ["ruby", "rb"], "file": "main.rb", "run": ["ruby", "main.rb"], "binary": "ruby"},
    "php": {"label": "PHP", "judge0_id": 68, "piston": ["php"], "file": "main.php", "run": ["php", "main.php"], "binary": "php"},
    "scala": {"label": "Scala", "judge0_id": 81, "piston": ["scala"], "file": "Main.scala", "compile": ["scalac", "Main.scala"],
              "run": ["scala", "Main"], "binary": "scalac"},
    "haskell": {"label": "Haskell", "judge0_id": 61, "piston": ["haskell", "hs"], "file": "main.hs", "compile": ["ghc", "-O", "-o", "main", "main.hs"],
                "run": ["./main"], "binary": "ghc"},
    "elixir": {"label": "Elixir", "judge0_id": 57, "piston": ["elixir", "exs"], "file": "main.exs", "run": ["elixir", "main.exs"], "binary": "elixir"},
    "r": {"label": "R", "judge0_id": 80, "piston": ["rscript", "r"], "file": "main.r", "run": ["Rscript", "main.r"], "binary": "Rscript"},
    "perl": {"label": "Perl", "judge0_id": 85, "piston": ["perl", "pl"], "file": "main.pl", "run": ["perl", "main.pl"], "binary": "perl"},
    "lua": {"label": "Lua", "judge0_id": 64, "piston": ["lua"], "file": "main.lua", "run": ["lua", "main.lua"], "binary": "lua"},
    "bash": {"label": "Bash", "judge0_id": 46, "piston": ["bash", "sh"], "file": "main.sh", "run": ["bash", "main.sh"], "binary": "bash"},
    "objectivec": {"label": "Objective-C", "judge0_id": 79, "piston": ["objective-c", "objc"], "file": "main.m",
                   "compile": ["sh", "-c", "gcc $(gnustep-config --objc-flags) -o main main.m $(gnustep-config --base-libs)"],
                   "run": ["./main"], "binary": "gnustep-config"},
    "fsharp": {"label": "F#", "judge0_id": 87, "piston": ["fsharp.net", "fsharp", "fs", "f#"], "file": "main.fsx", "run": ["dotnet", "fsi", "--quiet", "main.fsx"],
               "binary": "dotnet"},
    "groovy": {"label": "Groovy", "judge0_id": 88, "piston": ["groovy"], "file": "main.groovy", "run": ["groovy", "main.groovy"],
               "binary": "groovy"},
    "clojure": {"label": "Clojure", "judge0_id": 86, "piston": ["clojure", "clj"], "file": "main.clj", "run": ["clojure", "-M", "main.clj"],
                "binary": "clojure"},
    "erlang": {"label": "Erlang", "judge0_id": 58, "piston": ["erlang", "erl", "escript"], "file": "main.erl", "run": ["escript", "main.erl"],
               "binary": "escript"},
    "ocaml": {"label": "OCaml", "judge0_id": 65, "piston": ["ocaml", "ml"], "file": "main.ml", "compile": ["ocamlopt", "-o", "main", "main.ml"],
              "run": ["./main"], "binary": "ocamlopt"},
    "fortran": {"label": "Fortran", "judge0_id": 59, "piston": ["fortran", "gfortran", "f90"], "file": "main.f90",
                "compile": ["gfortran", "-O2", "-o", "main", "main.f90"], "run": ["./main"], "binary": "gfortran"},
    "pascal": {"label": "Pascal", "judge0_id": 67, "piston": ["pascal", "freepascal", "fpc"], "file": "main.pas", "compile": ["fpc", "-O2", "-omain", "main.pas"],
               "run": ["./main"], "binary": "fpc"},
    "vbnet": {"label": "Visual Basic .NET", "judge0_id": 84, "piston": ["basic.net", "vb", "vb.net", "visual-basic"], "file": "main.vb",
              "compile": ["vbnc", "-nologo", "-out:main.exe", "main.vb"], "run": ["mono", "main.exe"], "binary": "vbnc"},
    "d": {"label": "D", "judge0_id": 56, "piston": ["d", "dmd"], "file": "main.d", "compile": ["dmd", "-O", "-of=main", "main.d"],
          "run": ["./main"], "binary": "dmd"},
    "octave": {"label": "Octave", "judge0_id": 66, "piston": ["octave", "matlab"], "file": "main.m", "run": ["octave-cli", "--no-gui", "-q", "main.m"],
               "binary": "octave-cli"},
    "lisp": {"label": "Common Lisp", "judge0_id": 55, "piston": ["lisp", "sbcl", "commonlisp", "cl"], "file": "main.lisp", "run": ["sbcl", "--script", "main.lisp"],
             "binary": "sbcl"},
}

# Node, the JVM, Go, .NET, Dart, SBCL and GHC reserve large virtual address ranges, so an address-space cap breaks them.
_MEMORY_CAPPED = {"python", "cpp", "c", "rust", "ruby", "php", "perl", "lua", "bash", "objectivec", "ocaml", "fortran",
                  "pascal"}
_MEMORY_LIMIT = 512 * 1024 * 1024
_OUTPUT_LIMIT = 64 * 1024


@dataclass
class RunResult:
    status: str  # accepted | wrong_answer | runtime_error | compile_error | time_limit | error
    stdout: str = ""
    stderr: str = ""
    time_ms: int = 0


def available_languages():
    """Every language SkillHire grades. The catalog never depends on what this machine has installed."""
    return {key: lang["label"] for key, lang in LANGUAGES.items()}


def runner_mode():
    mode = (settings.CODE_RUNNER or "auto").lower()
    if mode == "auto":
        if settings.JUDGE0_URL:
            return "judge0"
        if settings.PISTON_URL:
            return "piston"
        return "local"
    return mode


def runner_status():
    """Which execution service is in use and which languages it can run right now, for HR's question editor."""
    mode = runner_mode()
    error = ""
    if mode == "judge0":
        runnable = dict.fromkeys(LANGUAGES, True)
    elif mode == "piston":
        try:
            runtimes = _piston_runtimes()
            runnable = {key: _piston_runtime(key, runtimes) is not None for key in LANGUAGES}
        except requests.RequestException as exc:
            runnable, error = dict.fromkeys(LANGUAGES, False), f"Piston is unreachable: {exc}"
    else:
        runnable = {key: bool(shutil.which(lang["binary"])) for key, lang in LANGUAGES.items()}
    return {"mode": mode, "sandboxed": mode != "local", "languages": runnable, "error": error}


def _not_set_up(language):
    return RunResult("error", stderr=(
        f"{LANGUAGES[language]['label']} isn't available on this server right now. Please pick another language."))


def outputs_match(actual, expected):
    def normalise(text):
        return [line.rstrip() for line in text.strip().splitlines()]

    return normalise(actual) == normalise(expected)


def run_code(language, code, stdin="", time_limit=5):
    if language not in LANGUAGES:
        return RunResult("error", stderr=f"Unsupported language: {language}")
    mode = runner_mode()
    if mode == "judge0":
        return _run_judge0(language, code, stdin, time_limit)
    if mode == "piston":
        return _run_piston(language, code, stdin, time_limit)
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
        return _not_set_up(language)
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
        host = requests.utils.urlparse(settings.JUDGE0_URL).hostname or ""
        if host.endswith("rapidapi.com"):  # Judge0's hosted service on RapidAPI: no server to run.
            headers["X-RapidAPI-Key"] = settings.JUDGE0_API_KEY
            headers["X-RapidAPI-Host"] = host
        else:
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


# ---------- Piston ----------

_piston_cache = {"at": 0.0, "runtimes": None}
_piston_lock = threading.Lock()


def _piston_headers():
    headers = {"Content-Type": "application/json"}
    if settings.PISTON_API_KEY:
        headers["Authorization"] = settings.PISTON_API_KEY
    return headers


def _piston_runtimes():
    """The server's installed runtimes, cached for a minute: packages can be added while SkillHire runs."""
    with _piston_lock:
        if _piston_cache["runtimes"] is None or time.monotonic() - _piston_cache["at"] > 60:
            response = requests.get(f"{settings.PISTON_URL.rstrip('/')}/api/v2/runtimes",
                                    headers=_piston_headers(), timeout=10)
            response.raise_for_status()
            _piston_cache.update(at=time.monotonic(), runtimes=response.json())
        return _piston_cache["runtimes"]


def _piston_runtime(language, runtimes):
    """The installed runtime for one of our languages, matched on its name or an alias; newest version wins."""
    names = LANGUAGES[language]["piston"]
    for name in names:
        matches = [r for r in runtimes if r["language"] == name or name in r.get("aliases", [])]
        if matches:
            return max(matches, key=lambda r: [int(p) if p.isdigit() else 0 for p in r["version"].split(".")])
    return None


def _run_piston(language, code, stdin, time_limit):
    try:
        runtime = _piston_runtime(language, _piston_runtimes())
    except requests.RequestException as exc:
        return RunResult("error", stderr=f"Code runner unavailable: {exc}")
    if runtime is None:
        return _not_set_up(language)
    payload = {
        "language": runtime["language"], "version": runtime["version"],
        "files": [{"name": LANGUAGES[language]["file"], "content": code}], "stdin": stdin,
        "compile_timeout": 30000, "run_timeout": time_limit * 1000, "run_memory_limit": _MEMORY_LIMIT,
    }
    started = time.monotonic()
    try:
        response = requests.post(f"{settings.PISTON_URL.rstrip('/')}/api/v2/execute", json=payload,
                                 headers=_piston_headers(), timeout=time_limit + 45)
        response.raise_for_status()
    except requests.RequestException as exc:
        return RunResult("error", stderr=f"Code runner unavailable: {exc}")
    data = response.json()
    compiled = data.get("compile") or {}
    if compiled and compiled.get("code") not in (0, None):
        return RunResult("compile_error", stderr=(compiled.get("stderr") or compiled.get("output") or "")[-_OUTPUT_LIMIT:])
    run = data.get("run") or {}
    elapsed = int(run.get("wall_time") or (time.monotonic() - started) * 1000)
    stdout, stderr = (run.get("stdout") or "")[:_OUTPUT_LIMIT], (run.get("stderr") or "")[-_OUTPUT_LIMIT:]
    if run.get("signal") == "SIGKILL" or run.get("status") in ("TO", "XT"):
        return RunResult("time_limit", stdout, stderr, elapsed)
    if run.get("code") != 0:
        return RunResult("runtime_error", stdout, stderr, elapsed)
    return RunResult("accepted", stdout, stderr, elapsed)
