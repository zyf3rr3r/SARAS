<?php

namespace App\Services;

use Exception;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use PDO;
use PDOException;
use Throwable;

/**
 * DatabaseSandboxService
 *
 * Provides strictly isolated MariaDB evaluation for database competency submissions:
 * 1. Executes solely against a dedicated, isolated MariaDB 10.4 evaluation server (e.g. Docker container),
 *    never touching or reading the SARAS application database.
 * 2. Creates a unique ephemeral database (`saras_eval_{submission_id}_{random}`) per evaluation run.
 * 3. Creates a unique restricted ephemeral user (`saras_u_{random}`) with strictly bounded privileges
 *    (CREATE, DROP, ALTER, SELECT, INSERT, UPDATE, DELETE) restricted exclusively to that temporary database.
 * 4. Executes student SQL using the restricted user with tight statement and connection timeouts.
 * 5. Runs automated rubric inspection queries against information_schema and created student tables.
 * 6. Guarantees cleanup of temporary database and restricted user via `finally` block, plus automatic orphan database cleanup.
 */
class DatabaseSandboxService
{
    public const MAX_RESULT_ROWS = 1000;

    protected string $host;
    protected int $port;
    protected string $rootUser;
    protected string $rootPassword;
    protected int $timeoutSeconds;

    public function __construct(
        ?string $host = null,
        ?int $port = null,
        ?string $rootUser = null,
        ?string $rootPassword = null,
        int $timeoutSeconds = 10
    ) {
        $conn = is_array(config('database.connections.eval_mysql'))
            ? 'eval_mysql'
            : 'eval_mariadb';

        $this->host = $host ?? config("database.connections.{$conn}.host", '127.0.0.1');
        $this->port = (int) ($port ?? config("database.connections.{$conn}.port", 3307));
        $this->rootUser = $rootUser ?? config("database.connections.{$conn}.username", 'root');
        $this->rootPassword = $rootPassword ?? config("database.connections.{$conn}.password", 'saras_eval_root_secret');
        $this->timeoutSeconds = max(1, min(30, $timeoutSeconds));
    }

    /**
     * Check if the isolated evaluation MariaDB instance is reachable.
     */
    public function isAvailable(): bool
    {
        if (!app()->environment('testing') || config('saras.allow_synthetic_sandbox_execution') !== true) {
            return false;
        }

        try {
            $pdo = $this->createAdminPdo();
            $version = $pdo->query('SELECT VERSION()')->fetchColumn();
            return !empty($version);
        } catch (Throwable $e) {
            Log::warning('DatabaseSandboxService: SQL evaluation instance unavailable', ['exception' => $e::class]);
            return false;
        }
    }

    /**
     * Execute and evaluate student SQL in a disposable sandbox database.
     *
     * @param int|string $submissionId
     * @param string $studentSql
     * @param array $expectedSchema  e.g. ['student_id' => ['int', 'NULL', 'NO', 'PRI'], ...]
     * @param array $expectedRows    e.g. [['101', 'Ana Cruz', '1'], ...]
     * @param array $expectedQuery   e.g. [['102', 'Ben Santos'], ['103', 'Cara Reyes']]
     * @param array $expectedColumns e.g. ['student_id', 'full_name']
     * @param string|null $requiredTable e.g. 'students'
     * @return array
     */
    public function evaluateSubmission(
        int|string $submissionId,
        string $studentSql,
        array $expectedSchema = [],
        array $expectedRows = [],
        array $expectedQuery = [],
        array $expectedColumns = ['student_id', 'full_name'],
        ?string $requiredTable = 'students',
        ?string $expectedOrderBy = 'student_id ASC',
        bool $checkAdditionalStudents = false
    ): array {
        if (!app()->environment('testing') || config('saras.allow_synthetic_sandbox_execution') !== true) {
            return ['success' => false, 'sandbox_offline' => true, 'error' => 'SQL execution is disabled.'];
        }

        if ($requiredTable !== null && !preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $requiredTable)) {
            return ['success' => false, 'sandbox_offline' => false, 'error' => 'Invalid required table identifier in rubric configuration.'];
        }

