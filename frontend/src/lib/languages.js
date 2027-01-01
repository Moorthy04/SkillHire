/**
 * What the code editor needs to know about each language the backend can grade (backend/apps/assessments/runner.py
 * LANGUAGES): its Monaco mode, and a starter that reads standard input, used when HR leaves a language's starter
 * code empty. Labels and availability come from the API, since they depend on the server's code runner.
 */
export const LANGUAGES = {
  cpp: {
    monaco: "cpp",
    template: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    // Read the input with cin and print the answer with cout.

    return 0;
}
`,
  },
  java: {
    monaco: "java",
    template: `import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));

        // Read the input with in.readLine() and print the answer with System.out.println.
    }
}
`,
  },
  python: {
    monaco: "python",
    template: `import sys


def main():
    data = sys.stdin.read().split()

    # Read the input from data and print the answer.


if __name__ == "__main__":
    main()
`,
  },
  javascript: {
    monaco: "javascript",
    template: `const lines = require("fs").readFileSync(0, "utf8").trim().split("\\n");

// Read the input from lines and print the answer with console.log.
`,
  },
  typescript: {
    monaco: "typescript",
    template: `const lines: string[] = require("fs").readFileSync(0, "utf8").trim().split("\\n");

// Read the input from lines and print the answer with console.log.
`,
  },
  csharp: {
    monaco: "csharp",
    template: `using System;
using System.Linq;

public class Program {
    public static void Main() {
        // Read the input with Console.ReadLine() and print the answer with Console.WriteLine.
    }
}
`,
  },
  c: {
    monaco: "c",
    template: `#include <stdio.h>

int main(void) {
    // Read the input with scanf and print the answer with printf.

    return 0;
}
`,
  },
  go: {
    monaco: "go",
    template: `package main

import (
	"bufio"
	"fmt"
	"os"
)

func main() {
	in := bufio.NewReader(os.Stdin)
	out := bufio.NewWriter(os.Stdout)
	defer out.Flush()

	// Read the input with fmt.Fscan(in, &x) and print the answer with fmt.Fprintln(out, ...).
	_ = in
}
`,
  },
  kotlin: {
    monaco: "kotlin",
    template: `fun main() {
    // Read the input with readLine() and print the answer with println.
}
`,
  },
  swift: {
    monaco: "swift",
    template: `import Foundation

// Read the input with readLine() and print the answer with print.
`,
  },
  dart: {
    monaco: "dart",
    template: `import 'dart:io';

void main() {
  final line = stdin.readLineSync();

  // Read the input with stdin.readLineSync() and print the answer with print.
}
`,
  },
  rust: {
    monaco: "rust",
    template: `use std::io::{self, Read};

fn main() {
    let mut input = String::new();
    io::stdin().read_to_string(&mut input).unwrap();

    // Read the input from input and print the answer with println!.
}
`,
  },
  ruby: {
    monaco: "ruby",
    template: `input = $stdin.read.split

# Read the input from input and print the answer with puts.
`,
  },
  php: {
    monaco: "php",
    template: `<?php
$input = trim(stream_get_contents(STDIN));

// Read the input from $input and print the answer with echo.
`,
  },
  scala: {
    monaco: "scala",
    template: `object Main {
  def main(args: Array[String]): Unit = {
    val lines = scala.io.Source.stdin.getLines().toList

    // Read the input from lines and print the answer with println.
  }
}
`,
  },
  haskell: {
    monaco: "plaintext",
    template: `main :: IO ()
main = do
  input <- getContents
  -- Read the input and print the answer with putStrLn.
  return ()
`,
  },
  elixir: {
    monaco: "elixir",
    template: `input = IO.read(:stdio, :eof)

# Read the input and print the answer with IO.puts.
`,
  },
  r: {
    monaco: "r",
    template: `lines <- readLines(file("stdin"))

# Read the input from lines and print the answer with cat.
`,
  },
  perl: {
    monaco: "perl",
    template: `use strict;
use warnings;

my @lines = <STDIN>;

# Read the input from @lines and print the answer with print.
`,
  },
  lua: {
    monaco: "lua",
    template: `local input = io.read("a")

-- Read the input and print the answer with print.
`,
  },
  bash: {
    monaco: "shell",
    template: `#!/usr/bin/env bash

