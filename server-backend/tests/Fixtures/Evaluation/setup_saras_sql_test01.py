"""Set up a local, restricted disposable MariaDB database for SARAS SQL Test 01.

Never uses or modifies an existing SARAS application database.
"""
import argparse
import getpass
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys

BASE = Path(__file__).resolve().parent
CONFIG = BASE / 'saras_sql_test01_config.json'
DEFAULT_MYSQL = r'C:\xampp\mysql\bin\mysql.exe'


def run_mysql(exe, user, password, sql, database=None, timeout=20):
    args = [str(exe), '--host=localhost', '--protocol=TCP', '--batch', '--raw',
            '--default-character-set=utf8mb4', '--user=' + user]
    if database:
        args += ['--database=' + database]
    env = os.environ.copy()
    if password:
        env['MYSQL_PWD'] = password  # Scoped to disposable/local setup subprocess only.
    else:
        env.pop('MYSQL_PWD', None)
    p = subprocess.run(args, input=sql, capture_output=True, text=True,
                       encoding='utf-8', errors='replace', env=env, timeout=timeout)
    if p.returncode:
        raise RuntimeError(p.stderr.strip() or 'MariaDB command failed')
    return p.stdout.strip()


def main():
    parser = argparse.ArgumentParser(description='Create a disposable, restricted local DB for known SARAS SQL samples')
    parser.add_argument('--mysql-exe', default=DEFAULT_MYSQL)
    parser.add_argument('--root-user', default='root')
    parser.add_argument('--ask-root-password', action='store_true')
    args = parser.parse_args()
    exe = Path(args.mysql_exe)
    if not exe.is_file():
        parser.error(f'MySQL client not found: {exe}')
    if CONFIG.exists():
        print('Config already exists:', CONFIG)
        print('Reuse it for tests, or run the cleanup script before setting up a new sandbox.')
        return 0
    password = getpass.getpass('Local MariaDB administrator password: ') if args.ask_root_password else ''
    try:
        version = run_mysql(exe, args.root_user, password, 'SELECT VERSION();')
    except (OSError, subprocess.TimeoutExpired, RuntimeError) as exc:
        print('Unable to connect as administrator:', exc, file=sys.stderr)
        print('If root has a password, rerun with --ask-root-password.', file=sys.stderr)
        return 2

    suffix = secrets.token_hex(4)
    db = 'saras_sql_t01_' + suffix
    account = 'saras_t01_' + suffix
    demo_password = secrets.token_urlsafe(24)
    # All dynamically interpolated identifiers/secret are generated from constrained alphabets.
    assert re.fullmatch(r'[a-z0-9_]+', db) and re.fullmatch(r'[a-z0-9_]+', account)
    assert re.fullmatch(r'[A-Za-z0-9_-]+', demo_password)
    commands = (f"CREATE DATABASE `{db}` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;\n"
                f"CREATE USER '{account}'@'localhost' IDENTIFIED BY '{demo_password}';\n"
                f"GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, DROP, ALTER, INDEX "
                f"ON `{db}`.* TO '{account}'@'localhost';\n")
    try:
        run_mysql(exe, args.root_user, password, commands)
        run_mysql(exe, account, demo_password, 'SELECT DATABASE();', database=db)
    except (OSError, subprocess.TimeoutExpired, RuntimeError) as exc:
        print('Setup failed:', exc, file=sys.stderr)
        print('No existing SARAS database was targeted. If partial setup exists, review generated account/database manually.', file=sys.stderr)
        return 2
    CONFIG.write_text(json.dumps({'database': db, 'username': account,
                                  'password': demo_password, 'mysql_exe': str(exe)}, indent=2),
                      encoding='utf-8')
    try:
        CONFIG.chmod(0o600)  # On Windows, filesystem ACLs take precedence.
    except OSError:
        pass
    print('Connected to MariaDB:', version.splitlines()[-1])
    print('Created disposable database:', db)
    print('Created restricted localhost-only test account:', account)
    print('Saved local test credentials to:', CONFIG.name)
    print('IMPORTANT: Keep this config private. Do not upload it or commit it to Git.')
    print('Run cleanup_saras_sql_test01.py after finishing.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
