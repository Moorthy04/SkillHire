#!/usr/bin/env python3
"""Install the Piston packages SkillHire's languages need (or, with --all, every package Piston offers).

    ./install-piston.py                     # against http://localhost:2000
    ./install-piston.py --url http://runner:2000 --all

Safe to run again: installed packages are skipped. Afterwards HR's question editor shows which languages run.
"""

import argparse
import json
import sys
import urllib.error
import urllib.request

# Piston package names (a package can provide several languages: gcc gives C, C++, D and Fortran).
WANTED = [
    "gcc", "java", "python", "node", "typescript", "mono", "dotnet", "go", "kotlin", "swift", "dart", "rust",
    "ruby", "php", "scala", "haskell", "elixir", "rscript", "perl", "lua", "bash", "objective-c", "groovy",
    "clojure", "erlang", "ocaml", "pascal", "freepascal", "dmd", "octave", "lisp", "sqlite3",
]


def call(url, payload=None, timeout=60):
    request = urllib.request.Request(url, method="POST" if payload else "GET",
                                     data=json.dumps(payload).encode() if payload else None,
                                     headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return json.load(response)


def version_key(version):
    return [int(part) if part.isdigit() else 0 for part in version.split(".")]


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--url", default="http://localhost:2000")
    parser.add_argument("--all", action="store_true", help="install the newest version of every package")
    args = parser.parse_args()
    base = args.url.rstrip("/")

    packages = call(f"{base}/api/v2/packages")
    newest = {}
    for package in packages:
        name = package["language"]
        if name not in newest or version_key(package["language_version"]) > version_key(newest[name]["language_version"]):
            newest[name] = package
    names = sorted(newest) if args.all else [n for n in WANTED if n in newest]
    missing = [] if args.all else [n for n in WANTED if n not in newest]

    for name in names:
        package = newest[name]
        if package["installed"]:
            print(f"  {name} {package['language_version']}: already installed")
            continue
        print(f"  {name} {package['language_version']}: installing...", flush=True)
        try:
            call(f"{base}/api/v2/packages", {"language": name, "version": package["language_version"]}, timeout=900)
        except urllib.error.HTTPError as exc:
            print(f"    failed: {exc.read().decode(errors='replace')[:200]}", file=sys.stderr)
    if missing:
        print(f"Not offered by this Piston repository (skipped): {', '.join(missing)}")


if __name__ == "__main__":
    main()