        if (!$this->isAvailable()) {
            return [
                'success' => false,
                'sandbox_offline' => true,
                'error' => 'SQL evaluation sandbox is unreachable. Untrusted SQL will not be executed.',
            ];
        }

        $randomSuffix = bin2hex(random_bytes(4));
        $cleanSubId = preg_replace('/[^0-9a-zA-Z_]/', '', (string) $submissionId);
        $tempDb = "saras_eval_{$cleanSubId}_{$randomSuffix}";
        $tempUser = "saras_u_{$randomSuffix}";
        $tempPass = bin2hex(random_bytes(8));

        $adminPdo = $this->createAdminPdo();

        try {
            // 1. Provision ephemeral database and scoped restricted user
            $adminPdo->exec("CREATE DATABASE `{$tempDb}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;");
            $adminPdo->exec("CREATE USER '{$tempUser}'@'%' IDENTIFIED BY '{$tempPass}';");
            $adminPdo->exec("GRANT CREATE, DROP, ALTER, SELECT, INSERT, UPDATE, DELETE ON `{$tempDb}`.* TO '{$tempUser}'@'%';");
            $adminPdo->exec("FLUSH PRIVILEGES;");

            // 2. Connect as restricted student user to the ephemeral database
            $studentPdo = $this->createRestrictedPdo($tempDb, $tempUser, $tempPass);

            // Set per-statement timeout for MariaDB (seconds) and MySQL 8 (milliseconds)
            try {
                $studentPdo->exec("SET SESSION max_statement_time = {$this->timeoutSeconds};");
            } catch (Throwable) {
                // Unsupported on MySQL 8
            }
            try {
                $timeoutMs = $this->timeoutSeconds * 1000;
                $studentPdo->exec("SET SESSION max_execution_time = {$timeoutMs};");
            } catch (Throwable) {
                // Unsupported on MariaDB
            }

            // 3. Execute student SQL script statements safely
            $executionError = null;
            $executedStatements = 0;
            $queryHeadings = [];
            $queryRows = [];
            $resultQuery = '';

            // Split statements carefully by semicolon outside quotes
            $statements = $this->splitSqlStatements($studentSql);

            foreach ($statements as $stmt) {
                $trimmed = trim($stmt);
                if ($trimmed === '') {
                    continue;
                }
                $executedStatements++;

                try {
                    $res = $studentPdo->query($trimmed);
                    if ($res !== false && $res->columnCount() > 0) {
                        $resultQuery = $trimmed;
                        $queryHeadings = [];
                        for ($i = 0; $i < $res->columnCount(); $i++) {
                            $colMeta = $res->getColumnMeta($i);
                            $queryHeadings[] = strtolower($colMeta['name'] ?? "col_{$i}");
                        }
                        $queryRows = $this->readQueryRows($res);
                    }
                } catch (Throwable $e) {
                    $executionError = $e->getMessage();
                    break;
                }
            }

            // 4. Inspect schema and rows created in ephemeral database using student connection or admin
            $tableExists = false;
            $actualSchema = [];
            $schemaDiscrepancies = [];
            $actualRows = [];

            if ($requiredTable) {
                $checkTableStmt = $studentPdo->prepare(
                    "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?"
                );
                $checkTableStmt->execute([$tempDb, $requiredTable]);
                $tableExists = ((int) $checkTableStmt->fetchColumn()) > 0;

                if ($tableExists) {
                    // Query schema metadata
                    $schemaStmt = $studentPdo->prepare(
                        "SELECT COLUMN_NAME, DATA_TYPE, 
                                COALESCE(CAST(CHARACTER_MAXIMUM_LENGTH AS CHAR), 'NULL') AS max_len,
                                IS_NULLABLE, COALESCE(COLUMN_KEY, '') AS col_key
                         FROM information_schema.COLUMNS
                         WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
                         ORDER BY ORDINAL_POSITION"
                    );
                    $schemaStmt->execute([$tempDb, $requiredTable]);
                    $schemaCols = $schemaStmt->fetchAll(PDO::FETCH_ASSOC);

                    $schemaByName = [];
                    foreach ($schemaCols as $col) {
                        $colNameVal = (string) ($col['COLUMN_NAME'] ?? $col['column_name'] ?? '');
                        $dataTypeVal = (string) ($col['DATA_TYPE'] ?? $col['data_type'] ?? '');
                        $maxLenVal = (string) ($col['max_len'] ?? $col['MAX_LEN'] ?? 'NULL');
                        $isNullVal = (string) ($col['IS_NULLABLE'] ?? $col['is_nullable'] ?? '');
                        $colKeyVal = (string) ($col['col_key'] ?? $col['COL_KEY'] ?? '');

                        $actualSchema[] = [
                            $colNameVal,
                            $dataTypeVal,
                            $maxLenVal,
                            $isNullVal,
                            $colKeyVal,
                        ];
                        $schemaByName[strtolower($colNameVal)] = [
                            strtolower($dataTypeVal),
                            strtoupper($maxLenVal),
                            strtoupper($isNullVal),
                            strtoupper($colKeyVal),
                        ];
                    }

                    // Compare against expected schema if provided
                    if (!empty($expectedSchema)) {
                        foreach ($expectedSchema as $colName => $wanted) {
                            $cName = strtolower($colName);
                            if (!isset($schemaByName[$cName])) {
                                $schemaDiscrepancies[] = "{$colName}: column missing in {$requiredTable}";
                                continue;
                            }
                            $actualMeta = $schemaByName[$cName];
                            $fields = ['data_type', 'max_length', 'is_nullable', 'column_key'];
                            foreach ($fields as $idx => $fName) {
                                if (isset($wanted[$idx]) && $wanted[$idx] !== null) {
                                    $wantedVal = strtoupper((string) $wanted[$idx]);
                                    $actualVal = strtoupper((string) $actualMeta[$idx]);
                                    if ($wantedVal !== $actualVal) {
                                        $schemaDiscrepancies[] = "{$colName}.{$fName}: expected '{$wantedVal}', found '{$actualVal}'";
                                    }
                                }
                            }
                        }

                        $extraCols = array_diff(array_keys($schemaByName), array_map('strtolower', array_keys($expectedSchema)));
                        if (!empty($extraCols)) {
                            $schemaDiscrepancies[] = 'unexpected columns: ' . implode(', ', $extraCols);
                        }
                    }

                    // Query actual inserted rows (bounded)
                    try {
                        $rowsStmt = $studentPdo->query("SELECT * FROM `{$requiredTable}` ORDER BY 1 ASC LIMIT " . self::MAX_RESULT_ROWS);
                        if ($rowsStmt) {
                            while (count($actualRows) < self::MAX_RESULT_ROWS && ($r = $rowsStmt->fetch(PDO::FETCH_NUM)) !== false) {
                                $actualRows[] = array_map(fn ($val) => $val === null ? 'NULL' : (string) $val, $r);
                            }
                        }
                    } catch (Throwable) {
                        // Ignore query error if table has issues
                    }
                }
            }

            // 5. Check query ordering and projection
            $hasExplicitOrder = $this->matchesOrder($resultQuery, $queryHeadings, $expectedOrderBy);
            $projectionOk = !empty($expectedColumns) ? ($queryHeadings === $expectedColumns) : true;
            $dataOk = !empty($expectedRows) ? ($actualRows === $expectedRows) : true;
            $queryOk = $executionError === null && $projectionOk && ($queryRows === $expectedQuery) && $hasExplicitOrder;
            $additionalRowsOk = null;
            if ($queryOk && $checkAdditionalStudents) {
                // These records affect only the query criterion. The submission's own rows were read above.
                try {
                    $studentPdo->exec("INSERT INTO students (student_id, full_name, year_level)
                        VALUES (207, 'Ava Ruiz', 2), (106, 'Leo Ang', 4), (98, 'Jo Dee', 2)");
                    $expanded = $this->readQueryRows($studentPdo->query($resultQuery));
                    $additionalRowsOk = $expanded === [['98', 'Jo Dee'], ...$expectedQuery, ['207', 'Ava Ruiz']];
                } catch (PDOException) {
                    $additionalRowsOk = false;
                }
                $queryOk = $additionalRowsOk;
            }

            return [
                'success'               => true,
                'sandbox_offline'       => false,
                'database'              => $tempDb,
                'user'                  => $tempUser,
                'database_version'      => $adminPdo->query('SELECT VERSION()')->fetchColumn(),
                'executed_statements'   => $executedStatements,
                'execution_error'       => $executionError,
                'table_exists'          => $tableExists,
                'table_created'         => $tableExists,
                'schema'                => $actualSchema,
                'schema_discrepancies'  => $schemaDiscrepancies,
                'schema_ok'             => $tableExists && empty($schemaDiscrepancies) && !empty($expectedSchema),
                'actual_rows'           => $actualRows,
                'data_ok'               => $dataOk,
                'query_headings'        => $queryHeadings,
                'query_rows'            => $queryRows,
                'projection_ok'         => $projectionOk,
                'has_explicit_order'    => $hasExplicitOrder,
                'additional_rows_ok'    => $additionalRowsOk,
                'query_ok'              => $queryOk,
            ];

        } finally {
            // Guaranteed cleanup: drop ephemeral database and restricted user
            try {
                $adminPdo->exec("DROP DATABASE IF EXISTS `{$tempDb}`;");
            } catch (Throwable $e) {
                Log::error("DatabaseSandboxService cleanup failed dropping database `{$tempDb}`: " . $e->getMessage());
            }

            try {
                $adminPdo->exec("DROP USER IF EXISTS '{$tempUser}'@'%';");
                $adminPdo->exec("FLUSH PRIVILEGES;");
            } catch (Throwable $e) {
                Log::error("DatabaseSandboxService cleanup failed dropping user '{$tempUser}': " . $e->getMessage());
            }
        }
    }

