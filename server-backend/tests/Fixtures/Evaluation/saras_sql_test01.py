"""SARAS SQL Test 01: evaluate only the two bundled demonstration SQL files.

This is NOT a secure production sandbox for arbitrary student SQL submissions.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import urllib.error
import urllib.request

BASE = Path(__file__).resolve().parent
CONFIG = BASE / 'saras_sql_test01_config.json'
SAFE_FILES = {
    'SARAS_SQL_Test01_Correct.sql': 'a4e597b323e9f29104ecaac861cf5e7289cc0e679e3a0d041f016b460696896d',
    'SARAS_SQL_Test01_Buggy.sql': '876ddcff3f18e91de939919bb79abf74a6382ac74c2bc32745e828e324a56734',
}
EXPECTED_ROWS = [
    ['101', 'Ana Cruz', '1'], ['102', 'Ben Santos', '2'],
    ['103', 'Cara Reyes', '2'], ['104', 'Dan Lim', '3'],
]
EXPECTED_QUERY = [['102', 'Ben Santos'], ['103', 'Cara Reyes']]


def cli(config, statement, *, timeout=12):
    args = [config['mysql_exe'], '--host=localhost', '--protocol=TCP', '--batch', '--raw',
            '--default-character-set=utf8mb4', '--user=' + config['username'],
            '--database=' + config['database']]
    env = os.environ.copy()
    env['MYSQL_PWD'] = config['password']
    try:
        p = subprocess.run(args, input=statement, capture_output=True, text=True,
                           encoding='utf-8', errors='replace', env=env, timeout=timeout)
    except subprocess.TimeoutExpired as exc:
        raise RuntimeError(f'MariaDB CLI timed out after {timeout} seconds') from exc
    if p.returncode:
        raise RuntimeError(p.stderr.strip() or 'MariaDB CLI failed')
    return p.stdout.strip()


def parse_tabular(output):
    lines = output.splitlines()
    if not lines:
        return [], []
    return lines[0].split('\t'), [line.split('\t') for line in lines[1:]]


def evaluate_evidence(schema, data, headings, query_rows, query_sql, table_exists=True):
    schema_by_name = {row[0].lower(): row for row in schema if len(row) == 5}
    desired = {
        'student_id': ('int', 'NULL', 'NO', 'PRI'),
        'full_name': ('varchar', '100', 'NO', ''),
        'year_level': ('int', 'NULL', 'NO', ''),
    }
    def check_field(name, expected):
        row = schema_by_name.get(name)
        if row is None:
            return False
        # information_schema results: column_name, data_type, character_maximum_length, is_nullable, column_key.
        actual = (row[1].lower(), row[2].upper(), row[3].upper(), row[4].upper())
        return actual == expected

    schema_ok = (len(schema_by_name) == 3 and all(check_field(k, v) for k, v in desired.items()))
    data_ok = (data == EXPECTED_ROWS)
    projection_ok = headings == ['student_id', 'full_name']
    # Results plus explicit ORDER BY; merely returning ordered rows doesn't prove ORDER BY was written.
    has_order = bool(re.search(r'\bORDER\s+BY\s+student_id\s+ASC\b', query_sql, re.I))
    query_ok = (projection_ok and query_rows == EXPECTED_QUERY and has_order)
    criteria = [
        dict(id='DB-01', name='Required students table', score=4 if table_exists else 0, maximum=4,
             evidence='students table was created' if table_exists else 'students table not found'),
        dict(id='DB-02', name='Required columns and data types', score=4 if schema_ok else 0, maximum=4,
             evidence='Correct columns, types, lengths, nullability, and primary key' if schema_ok else f'Observed schema: {schema}'),
        dict(id='DB-03', name='Four required records', score=4 if data_ok else 0, maximum=4,
             evidence='All four reference records match' if data_ok else f'Actual rows: {data}'),
        dict(id='DB-04', name='SELECT column projection', score=4 if projection_ok else 0, maximum=4,
             evidence=f'Actual columns: {headings}'),
        dict(id='DB-05', name='Correct filtering and ascending sorting', score=4 if query_ok else 0, maximum=4,
             evidence=f'Actual rows: {query_rows}; explicit ascending ORDER BY: {has_order}'),
    ]
    return criteria


def evaluate(config, sql):
    # Only these two verified, bounded demo scripts may reach MariaDB.
    cli(config, 'DROP TABLE IF EXISTS students;')
    try:
        query_output = cli(config, sql, timeout=15)
    except RuntimeError as exc:
        raise RuntimeError('Bundled SQL demo execution failed: ' + str(exc)) from exc
    headings, query_rows = parse_tabular(query_output)
    schema_sql = '''SELECT COLUMN_NAME, DATA_TYPE,
    COALESCE(CAST(CHARACTER_MAXIMUM_LENGTH AS CHAR), 'NULL') AS L,
    IS_NULLABLE, COALESCE(COLUMN_KEY, '')
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'students'
    ORDER BY ORDINAL_POSITION;'''
    _, schema = parse_tabular(cli(config, schema_sql))
    _, rows = parse_tabular(cli(config, 'SELECT student_id, full_name, year_level FROM students ORDER BY student_id;'))
    # The last statement is a SELECT in both hash-verified demonstration scripts.
    final_query = sql.rsplit(';', 2)[-2] if ';' in sql else sql
    criteria = evaluate_evidence(schema, rows, headings, query_rows, final_query)
    return criteria, {'query_columns': headings, 'query_rows': query_rows,
                      'schema': schema, 'reference_records_matched': rows == EXPECTED_ROWS}


def ai_feedback(model, criteria, score, maximum, url, timeout):
    prompt = (
        'You are the SARAS AI feedback assistant for a controlled SQL assessment.\n'
        'The following criterion scores are already verified by the backend. '
        'Never recalculate or replace them. Do not invent other errors, student intent, or qualitative qualities.\n'
        'Explain only the unmet rubric criteria using the evidence, and give concise actionable feedback.\n'
        'When all criteria pass, state that these verified requirements are satisfied, without judging untested skills.\n'
        'Return ONLY a JSON object with two strings: justification, feedback.\n'
        'Assessment: Create a students table with student_id INT PRIMARY KEY, '
        'full_name VARCHAR(100) NOT NULL, year_level INT NOT NULL; insert four prescribed rows; '
        'list students in year 2 by ascending student_id.\n'
        'Evidence: ' + json.dumps(criteria, ensure_ascii=False) + '\n'
        f'Verified score: {score}/{maximum}.\n'
    )
    payload = {'model': model, 'prompt': prompt, 'stream': False, 'think': False,
               'format': 'json', 'options': {'temperature': 0, 'num_ctx': 4096}}
    endpoint = url.rstrip('/') + '/api/generate'
    request = urllib.request.Request(endpoint, data=json.dumps(payload).encode('utf-8'),
                                     headers={'Content-Type': 'application/json'}, method='POST')
    with urllib.request.urlopen(request, timeout=timeout) as response:
        envelope = json.load(response)
    output = json.loads(envelope['response'])
    if set(output) != {'justification', 'feedback'} or any(not isinstance(output[k], str) or not output[k].strip() for k in output):
        raise ValueError('AI feedback JSON did not match the required two-string schema')
    return output, round(envelope.get('total_duration', 0) / 1e9, 2)


def main():
    parser = argparse.ArgumentParser(description='Evaluate *only* bundled SARAS SQL demonstration submissions')
    parser.add_argument('--file', type=Path, required=True)
    parser.add_argument('--expected', type=int)
    parser.add_argument('--no-ai', action='store_true')
    parser.add_argument('--model', default='qwen3.5:4b')
    parser.add_argument('--ollama-url', default='http://localhost:11434')
    parser.add_argument('--timeout', type=int, default=180)
    args = parser.parse_args()

    file = args.file.resolve()
    if file.name not in SAFE_FILES or not file.is_file():
        parser.error('Only the two bundled correct/buggy demonstration .sql files are permitted.')
    sql_bytes = file.read_bytes()
    digest = hashlib.sha256(sql_bytes).hexdigest()
    if digest != SAFE_FILES[file.name]:
        parser.error('Demo SQL file content differs from its verified SHA-256; refusing to execute it.')
    if not CONFIG.exists():
        parser.error('Run py .\\setup_saras_sql_test01.py first.')
    config = json.loads(CONFIG.read_text(encoding='utf-8'))
    if not (re.fullmatch(r'saras_sql_t01_[0-9a-f]{8}', config.get('database', ''))
            and re.fullmatch(r'saras_t01_[0-9a-f]{8}', config.get('username', ''))):
        parser.error('Unsafe/mismatched database config. Refusing to run.')
    if not Path(config.get('mysql_exe', '')).is_file():
        parser.error('MariaDB client path in test config is unavailable.')

    print('\n=== SARAS DATABASE TEST 01 | MariaDB ===')
    print('File:', file.name)
    print('Isolated demo database:', config['database'])
    try:
        criteria, sql_evidence = evaluate(config, sql_bytes.decode('utf-8'))
    except (RuntimeError, OSError, UnicodeError) as exc:
        print('Database evaluation error:', exc, file=sys.stderr)
        return 2
    total = sum(c['score'] for c in criteria)
    maximum = sum(c['maximum'] for c in criteria)
    for c in criteria:
        state = 'MET' if c['score'] == c['maximum'] else 'NOT_MET'
        print(f"  {c['name']:<42} {state:<7} {c['score']}/{c['maximum']}")
        if state == 'NOT_MET':
            print('    Evidence:', c['evidence'])
    print(f'Deterministic score: {total}/{maximum}')
    good = (args.expected is None or args.expected == total)
    if args.expected is not None:
        print(f"Reference score check: {'PASS' if good else 'FAIL'} (expected {args.expected})")
    report = {'file': file.name, 'assessment': 'SARAS Database Test 01',
              'database_engine': 'MariaDB 10.4 demo (actual version depends on the local server)',
              'criteria': criteria, 'score': total, 'maximum': maximum,
              'sql_evidence': sql_evidence, 'reference_match': good,
              'ai_feedback': None, 'experimental': True,
              'warnings': ['Only bundled demo files are executable; not a student SQL sandbox.',
                           'Faculty review is required before any real assessment result release.']}
    ai_ok = True
    if not args.no_ai:
        try:
            feedback, duration = ai_feedback(args.model, criteria, total, maximum, args.ollama_url, args.timeout)
            report['ai_feedback'] = feedback
            report['ollama_seconds'] = duration
            print('\n=== OLLAMA FEEDBACK ===')
            print('Justification:', feedback['justification'])
            print('Feedback:', feedback['feedback'])
            print('Ollama request:', duration, 'seconds')
            print('JSON schema validated; factual claims still require faculty review.')
        except (urllib.error.URLError, TimeoutError, OSError, KeyError, json.JSONDecodeError, ValueError) as exc:
            ai_ok = False
            print('\nAI feedback FAILED:', exc, file=sys.stderr)
    out = BASE / (file.stem + '.evaluation.json')
    out.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print('\nReport saved:', out)
    print('Controlled prototype only — SARAS application unchanged.')
    return 0 if good and ai_ok else 2


if __name__ == '__main__':
    raise SystemExit(main())
