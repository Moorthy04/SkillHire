"""SkillHire's pandas sandbox: POST /run {"code", "stdin", "time_limit"} → {"status", "stdout", "stderr", "time_ms"}.

It runs inside a container with no network, a read-only filesystem and a process limit (see docker-compose.yml), and
listens on a Unix socket that SkillHire reaches through a shared folder. Each run is a fresh Python process in an
empty temporary folder with CPU, memory, file-size and process limits. Standard library only.
"""

import json
import os
import resource
import socketserver
import subprocess
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler

SOCKET = os.environ.get("PANDAS_SOCKET", "/run/skillhire/pandas.sock")
PORT = int(os.environ.get("PANDAS_PORT", "0"))  # set to serve TCP instead, for a runner on another host
MEMORY = int(os.environ.get("PANDAS_MEMORY_MB", "1024")) * 1024 * 1024
OUTPUT = 256 * 1024
SLOTS = threading.BoundedSemaphore(int(os.environ.get("PANDAS_WORKERS", "4")))


def run(code, stdin, time_limit):
    time_limit = max(1, min(int(time_limit or 5), 15))

    def limits():
        resource.setrlimit(resource.RLIMIT_CPU, (time_limit, time_limit + 1))
        resource.setrlimit(resource.RLIMIT_AS, (MEMORY, MEMORY))
        resource.setrlimit(resource.RLIMIT_FSIZE, (1024 * 1024, 1024 * 1024))
        resource.setrlimit(resource.RLIMIT_NPROC, (64, 64))
        os.setsid()

    env = {"PATH": "/usr/local/bin:/usr/bin:/bin", "HOME": "/tmp", "LANG": "C.UTF-8", "MPLCONFIGDIR": "/tmp",
           "OPENBLAS_NUM_THREADS": "1", "OMP_NUM_THREADS": "1", "MKL_NUM_THREADS": "1"}
    with tempfile.TemporaryDirectory(prefix="run-") as workdir:
        path = os.path.join(workdir, "main.py")
        with open(path, "w") as source:
            source.write(code)
        started = time.monotonic()
        try:
            proc = subprocess.run(["python3", "-I", path], cwd=workdir, input=stdin, capture_output=True, text=True,
                                  timeout=time_limit + 10, env=env, preexec_fn=limits)
        except subprocess.TimeoutExpired:
            return {"status": "time_limit", "stdout": "", "stderr": "", "time_ms": (time_limit + 10) * 1000}
    elapsed = int((time.monotonic() - started) * 1000)
    status = "accepted" if proc.returncode == 0 else "time_limit" if proc.returncode < 0 else "runtime_error"
    return {"status": status, "stdout": proc.stdout[:OUTPUT], "stderr": proc.stderr[-OUTPUT:], "time_ms": elapsed}


class Handler(BaseHTTPRequestHandler):
    def address_string(self):
        return "sandbox"

    def reply(self, code, body):
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        self.reply(200, {"ok": True}) if self.path == "/health" else self.reply(404, {"error": "not found"})

    def do_POST(self):
        if self.path != "/run":
            return self.reply(404, {"error": "not found"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length > 8 * 1024 * 1024:
                return self.reply(413, {"error": "too large"})
            body = json.loads(self.rfile.read(length) or b"{}")
        except (ValueError, json.JSONDecodeError):
            return self.reply(400, {"error": "bad request"})
        with SLOTS:
            self.reply(200, run(str(body.get("code", "")), str(body.get("stdin", "")), body.get("time_limit", 5)))


class UnixServer(socketserver.ThreadingMixIn, socketserver.UnixStreamServer):
    daemon_threads = True

    def get_request(self):
        request, _ = super().get_request()
        return request, ("sandbox", 0)


class TCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    daemon_threads = True
    allow_reuse_address = True


if __name__ == "__main__":
    if PORT:
        server = TCPServer(("0.0.0.0", PORT), Handler)
        print(f"pandas sandbox on port {PORT}", flush=True)
    else:
        os.makedirs(os.path.dirname(SOCKET), exist_ok=True)
        if os.path.exists(SOCKET):
            os.unlink(SOCKET)
        server = UnixServer(SOCKET, Handler)
        os.chmod(SOCKET, 0o666)  # SkillHire runs as another user on the host
        print(f"pandas sandbox on {SOCKET}", flush=True)
    server.serve_forever()