    private function readQueryRows(\PDOStatement $result): array
    {
        $rows = [];
        while (count($rows) < self::MAX_RESULT_ROWS && ($row = $result->fetch(PDO::FETCH_NUM)) !== false) {
            $rows[] = array_map(fn ($value) => $value === null ? 'NULL' : (string) $value, $row);
        }
        $result->closeCursor();
        return $rows;
    }

    protected function matchesOrder(string $query, array $headings, ?string $expected): bool
    {
        $expected = trim((string) $expected);
        if ($expected === '') {
            return true;
        }
        // Ignore comments, strings and nested clauses when checking the outer result's order.
        $pattern = <<<'SQL'
~'([^'\\]|\\.|'')*'|"([^"\\]|\\.|"")*"|`[^`]*`|/\*.*?\*/|(?:--[ \t]|#)[^\r\n]*|[()]|[^'"`()/#-]+|.~s
SQL;
        preg_match_all($pattern, $query, $tokens);
        $outer = '';
        $depth = 0;
        $group = '';
        foreach ($tokens[0] as $token) {
            if ($token === '(') {
                ++$depth;
                $group = $depth === 1 ? '' : '?';
            } elseif ($token === ')') {
                if (--$depth < 0) {
                    return false;
                }
                if ($depth === 0) {
                    // Only a single (possibly qualified) column may be unwrapped.
                    // A subquery, arithmetic expression or string stays opaque.
                    $outer .= preg_match('/^\s*(?:[a-z_]\w*\s*\.\s*)?[a-z_]\w*\s*$/iD', $group)
                        && preg_match('/\bORDER\s+BY\s*$/iD', $outer) ? " $group " : ' ? ';
                }
            } elseif ($depth === 1) {
                $group .= $token;
            } elseif ($depth === 0) {
                $outer .= match ($token[0]) {
                    '"', "'" => ' ? ',
                    '`' => preg_match('/^`\w+`$/', $token) ? trim($token, '`') : ' ? ',
                    '#', '/', '-' => strlen($token) > 1 ? ' ' : $token,
                    default => $token,
                };
            }
        }
        if ($depth !== 0) {
            return false;
        }
        if (!preg_match('/^(\w+)(?:\s+(asc|desc))?$/i', $expected, $want)) {
            $parts = array_map(fn ($v) => preg_quote($v, '/'), preg_split('/\s+/', $expected));
            return (bool) preg_match('/\bORDER\s+BY\s+' . implode('\s+', $parts) . '\b/i', $outer);
        }
        if (!preg_match('/\bORDER\s+BY\s+(?:\w+\s*\.\s*)?(\w+)(?:\s+(asc|desc))?(?=\s*(?:,|$|\bLIMIT\b))/i', $outer, $got)) {
            return false;
        }
        $key = ctype_digit($got[1]) ? ($headings[(int) $got[1] - 1] ?? '') : $got[1];
        return strcasecmp($key, $want[1]) === 0 && strcasecmp($got[2] ?? 'asc', $want[2] ?? 'asc') === 0;
    }

    /**
     * Periodically clean up any orphan evaluation databases or users (e.g. from container crashes).
     */
    public function pruneOrphanEnvironments(): int
    {
        try {
            $adminPdo = $this->createAdminPdo();
            $dbs = $adminPdo->query("SHOW DATABASES LIKE 'saras_eval_%'")->fetchAll(PDO::FETCH_COLUMN);
            $cleaned = 0;
            foreach ($dbs as $db) {
                $adminPdo->exec("DROP DATABASE IF EXISTS `{$db}`;");
                $cleaned++;
            }
            return $cleaned;
        } catch (Throwable $e) {
            Log::warning('DatabaseSandboxService prune failed: ' . $e->getMessage());
            return 0;
        }
    }

    protected function createAdminPdo(): PDO
    {
        $dsn = "mysql:host={$this->host};port={$this->port};charset=utf8mb4";
        return new PDO($dsn, $this->rootUser, $this->rootPassword, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_TIMEOUT            => $this->timeoutSeconds,
        ]);
    }

    protected function createRestrictedPdo(string $database, string $user, string $password): PDO
    {
        $dsn = "mysql:host={$this->host};port={$this->port};dbname={$database};charset=utf8mb4";
        return new PDO($dsn, $user, $password, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_TIMEOUT            => $this->timeoutSeconds,
        ]);
    }

    /**
     * Splits a multi-statement SQL string on semicolons while respecting single/double quotes.
     */
    protected function splitSqlStatements(string $sql): array
    {
        $statements = [];
        $current = '';
        $inSingleQuote = false;
        $inDoubleQuote = false;
        $escaped = false;
        $length = strlen($sql);

        for ($i = 0; $i < $length; $i++) {
            $char = $sql[$i];

            if ($escaped) {
                $current .= $char;
                $escaped = false;
                continue;
            }

            if ($char === '\\') {
                $current .= $char;
                $escaped = true;
                continue;
            }

            if ($char === "'" && !$inDoubleQuote) {
                $inSingleQuote = !$inSingleQuote;
                $current .= $char;
                continue;
            }

            if ($char === '"' && !$inSingleQuote) {
                $inDoubleQuote = !$inDoubleQuote;
                $current .= $char;
                continue;
            }

            if ($char === ';' && !$inSingleQuote && !$inDoubleQuote) {
                if (trim($current) !== '') {
                    $statements[] = trim($current);
                }
                $current = '';
                continue;
            }

            $current .= $char;
        }

        if (trim($current) !== '') {
            $statements[] = trim($current);
        }

        return $statements;
    }
}
