"""Compile the submission and inspect its entry points inside the SARAS runner."""

import ast
import base64
import json
from pathlib import Path
import re
import subprocess
import sys

language, encoded = sys.argv[1:]
source = base64.b64decode(encoded).decode("utf-8")
names = ("count_even", "countEven")
valid = []
if language == "python":
    compile(source, "submission.py", "exec")
    definitions = {node.name: node for node in ast.parse(source).body
                   if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef))}
    for name in names:
        function = definitions.get(name)
        if not isinstance(function, ast.FunctionDef):
            continue
        args = function.args
        positional = len(args.posonlyargs) + len(args.args)
        if ((positional or args.vararg) and positional - len(args.defaults) <= 1
                and None not in args.kw_defaults):
            valid.append(name)
elif language == "java":
    Path("/tmp/Solution.java").write_text(source)
    jvm = ["-J-XX:+UseSerialGC", "-J-XX:ActiveProcessorCount=1", "-J-Xmx64m"]
    subprocess.run(["javac", *jvm, "/tmp/Solution.java"], check=True)
    if Path("/tmp/Solution.class").is_file():
        inspection = subprocess.run(["javap", *jvm, "-public", "-classpath", "/tmp", "Solution"],
                                    capture_output=True, text=True)
        if inspection.returncode:
            sys.exit(2)
        valid = [name for name in names if re.search(r"\bint " + name + r"\(int\[\]\)", inspection.stdout)]
elif language == "c":
    Path("/tmp/solution.c").write_text(source)
    subprocess.run(["gcc", "-fsyntax-only", "/tmp/solution.c"], check=True)
    for name in names:
        # A separate declaration in the same translation unit checks both argument types.
        check = f"""
#include "/tmp/solution.c"
_Static_assert(
    __builtin_types_compatible_p(__typeof__(&{name}), int (*)(int *, int)) ||
    __builtin_types_compatible_p(__typeof__(&{name}), int (*)(const int *, int)),
    "unexpected signature");
"""
        if subprocess.run(["gcc", "-x", "c", "-fsyntax-only", "-"], input=check,
                          text=True, stderr=subprocess.DEVNULL).returncode == 0:
            valid.append(name)
else:
    sys.exit(1)
print(json.dumps(valid))
