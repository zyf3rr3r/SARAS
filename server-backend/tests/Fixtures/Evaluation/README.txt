SARAS Programming Test 01 - Count Even Numbers (controlled demonstration)

Task: Implement count_even(numbers). Return the number of even integers
in a list. Zero and negative even integers count as even.

Rubric (20 points):
- Valid Python syntax: 4 points
- Correct top-level count_even(numbers) function signature: 4 points
- 6 deterministic functional tests, 2 points each: 12 points

IMPORTANT SECURITY NOTE:
The checker executes ONLY the two included sample Python files after
verifying their exact SHA-256 hashes. It will not execute edited or arbitrary
student code. Future SARAS student-code testing requires securely isolated
execution with resource limits, such as a hardened Docker-based runner.
Do not use this checker to execute unknown student uploads on your own PC.

Requirements: Windows PowerShell, Python 3.10+, Ollama available locally
for AI feedback (no additional Python packages needed).

Extract the ZIP into Downloads\SARAS_Programming_Test01.
Open PowerShell:

cd "$env:USERPROFILE\Downloads\SARAS_Programming_Test01"

# First test: correct sample, no Ollama
py .\saras_programming_test01.py --file .\SARAS_Programming_01_Correct.py --expected 20 --no-ai

# Second test: buggy sample, no Ollama
py .\saras_programming_test01.py --file .\SARAS_Programming_01_Buggy.py --expected 16 --no-ai

# Third test: ask local Qwen3.5:4B for feedback on buggy code
py .\saras_programming_test01.py --file .\SARAS_Programming_01_Buggy.py --expected 16 --model qwen3.5:4b

The script saves a *.evaluation.json report next to each tested file.