# Read the input with read and print the answer with echo.
read -r line
`,
  },
  objectivec: {
    monaco: "objective-c",
    template: `#import <Foundation/Foundation.h>
#include <stdio.h>

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        // Read the input with scanf and print the answer with printf.
    }
    return 0;
}
`,
  },
  fsharp: {
    monaco: "fsharp",
    template: `open System

let input = Console.In.ReadToEnd()

// Read the input and print the answer with printfn.
`,
  },
  groovy: {
    monaco: "java",
    template: `def input = System.in.newReader()

// Read the input with input.readLine() and print the answer with println.
`,
  },
  clojure: {
    monaco: "clojure",
    template: `;; Read the input with (read-line) and print the answer with println.
(let [line (read-line)]
  )
`,
  },
  erlang: {
    monaco: "plaintext",
    template: `%% Run with escript: main/1 is the entry point.
main(_) ->
    Line = io:get_line(""),
    %% Read the input with io:get_line and print the answer with io:format.
    ok.
`,
  },
  ocaml: {
    monaco: "fsharp",
    template: `let () =
  let line = input_line stdin in
  (* Read the input with input_line and print the answer with print_endline. *)
  ignore line
`,
  },
  fortran: {
    monaco: "plaintext",
    template: `program main
  implicit none

  ! Read the input with read(*, *) and print the answer with print *.

end program main
`,
  },
  pascal: {
    monaco: "pascal",
    template: `program Main;

var
  line: string;

begin
  ReadLn(line);
  { Read the input with ReadLn and print the answer with WriteLn. }
end.
`,
  },
  vbnet: {
    monaco: "vb",
    template: `Imports System

Module Main
    Sub Main()
        Dim line As String = Console.ReadLine()

        ' Read the input with Console.ReadLine and print the answer with Console.WriteLine.
    End Sub
End Module
`,
  },
  d: {
    monaco: "cpp",
    template: `import std.stdio;

void main() {
    // Read the input with readln and print the answer with writeln.
    auto line = readln();
}
`,
  },
  octave: {
    monaco: "plaintext",
    template: `% Read the input with fgetl(stdin) and print the answer with disp or printf.
line = fgetl(stdin);
`,
  },
  lisp: {
    monaco: "scheme",
    template: `;; Read the input with (read-line) and print the answer with format.
(let ((line (read-line *standard-input* nil)))
  (declare (ignorable line)))
`,
  },
};

/**
 * Database problems (backend/apps/assessments/data_runner.py): the same tables on every engine. SQL engines start from
 * a comment; pandas starts from a solve() whose parameters are the problem's tables, as on LeetCode.
 */
export const ENGINES = {
  mysql: { monaco: "mysql", comment: "MySQL" },
  postgresql: { monaco: "pgsql", comment: "PostgreSQL" },
  mssql: { monaco: "sql", comment: "SQL Server (T-SQL)" },
  oracle: { monaco: "sql", comment: "Oracle (no trailing semicolon needed)" },
  sqlite: { monaco: "sql", comment: "SQLite" },
  pandas: { monaco: "python" },
};

export const isProblem = (question) => question?.kind === "coding" || question?.kind === "database";

function engineStarter(question, key) {
  if (key === "pandas") {
    const params = (question.schema ?? []).map((t) => `${t.name}: pd.DataFrame`).join(", ");
    return `import pandas as pd


def solve(${params}) -> pd.DataFrame:
    # Return the result table as a DataFrame.
    ...
`;
  }
  return `-- ${ENGINES[key]?.comment ?? "SQL"}: write one query that returns the result table.

SELECT
`;
}

export const monacoLanguage = (key) => LANGUAGES[key]?.monaco ?? ENGINES[key]?.monaco ?? "plaintext";

/** The code a candidate starts from: HR's starter code for the language, or the language's own template. */
export const starterFor = (question, key) =>
  question.starter_code?.[key] ||
  (question.kind === "database" ? engineStarter(question, key) : LANGUAGES[key]?.template || "");

/** `keys` in the order the server lists languages, so every picker shows them the same way. */
export function inCatalogOrder(keys, labels) {
  const order = Object.keys(labels ?? {});
  const rank = (k) => (order.includes(k) ? order.indexOf(k) : order.length);
  return [...keys].sort((a, b) => rank(a) - rank(b));
}
