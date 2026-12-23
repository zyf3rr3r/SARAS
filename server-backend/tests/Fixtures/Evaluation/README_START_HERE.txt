SARAS DATABASE TEST 01 - MARIADB / XAMPP
=======================================
A controlled demo for SARAS's Database (.sql) competency assessment.

REQUIREMENTS
- Windows PowerShell, Python 3, XAMPP MariaDB running.
- MariaDB CLI at C:\xampp\mysql\bin\mysql.exe (already found in your tests).
- Administrative access to the local MariaDB ONLY for one-time demo setup/cleanup.
- Ollama running locally at http://localhost:11434 for the AI portion.
- No extra pip packages are necessary.

HOW TO RUN
1. Extract this ZIP into:
   C:\Users\gabri\Downloads\SARAS_SQL_Test01
2. Open PowerShell and enter:
   cd "$env:USERPROFILE\Downloads\SARAS_SQL_Test01"
3. Create a NEW randomly named disposable database and restricted localhost-only account:
   py .\setup_saras_sql_test01.py
   If the MariaDB administrator account requires a password:
   py .\setup_saras_sql_test01.py --ask-root-password
4. Check the correct demo script:
   py .\saras_sql_test01.py --file .\SARAS_SQL_Test01_Correct.sql --expected 20 --no-ai
5. Check the buggy demo script:
   py .\saras_sql_test01.py --file .\SARAS_SQL_Test01_Buggy.sql --expected 12 --no-ai
6. Check the buggy script WITH local AI feedback:
   py .\saras_sql_test01.py --file .\SARAS_SQL_Test01_Buggy.sql --expected 12 --model qwen3.5:4b
7. When finished (optional but recommended), remove the generated demo DB and user:
   py .\cleanup_saras_sql_test01.py --yes

ASSIGNMENT
Create a `students` table:
- student_id INT PRIMARY KEY NOT NULL
- full_name VARCHAR(100) NOT NULL
- year_level INT NOT NULL
Insert the four required records from the task's reference script (unordered).
Write SELECT student_id, full_name for year_level=2 sorted by student_id ASC.

RUBRIC (20 points)
- Required students table: 4
- Correct columns, types, and key: 4
- Four exact reference records: 4
- SELECT student_id, full_name: 4
- Correct year-level filtering and ascending sorting: 4

EXPECTED SCORES
Correct.sql = 20/20.
Buggy.sql = 12/20; full_name is VARCHAR(50), filter includes extra rows,
and sorting is descending.

SAFETY AND LIMITATIONS
- The setup creates a new DB such as saras_sql_t01_a1b2c3d4; it does
  not touch SARAS application databases or other existing databases.
- A generated low-privilege account can read/write and create/drop tables
  ONLY in this isolated DB. It has no global privileges.
- Only the TWO supplied sample .sql files, validated by exact SHA-256
  hashes, can be executed by the evaluator. Modified/arbitrary files are
  rejected, EVEN IF you rename them to the expected filename.
- This is NOT a production sandbox for arbitrary student submissions.
  Production needs isolated disposable DB containers/process boundaries,
  query timeouts, tight per-task permissions, resource limits, secure audit
  records, and a trusted assessment reference dataset.
- This SQL parser checks only the two supplied files against the sample task.
- The generated JSON config contains a random local demo password. Do NOT
  share it in chat, publish it on GitHub, or commit it to a repo.
- SQLite is not used: checks run against your actual local MariaDB server.
- Objective scores are backend-calculated. The LLM only writes feedback.
- Faculty/proctor validation remains required.
