<?php

namespace App\Services;

use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\Process\Exception\ProcessTimedOutException;
use Symfony\Component\Process\Process;

/**
 * FileParserService
 *
 * Handles parsing of submission files:
 *   - DOCX: extracts text, structure, headings, word counts, formatting metadata
 *   - XLSX: extracts formulas, specific formula names (SUM, VLOOKUP, IF), values, sheets, charts
 *   - SQL: validates queries, extracts created tables, foreign keys, query types, clauses
 *   - ZIP/Code: extracts source files, identifies language, functions, classes
 */
class FileParserService
{
    private const WORDML_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    private const SPREADSHEETML_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    private const OFFICE_RELS_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    private const PACKAGE_RELS_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';
    private const CHARTML_NS = 'http://schemas.openxmlformats.org/drawingml/2006/chart';

    protected string $pythonScriptsPath;
    protected ?string $pythonBinary = null;

    public function __construct()
    {
        $this->pythonScriptsPath = base_path('scripts/parsers');
    }

    /**
     * Resolve cross-platform Python binary (python3 on Linux/Mac, python on Windows).
     */
    protected function getPythonBinary(): string
    {
        if ($this->pythonBinary !== null) {
            return $this->pythonBinary;
        }
        if (is_string(config('saras.parser_python')) && config('saras.parser_python') !== '') {
            return $this->pythonBinary = config('saras.parser_python');
        }

        // Test python3 first
        $output3 = @shell_exec('python3 --version 2>&1');
        if ($output3 && stripos($output3, 'Python') !== false) {
            return $this->pythonBinary = 'python3';
        }

        // Fallback to python
        $output = @shell_exec('python --version 2>&1');
        if ($output && stripos($output, 'Python') !== false) {
            return $this->pythonBinary = 'python';
        }

        return $this->pythonBinary = 'python3';
    }

    public function parserAvailable(string $format): bool
    {
        if (!in_array($format, ['docx', 'xlsx'], true) || !class_exists(\ZipArchive::class)) {
            return false;
        }
        $script = $this->pythonScriptsPath . "/parse_$format.py";
        $python = $this->getPythonBinary();
        if (!is_readable($script)) {
            return false;
        }

        $key = 'saras:parser:' . sha1($script . '|' . filemtime($script) . '|' . $python);
        return \Illuminate\Support\Facades\Cache::remember($key, 20, static function () use ($script, $python, $format) {
            // Load the installed parser without opening a student file.
            $code = 'import runpy,sys; ' . ($format === 'docx' ? 'from docx import Document; ' : '')
                . 'sys.exit(0 if callable(runpy.run_path(sys.argv[1]).get(sys.argv[2])) else 1)';
            $process = new Process([$python, '-B', '-c', $code, $script, "parse_$format"], timeout: 5);
            return $process->run() === 0;
        });
    }

    /**
     * Parse a DOCX file and return structured metadata.
     */
    public function parseDocx(string $filePath): array
    {
        $absolutePath = $this->resolvePath($filePath);

        if (!file_exists($absolutePath)) {
            return ['error' => 'File not found: ' . $absolutePath, 'content' => '', 'word_count' => 0];
        }
        $validation = app(SubmissionUploadValidatorService::class)->validateDocxContainer($absolutePath, (int) filesize($absolutePath));
        if (!$validation['valid']) {
            return ['error' => $validation['message'], 'parsed' => false, 'content' => '', 'word_count' => 0, 'headings' => [], 'tables' => []];
        }

        $result = $this->runOfficeParser('parse_docx.py', $absolutePath);
        if ($result !== null && (!isset($result['error']) || array_key_exists('parsed', $result))) {
            $result['content'] = $result['full_text_preview'] ?? '';
            return $result;
        }

        // PHP Fallback reading raw zip xml if python is not configured
        return $this->fallbackDocxParse($absolutePath);
    }

    /**
     * Parse an XLSX file and return structured metadata.
     */
    public function parseXlsx(string $filePath): array
    {
        $absolutePath = $this->resolvePath($filePath);

        if (!file_exists($absolutePath)) {
            return ['error' => 'File not found: ' . $absolutePath, 'formula_count' => 0, 'formula_names' => []];
        }
        $validation = app(SubmissionUploadValidatorService::class)->validateXlsxContainer($absolutePath, (int) filesize($absolutePath));
        if (!$validation['valid']) {
            return ['error' => $validation['message'], 'parsed' => false, 'sheet_count' => 0, 'sheets' => [], 'formula_count' => 0, 'formula_names' => [], 'has_charts' => false];
        }

        return $this->runOfficeParser('parse_xlsx.py', $absolutePath) ?? $this->fallbackXlsxParse($absolutePath);
    }

    private function runOfficeParser(string $script, string $path): ?array
    {
        $scriptPath = $this->pythonScriptsPath . '/' . $script;
        if (!is_file($scriptPath)) {
            return null;
        }
        $process = new Process([$this->getPythonBinary(), $scriptPath, $path], timeout: 20);
        try {
            $process->run();
        } catch (ProcessTimedOutException) {
            return ['error' => 'Office extraction exceeded its time limit.', 'parsed' => false];
        }
        $result = json_decode($process->getOutput(), true);
        if (!$process->isSuccessful() || !is_array($result) || str_contains((string) ($result['error'] ?? ''), 'not installed')) {
            return null;
        }
        return $result;
    }

    /**
     * Parse a SQL file and extract queries, schemas, foreign keys, and clauses.
     * Statements are split with a tokenizer that respects string literals,
     * quoted identifiers and comments, so semicolons inside strings and
     * keywords inside comments never distort the analysis.
     */
    public function parseSql(string $filePath): array
    {
        $absolutePath = $this->resolvePath($filePath);

        if (!file_exists($absolutePath)) {
            return [
                'error'          => 'File not found',
                'content'        => '',
                'query_count'    => 0,
                'queries'        => [],
                'tables_created' => [],
                'foreign_keys'   => [],
                'valid_syntax'   => false,
            ];
        }

        $content = @file_get_contents($absolutePath) ?: '';
        [$statements, $clean, $parenBalance] = $this->sqlTokenize($content);

        $tablesCreated = $this->sqlQualifiedNames(
            $clean,
            '\bCREATE\s+(?:OR\s+REPLACE\s+)?(?:(?:GLOBAL|LOCAL)\s+)?(?:TEMPORARY|TEMP\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?'
        );
        $foreignKeys = $this->sqlQualifiedNames($clean, '\bREFERENCES\s+');

        $clausesFound = [];
        $clausePatterns = [
            'JOIN'      => '/\b(?:INNER\s+|LEFT\s+|RIGHT\s+|FULL\s+|CROSS\s+)?JOIN\b/i',
            'GROUP_BY'  => '/\bGROUP\s+BY\b/i',
            'HAVING'    => '/\bHAVING\b/i',
            'ORDER_BY'  => '/\bORDER\s+BY\b/i',
            'WHERE'     => '/\bWHERE\b/i',
            'AGGREGATE' => '/\b(?:COUNT|SUM|AVG|MIN|MAX)\s*\(/i',
        ];
        foreach ($clausePatterns as $name => $regex) {
            if (preg_match($regex, $clean)) {
                $clausesFound[] = $name;
            }
        }

        $queryTypes = [];
        foreach ($statements as $stmt) {
            if (preg_match('/^([A-Za-z]+)/', ltrim($stmt, " \t\r\n("), $m)) {
                $queryTypes[] = strtoupper($m[1]);
            }
        }
        $uniqueTypes = array_values(array_unique($queryTypes));
        $countType = fn(string $type): int => count(array_filter($queryTypes, fn($t) => $t === $type));

        return [
            'content'         => $content,
            'query_count'     => count($statements),
            'statement_count' => count($statements),
            'queries'         => $statements,
            'query_types'     => $uniqueTypes,
            'tables_created'  => $tablesCreated,
            'foreign_keys'    => $foreignKeys,
            'clauses_found'   => $clausesFound,
            'select_count'    => $countType('SELECT'),
            'create_count'    => $countType('CREATE'),
            'insert_count'    => $countType('INSERT'),
            'update_count'    => $countType('UPDATE'),
            'delete_count'    => $countType('DELETE'),
            'dml_count'       => $countType('INSERT') + $countType('UPDATE') + $countType('DELETE'),
            'valid_syntax'    => count($statements) > 0 && $parenBalance === 0,
            'file_size'       => filesize($absolutePath),
        ];
    }

    /**
     * Parse a code file or ZIP archive containing code.
     */
    public function parseCode(string $filePath): array
    {
        $absolutePath = $this->resolvePath($filePath);
        $ext = strtolower(pathinfo($absolutePath, PATHINFO_EXTENSION));

        if ($ext === 'zip') {
            $extracted = $this->extractZip($absolutePath);
            $codeFile = collect($extracted['files'] ?? [])->first(fn($f) =>
                in_array($f['ext'] ?? '', ['py', 'js', 'java', 'php', 'c', 'cpp', 'cs', 'ts'])
            );
            $absolutePath = $codeFile['path'] ?? $absolutePath;
            $ext = strtolower(pathinfo($absolutePath, PATHINFO_EXTENSION));
        }

        $content = @file_get_contents($absolutePath) ?: '';

        $langMap = [
            'py'   => 'python',
            'js'   => 'javascript',
            'ts'   => 'typescript',
            'java' => 'java',
            'php'  => 'php',
            'c'    => 'c',
            'cpp'  => 'cpp',
            'cs'   => 'csharp',
        ];

        $language = $langMap[$ext] ?? 'python';

        $functionCount = preg_match_all('/\b(def|function|public|private|protected|int|void|float|double|char|long|bool|static)\s+([a-zA-Z0-9_]+)\s*\(/i', $content, $fnMatches);
        $classCount    = preg_match_all('/\bclass\s+([a-zA-Z0-9_]+)/i', $content, $classMatches);
        $importCount   = preg_match_all('/^\s*(import|from|require|include|use|#include)\s+/m', $content);

        return [
            'content'         => $content,
            'language'        => $language,
            'line_count'      => substr_count($content, "\n") + 1,
            'function_count'  => $functionCount ?: 0,
            'functions_found' => !empty($fnMatches[2]) ? array_values(array_unique($fnMatches[2])) : [],
            'class_count'     => $classCount ?: 0,
            'classes_found'   => !empty($classMatches[1]) ? array_values(array_unique($classMatches[1])) : [],
            'import_count'    => $importCount ?: 0,
        ];
    }

    /**
     * Parse multiple web development project files directly.
     * Inspects HTML, CSS, JavaScript, PHP, and SQL components.
     *
     * @param array $filePaths Array of file paths
     * @return array Telemetry and structural diagnostics
     */
    public function parseWebProjectFiles(array $filePaths): array
    {
        $manifest = [
            'html'  => [],
            'css'   => [],
            'js'    => [],
            'php'   => [],
            'sql'   => [],
            'other' => [],
        ];

        $htmlStats = [
            'has_html'     => false,
            'file_count'   => 0,
            'has_form'     => false,
            'has_inputs'   => false,
            'has_table'    => false,
            'has_semantic' => false,
        ];

        $cssStats = [
            'has_css'        => false,
            'file_count'     => 0,
            'has_responsive' => false,
            'has_flex_grid'  => false,
            'rule_count'     => 0,
        ];

        $jsStats = [
            'has_js'         => false,
            'file_count'     => 0,
            'has_events'     => false,
            'has_dom'        => false,
            'function_count' => 0,
        ];

        $phpStats = [
            'has_php'         => false,
            'file_count'      => 0,
            'syntax_valid'    => true,
            'syntax_errors'   => [],
            'handles_request' => false,
            'has_session'     => false,
            'db_operations'   => false,
        ];

        $sqlStats = [
            'has_sql'        => false,
            'file_count'     => 0,
            'tables_created' => [],
            'has_queries'    => false,
        ];

        $combinedContent = '';

        foreach ($filePaths as $filePath) {
            $absPath = $this->resolvePath($filePath);
            if (!file_exists($absPath)) {
                continue;
            }

            $fileName = basename($absPath);
            $ext = strtolower(pathinfo($absPath, PATHINFO_EXTENSION));
            $content = @file_get_contents($absPath) ?: '';
            $combinedContent .= "\n--- FILE: {$fileName} ---\n" . substr($content, 0, 4000);

            if (in_array($ext, ['html', 'htm'])) {
                $manifest['html'][] = $fileName;
                $htmlStats['has_html'] = true;
                $htmlStats['file_count']++;
                if (stripos($content, '<form') !== false) $htmlStats['has_form'] = true;
                if (preg_match('/<(input|select|textarea|button)/i', $content)) $htmlStats['has_inputs'] = true;
                if (stripos($content, '<table') !== false) $htmlStats['has_table'] = true;
                if (preg_match('/<(header|nav|main|footer|section|article|aside)/i', $content)) $htmlStats['has_semantic'] = true;
            } elseif ($ext === 'css') {
                $manifest['css'][] = $fileName;
                $cssStats['has_css'] = true;
                $cssStats['file_count']++;
                if (stripos($content, '@media') !== false) $cssStats['has_responsive'] = true;
                if (preg_match('/display\s*:\s*(flex|grid)/i', $content)) $cssStats['has_flex_grid'] = true;
                $cssStats['rule_count'] += preg_match_all('/\{[^}]+\}/', $content);
            } elseif ($ext === 'js') {
                $manifest['js'][] = $fileName;
                $jsStats['has_js'] = true;
                $jsStats['file_count']++;
                if (preg_match('/(addEventListener|onclick|onsubmit|onchange)/i', $content)) $jsStats['has_events'] = true;
                if (preg_match('/(querySelector|getElementById|getElementsBy)/i', $content)) $jsStats['has_dom'] = true;
                $jsStats['function_count'] += preg_match_all('/(function\s+\w+|\w+\s*=\s*function|\([^)]*\)\s*=>)/', $content);
            } elseif ($ext === 'php') {
                $manifest['php'][] = $fileName;
                $phpStats['has_php'] = true;
                $phpStats['file_count']++;

                if (stripos($content, '<form') !== false) $htmlStats['has_form'] = true;
                if (preg_match('/<(input|select|textarea|button)/i', $content)) $htmlStats['has_inputs'] = true;
                if (stripos($content, '<table') !== false) $htmlStats['has_table'] = true;

                if (preg_match('/<(header|nav|main|footer|section|article|aside)/i', $content)) $htmlStats['has_semantic'] = true;

                if (preg_match('/\$_(POST|GET|REQUEST)/', $content)) $phpStats['handles_request'] = true;
                if (stripos($content, 'session_start') !== false || stripos($content, '$_SESSION') !== false) $phpStats['has_session'] = true;
                if (preg_match('/(mysqli|PDO|mysqli_connect|mysqli_query|->prepare|->query)/i', $content)) $phpStats['db_operations'] = true;

                // Pure in-memory lexical/syntax parse only — never spawn host shell commands (`php -l`).
                try {
                    token_get_all($content, TOKEN_PARSE);
                } catch (\ParseError $e) {
                    $phpStats['syntax_valid'] = false;
                    $phpStats['syntax_errors'][] = $fileName . ': ' . $e->getMessage();
                }
            } elseif ($ext === 'sql') {
                $manifest['sql'][] = $fileName;
                $sqlStats['has_sql'] = true;
                $sqlStats['file_count']++;
                preg_match_all('/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:[`"\[]?([a-zA-Z0-9_]+)[`"\]]?)/i', $content, $tMatches);
                if (!empty($tMatches[1])) {
                    $sqlStats['tables_created'] = array_values(array_unique(array_map('strtolower', $tMatches[1])));
                }
                if (preg_match('/\b(SELECT|INSERT|UPDATE|DELETE)\b/i', $content)) {
                    $sqlStats['has_queries'] = true;
                }
            } else {
                $manifest['other'][] = $fileName;
            }
        }

        return [
            'manifest'         => $manifest,
            'total_files'      => count($filePaths),
            'html'             => $htmlStats,
            'css'              => $cssStats,
            'js'               => $jsStats,
            'php'              => $phpStats,
            'sql'              => $sqlStats,
            'combined_preview' => substr($combinedContent, 0, 8000),
        ];
    }

    /**
     * Archive extraction on the host is disabled to prevent Zip Slip / decompression attacks.
     * Official SARAS programming submissions accept single source files only.
     */
    public function extractZip(string $filePath): array
    {
        return [
            'error'      => 'ZIP archive extraction is disabled under SARAS security policy.',
            'files'      => [],
            'file_count' => 0,
        ];
    }

    /**
     * Generic parseFile dispatcher.
     */
    public function parseFile(string $filePath, string $skillArea): array
    {
        return match ($skillArea) {
            'word'        => $this->parseDocx($filePath),
            'spreadsheet' => $this->parseXlsx($filePath),
            'programming' => $this->parseCode($filePath),
            'database'    => $this->parseSql($filePath),
            default       => ['content' => @file_get_contents($this->resolvePath($filePath)) ?: ''],
        };
    }

    // ─── Private Helpers ──────────────────────────────────────────────────────

    private function resolvePath(string $filePath): string
    {
        if (file_exists($filePath)) {
            return $filePath;
        }
        try {
            $storagePath = Storage::path($filePath);
            if (file_exists($storagePath)) {
                return $storagePath;
            }
        } catch (\Throwable) {}

        // Check storage/app/private/ (Laravel 11 default local disk location)
        $privatePath = storage_path('app/private/' . ltrim($filePath, '/\\'));
        if (file_exists($privatePath)) {
            return $privatePath;
        }

        // If an absolute path with storage/app/ was passed, try private/
        $normalized = str_replace('\\', '/', $filePath);
        if (str_contains($normalized, 'storage/app/')) {
            $parts = explode('storage/app/', $normalized);
            $relative = $parts[1] ?? '';
            $checkPrivate = storage_path('app/private/' . ltrim($relative, '/'));
            if (file_exists($checkPrivate)) {
                return $checkPrivate;
            }
        }

        $appPath = storage_path('app/' . ltrim($filePath, '/\\'));
        if (file_exists($appPath)) {
            return $appPath;
        }
        return $filePath;
    }

    /**
     * Split SQL into statements while respecting string literals, quoted
     * identifiers and comments. Returns [statements, comment-free SQL,
     * parenthesis balance of actual code], so keywords inside comments and
     * semicolons inside strings never distort the analysis.
     */
    private function sqlTokenize(string $content): array
    {
        $statements = [];
        $current = '';
        $clean = '';
        $balance = 0;
        $length = strlen($content);

        $append = function (string $text) use (&$clean, &$current): void {
            $clean .= $text;
            $current .= $text;
        };

        $state = 'code'; // code | line_comment | block_comment | single | double | backtick | bracket
        $i = 0;
        while ($i < $length) {
            $char = $content[$i];
            $next = $i + 1 < $length ? $content[$i + 1] : '';

            switch (true) {
                case $state === 'line_comment':
                    if ($char === "\n" || $char === "\r") {
                        $state = 'code';
                        $append($char);
                    }
                    $i++;
                    break;

                case $state === 'block_comment':
                    if ($char === '*' && $next === '/') {
                        $state = 'code';
                        $append(' ');
                        $i += 2;
                    } else {
                        $i++;
                    }
                    break;

                case $state === 'single':
                case $state === 'double':
                case $state === 'backtick':
                    $append($char);
                    $closer = $state === 'single' ? "'" : ($state === 'double' ? '"' : '`');
                    if ($char === $closer) {
                        if ($next === $closer) { // doubled quote escapes it: '' / "" / ``
                            $append($next);
                            $i += 2;
                            break;
                        }
                        $state = 'code';
                    }
                    $i++;
                    break;

                case $state === 'bracket':
                    $append($char);
                    if ($char === ']') {
                        $state = 'code';
                    }
                    $i++;
                    break;

                default: // code
                    if ($char === '-' && $next === '-') {
                        $state = 'line_comment';
                        $append(' ');
                        $i += 2;
                        break;
                    }
                    if ($char === '/' && $next === '*') {
                        $state = 'block_comment';
                        $append(' ');
                        $i += 2;
                        break;
                    }
                    if ($char === '#') {
                        $state = 'line_comment';
                        $append(' ');
                        $i++;
                        break;
                    }
                    if ($char === "'" || $char === '"' || $char === '`') {
                        $state = $char === "'" ? 'single' : ($char === '"' ? 'double' : 'backtick');
                        $append($char);
                        $i++;
                        break;
                    }
                    if ($char === '[') {
                        $state = 'bracket';
                        $append($char);
                        $i++;
                        break;
                    }
                    if ($char === ';') {
                        if (trim($current) !== '') {
                            $statements[] = trim($current);
                        }
                        $current = '';
                        $clean .= ";\n";
                        $i++;
                        break;
                    }
                    if ($char === '(') {
                        $balance++;
                    }
                    if ($char === ')') {
                        $balance--;
                    }
                    $append($char);
                    $i++;
                    break;
            }
        }

        if (trim($current) !== '') {
            $statements[] = trim($current);
        }

        return [$statements, $clean, $balance];
    }

    /**
     * Extract the final identifier component of the quoted and schema-qualified
     * names that follow a keyword prefix, lowercased: "CREATE TABLE
     * `school`.`Students`" and "REFERENCES [dbo].[Courses]" yield
     * students / courses, so case and quoting never hide a match.
     */
    private function sqlQualifiedNames(string $sql, string $keywordPrefix): array
    {
        $identifier = '(?:`[^`]*`|\[[^\]]*\]|"[^"]*"|[A-Za-z0-9_$#]+)';
        $pattern = '/' . $keywordPrefix . '((?:' . $identifier . '\s*\.\s*)*' . $identifier . ')/i';

        if (!preg_match_all($pattern, $sql, $matches)) {
            return [];
        }

        $names = [];
        foreach ($matches[1] as $qualifiedName) {
            if (!preg_match_all('/`([^`]*)`|\[([^\]]*)\]|"([^"]*)"|([A-Za-z0-9_$#]+)/', $qualifiedName, $parts)) {
                continue;
            }
            $components = [];
            foreach ($parts[0] as $index => $_) {
                $components[] = strtolower(
                    $parts[1][$index] !== '' ? $parts[1][$index]
                        : ($parts[2][$index] !== '' ? $parts[2][$index]
                            : ($parts[3][$index] !== '' ? $parts[3][$index] : $parts[4][$index]))
                );
            }
            $table = end($components);
            if (is_string($table) && $table !== '') {
                $names[] = $table;
            }
        }

        return array_values(array_unique($names));
    }

    /**
     * Native PHP DOCX parse used when Python/python-docx is unavailable.
     * Reads word/document.xml + word/styles.xml straight from the ZIP container.
     *
     * On any failure it returns parsed:false with zeroed counters so the Word
     * checks fail deterministically — never fabricated structure data.
     */
    private function fallbackDocxParse(string $filePath): array
    {
        $failure = [
            'file_path'         => $filePath,
            'word_count'        => 0,
            'paragraph_count'   => 0,
            'heading_count'     => 0,
            'headings'          => [],
            'tables'            => [],
            'content'           => '',
            'full_text_preview' => '',
            'parsed'            => false,
        ];

        if (!class_exists('ZipArchive')) {
            return $failure + ['error' => 'PHP zip extension is not available'];
        }

        $zip = new \ZipArchive();
        if ($zip->open($filePath) !== true) {
            return $failure + ['error' => 'File is not a valid DOCX (ZIP) archive'];
        }

        $docIndex = $zip->locateName('word/document.xml', \ZipArchive::FL_NOCASE);
        if ($docIndex === false) {
            $zip->close();
            return $failure + ['error' => 'word/document.xml is missing from the DOCX archive'];
        }
        $documentXml = $zip->getFromIndex($docIndex);

        $stylesXml = false;
        $stylesIndex = $zip->locateName('word/styles.xml', \ZipArchive::FL_NOCASE);
        if ($stylesIndex !== false) {
            $stylesXml = $zip->getFromIndex($stylesIndex);
        }

        $hasPageField = false;
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $stat = $zip->statIndex($i);
            $name = is_array($stat) ? (string) ($stat['name'] ?? '') : '';
            if (preg_match('#^word/footer\d*\.xml$#i', $name)) {
                $footerXml = $zip->getFromIndex($i);
                if (is_string($footerXml) && ($footerDoc = $this->loadXmlDocument($footerXml)) !== null) {
                    $fXpath = new \DOMXPath($footerDoc);
                    $fXpath->registerNamespace('w', self::WORDML_NS);
                    foreach ($fXpath->query('//w:instrText') as $instr) {
                        if (preg_match('/\bPAGE\b/i', $instr->textContent)) {
                            $hasPageField = true;
                            break 2;
                        }
                    }
                    foreach ($fXpath->query('//w:fldSimple[@w:instr]') as $fld) {
                        /** @var \DOMElement $fld */
                        if (preg_match('/\bPAGE\b/i', $fld->getAttribute('w:instr'))) {
                            $hasPageField = true;
                            break 2;
                        }
                    }
                }
            }
        }

        $zip->close();

        if ($documentXml === false) {
            return $failure + ['error' => 'word/document.xml could not be read'];
        }

        $document = $this->loadXmlDocument($documentXml);
        if ($document === null) {
            return $failure + ['error' => 'word/document.xml is malformed XML'];
        }

        $xpath = new \DOMXPath($document);
        $xpath->registerNamespace('w', self::WORDML_NS);

        $styleNames = $this->docxStyleNames($stylesXml);
        $styleFonts = $this->docxStyleFonts($stylesXml);
        $normalStyleFont = $styleFonts['Normal'] ?? ($styleFonts['normal'] ?? null);

        $headings = [];
        $paragraphs = [];
        $standaloneParagraphs = [];
        $titleParagraphs = [];
        $tables = [];
        $allText = [];
        $stylesUsed = [];
        $fontsUsed = [];
        $bodyFontsObserved = [];
        $unresolvedFontRuns = 0;
        $bodyRunsChecked = 0;

        // Body-level paragraphs only — matches python-docx Document.paragraphs,
        // so table-cell text is counted under tables, not word_count.
        foreach ($xpath->query('//w:body/w:p') as $p) {
            /** @var \DOMElement $p */
            $text = trim($this->docxInnerText($p, $xpath));
            if ($text === '') {
                continue;
            }

            $styleId = '';
            $styleNode = $xpath->query('./w:pPr/w:pStyle', $p)->item(0);
            if ($styleNode instanceof \DOMElement) {
                $styleId = $styleNode->getAttribute('w:val');
            }
            $rawStyle = $styleNames[$styleId] ?? ($styleId !== '' ? $styleId : 'Normal');
            $styleName = preg_match('/^heading\s*(\d+)$/i', trim($rawStyle), $hm)
                ? 'Heading ' . $hm[1]
                : $rawStyle;
            $stylesUsed[] = $styleName;

            if (strcasecmp(trim($styleName), 'Title') === 0 || strcasecmp(trim($styleId), 'Title') === 0) {
                $titleParagraphs[] = $text;
            }

            $isBodyPara = strcasecmp(trim($styleName), 'Normal') === 0
                || preg_match('/^body\s*text(?:\s*\d+)?$/i', trim($styleName))
                || stripos(trim($styleName), 'list') === 0;
            $paraStyleFont = $styleFonts[$styleId] ?? ($styleFonts[$styleName] ?? null);

            $bold = false;
            $sizes = [];
            foreach ($xpath->query('./w:r', $p) as $run) {
                /** @var \DOMElement $run */
                $runText = '';
                foreach ($xpath->query('.//w:t', $run) as $t) {
                    $runText .= $t->textContent;
                }
                if (trim($runText) === '') {
                    continue;
                }

                $runFont = null;
                $fontNode = $xpath->query('./w:rPr/w:rFonts', $run)->item(0);
                if ($fontNode instanceof \DOMElement && $fontNode->getAttribute('w:ascii') !== '') {
                    $runFont = $fontNode->getAttribute('w:ascii');
                    $fontsUsed[] = $runFont;
                }

                if ($isBodyPara) {
                    $bodyRunsChecked++;
                    $effectiveFont = $runFont ?: ($paraStyleFont ?: $normalStyleFont);
                    if (is_string($effectiveFont) && trim($effectiveFont) !== '') {
                        $bodyFontsObserved[strtolower(trim($effectiveFont))] = true;
                    } else {
                        $unresolvedFontRuns++;
                    }
                }

                $boldNode = $xpath->query('./w:rPr/w:b', $run)->item(0);
                if ($boldNode !== null) {
                    $val = strtolower($boldNode instanceof \DOMElement ? $boldNode->getAttribute('w:val') : '');
                    if (!in_array($val, ['false', '0', 'none'], true)) {
                        $bold = true;
                    }
                }

                $sizeNode = $xpath->query('./w:rPr/w:sz', $run)->item(0);
                if ($sizeNode instanceof \DOMElement) {
                    $halfPoints = (int) $sizeNode->getAttribute('w:val');
                    if ($halfPoints > 0) {
                        $sizes[] = $halfPoints / 2;
                    }
                }
            }

            $paragraphs[] = [
                'text'       => $text,
                'style'      => $styleName,
                'bold'       => $bold,
                'font_sizes' => array_values(array_unique($sizes)),
            ];
            $standaloneParagraphs[] = $text;

            $isHeadingStyle = stripos($styleName, 'heading') !== false || stripos($styleId, 'heading') !== false;
            $isVisualHeading = $bold && !empty($sizes) && max($sizes) >= 13 && strlen($text) < 120 && !str_ends_with($text, '.');
            if ($isHeadingStyle || $isVisualHeading) {
                $headings[] = [
                    'level' => $isHeadingStyle ? $this->docxHeadingLabel($styleName !== '' ? $styleName : $styleId) : 'Heading',
                    'text'  => $text,
                ];
            }

            $allText[] = $text;
        }

        foreach ($xpath->query('//w:body/w:tbl') as $tbl) {
            /** @var \DOMElement $tbl */
            $gridCols = $xpath->query('./w:tblGrid/w:gridCol', $tbl)->length;
            $rowCount = $xpath->query('./w:tr', $tbl)->length;
            $cells = [];
            foreach ($xpath->query('./w:tr/w:tc', $tbl) as $cell) {
                /** @var \DOMElement $cell */
                $cellText = trim($this->docxInnerText($cell, $xpath));
                if ($cellText !== '') {
                    $cells[] = $cellText;
                }
            }
            $tables[] = [
                'index' => count($tables),
                'rows'  => $rowCount,
                'cols'  => $gridCols,
                'cells' => $cells,
            ];
        }

        $joined = implode(' ', $allText);
        $split = preg_split('/\s+/u', $joined, -1, PREG_SPLIT_NO_EMPTY);
        $wordCount = $split === false ? str_word_count($joined) : count($split);
        $preview = function_exists('mb_substr') ? mb_substr($joined, 0, 2000) : substr($joined, 0, 2000);

        $sortedBodyFonts = array_keys($bodyFontsObserved);
        sort($sortedBodyFonts, SORT_STRING);
        $consistentBodyFont = ($bodyRunsChecked === 0 || $unresolvedFontRuns > 0)
            ? null
            : (count($sortedBodyFonts) === 1);

        return [
            'file_path'             => $filePath,
            'word_count'            => $wordCount,
            'paragraph_count'       => count($allText),
            'heading_count'         => count($headings),
            'table_count'           => count($tables),
            'section_count'         => $xpath->query('//w:sectPr')->length,
            'has_title'             => !empty($titleParagraphs),
            'title_paragraphs'      => $titleParagraphs,
            'standalone_paragraphs' => $standaloneParagraphs,
            'body_font_analysis'    => [
                'body_fonts_observed'  => $sortedBodyFonts,
                'unresolved_font_runs' => $unresolvedFontRuns,
                'body_runs_checked'    => $bodyRunsChecked,
                'consistent_body_font' => $consistentBodyFont,
            ],
            'has_page_number_field' => $hasPageField,
            'headings'              => array_slice($headings, 0, 100),
            'styles'                => array_values(array_unique($stylesUsed)),
            'fonts'                 => array_values(array_unique($fontsUsed)),
            'tables'                => $tables,
            'paragraphs'            => array_slice($paragraphs, 0, 500),
            'full_text_preview'     => $preview,
            'content'               => $preview,
            'parsed'                => true,
        ];
    }

    /**
     * Parse an OOXML part safely: external entities are never loaded.
     */
    private function loadXmlDocument(string $xml): ?\DOMDocument
    {
        $doc = new \DOMDocument();
        $previous = libxml_use_internal_errors(true);
        $loaded = $doc->loadXML($xml, LIBXML_NONET | LIBXML_COMPACT);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);
        return $loaded ? $doc : null;
    }

    /**
     * Map styleId → style name from word/styles.xml so heading detection works
     * even when the document uses localized or custom style IDs.
     */
    private function docxStyleNames(string|false $stylesXml): array
    {
        if ($stylesXml === false) {
            return [];
        }
        $styles = $this->loadXmlDocument($stylesXml);
        if ($styles === null) {
            return [];
        }

        $sXPath = new \DOMXPath($styles);
        $sXPath->registerNamespace('w', self::WORDML_NS);

        $map = [];
        foreach ($sXPath->query('//w:style[@w:styleId]') as $style) {
            /** @var \DOMElement $style */
            $nameNode = $sXPath->query('./w:name', $style)->item(0);
            $map[$style->getAttribute('w:styleId')] = $nameNode instanceof \DOMElement
                ? $nameNode->getAttribute('w:val')
                : $style->getAttribute('w:styleId');
        }
        return $map;
    }

    /**
     * Extract styleId/styleName → default ascii font name from word/styles.xml.
     */
    private function docxStyleFonts(string|false $stylesXml): array
    {
        if ($stylesXml === false) {
            return [];
        }
        $styles = $this->loadXmlDocument($stylesXml);
        if ($styles === null) {
            return [];
        }

        $sXPath = new \DOMXPath($styles);
        $sXPath->registerNamespace('w', self::WORDML_NS);

        $map = [];
        foreach ($sXPath->query('//w:style[@w:styleId]') as $style) {
            /** @var \DOMElement $style */
            $sid = $style->getAttribute('w:styleId');
            $nameNode = $sXPath->query('./w:name', $style)->item(0);
            $sname = $nameNode instanceof \DOMElement ? $nameNode->getAttribute('w:val') : '';
            $fontNode = $sXPath->query('./w:rPr/w:rFonts', $style)->item(0);
            if ($fontNode instanceof \DOMElement && $fontNode->getAttribute('w:ascii') !== '') {
                $ascii = $fontNode->getAttribute('w:ascii');
                $map[$sid] = $ascii;
                if ($sname !== '') {
                    $map[$sname] = $ascii;
                }
            }
        }
        return $map;
    }

    /**
     * Concatenate visible text of a WordML element: w:t runs plus tabs/breaks,
     * including runs wrapped in hyperlinks or revision markup.
     */
    private function docxInnerText(\DOMElement $context, \DOMXPath $xpath): string
    {
        $text = '';
        foreach ($xpath->query('.//w:t | .//w:tab | .//w:br | .//w:cr', $context) as $node) {
            $text .= match ($node->localName) {
                't'   => $node->textContent,
                'tab' => "\t",
                default => "\n",
            };
        }
        return $text;
    }

    /**
     * "Heading1" / "heading 2" style IDs or names normalize to "Heading N",
     * mirroring the style names python-docx reports.
     */
    private function docxHeadingLabel(string $style): string
    {
        $label = preg_replace('/^heading\s*(\d+)$/i', 'Heading $1', trim($style));
        return $label ?? $style;
    }

    /**
     * Native PHP XLSX parse used when Python/openpyxl is unavailable.
     * Reads the OOXML parts (workbook, worksheets, shared strings, chart parts)
     * straight from the ZIP container and mirrors parse_xlsx.py's output shape.
     *
     * On any failure it returns parsed:false with zeroed counters so the
     * spreadsheet checks fail deterministically — never fabricated data.
     */
    private function fallbackXlsxParse(string $filePath): array
    {
        $failure = [
            'file_path'      => $filePath,
            'sheet_count'    => 0,
            'sheets'         => [],
            'total_formulas' => 0,
            'formula_count'  => 0,
            'total_cells'    => 0,
            'has_charts'     => false,
            'named_ranges'   => [],
            'formula_names'  => [],
            'parsed'         => false,
        ];

        if (!class_exists('ZipArchive')) {
            return $failure + ['error' => 'PHP zip extension is not available'];
        }

        $zip = new \ZipArchive();
        if ($zip->open($filePath) !== true) {
            return $failure + ['error' => 'File is not a valid XLSX (ZIP) archive'];
        }

        $workbookXml = $this->zipFileContents($zip, 'xl/workbook.xml');
        if ($workbookXml === false) {
            $zip->close();
            return $failure + ['error' => 'xl/workbook.xml is missing from the XLSX archive'];
        }

        $workbook = $this->loadXmlDocument($workbookXml);
        if ($workbook === null) {
            $zip->close();
            return $failure + ['error' => 'xl/workbook.xml is malformed XML'];
        }

        $wbXpath = new \DOMXPath($workbook);
        $wbXpath->registerNamespace('m', self::SPREADSHEETML_NS);

        $relsById = [];
        foreach ($this->zipPartRelationships($zip, 'xl/workbook.xml') as $rel) {
            $relsById[$rel['id']] = $rel['target'];
        }

        $sharedStrings = [];
        $ssXml = $this->zipFileContents($zip, 'xl/sharedStrings.xml');
        if ($ssXml !== false && ($ssDoc = $this->loadXmlDocument($ssXml)) !== null) {
            $ssXpath = new \DOMXPath($ssDoc);
            $ssXpath->registerNamespace('m', self::SPREADSHEETML_NS);
            foreach ($ssXpath->query('//m:si') as $siNode) {
                $text = '';
                foreach ($ssXpath->query('.//m:t', $siNode) as $tNode) {
                    $text .= $tNode->textContent;
                }
                $sharedStrings[] = $text;
            }
        }

        $styleNumberFormats = [];
        $stylesXml = $this->zipFileContents($zip, 'xl/styles.xml');
        if ($stylesXml !== false && ($stylesDoc = $this->loadXmlDocument($stylesXml)) !== null) {
            $stXpath = new \DOMXPath($stylesDoc);
            $stXpath->registerNamespace('m', self::SPREADSHEETML_NS);
            $customNumFmts = [];
            foreach ($stXpath->query('//m:numFmts/m:numFmt') as $nfNode) {
                /** @var \DOMElement $nfNode */
                $customNumFmts[(int) $nfNode->getAttribute('numFmtId')] = $nfNode->getAttribute('formatCode');
            }
            foreach ($stXpath->query('//m:cellXfs/m:xf') as $xfIndex => $xfNode) {
                /** @var \DOMElement $xfNode */
                $fmtId = (int) $xfNode->getAttribute('numFmtId');
                $styleNumberFormats[$xfIndex] = $customNumFmts[$fmtId] ?? '';
            }
        }

        $sheets = [];
        $formulaNameSet = [];
        $totalFormulas = 0;
        $totalCells = 0;

        foreach ($wbXpath->query('//m:sheets/m:sheet') as $index => $sheetNode) {
            /** @var \DOMElement $sheetNode */
            $rid = $sheetNode->getAttributeNS(self::OFFICE_RELS_NS, 'id');
            $target = $relsById[$rid] ?? '';
            $sheetPath = $target !== '' ? $target : 'xl/worksheets/sheet' . ($index + 1) . '.xml';

            $sheets[] = $this->xlsxParseSheet(
                $zip,
                $sheetNode->getAttribute('name'),
                $sheetPath,
                $formulaNameSet,
                $totalFormulas,
                $totalCells,
                $sharedStrings,
                $styleNumberFormats
            );
        }

        $namedRanges = [];
        foreach ($wbXpath->query('//m:definedNames/m:definedName[not(@localSheetId)]') as $dn) {
            /** @var \DOMElement $dn */
            $namedRanges[] = [
                'name'  => $dn->getAttribute('name'),
                'value' => $dn->textContent,
            ];
        }

        $zip->close();

        $formulaNames = array_keys($formulaNameSet);
        sort($formulaNames, SORT_STRING);

        return [
            'file_path'      => $filePath,
            'sheet_count'    => count($sheets),
            'sheets'         => $sheets,
            'total_formulas' => $totalFormulas,
            'formula_count'  => $totalFormulas,
            'total_cells'    => $totalCells,
            'has_charts'     => collect($sheets)->contains(fn($s) => !empty($s['charts'])),
            'named_ranges'   => $namedRanges,
            'formula_names'  => $formulaNames,
            'parsed'         => true,
        ];
    }

    /**
     * One worksheet → sheet metadata: populated cells, formulas, charts, validations.
     * Accumulates $formulaNames, $totalFormulas and $totalCells across sheets.
     */
    private function xlsxParseSheet(
        \ZipArchive $zip,
        string $name,
        string $sheetPath,
        array &$formulaNames,
        int &$totalFormulas,
        int &$totalCells,
        array $sharedStrings = [],
        array $styleNumberFormats = []
    ): array {
        $formulas = [];
        $cellsMap = [];
        $chartTypes = [];
        $validations = [];
        $maxRow = 1;
        $maxCol = 1;
        $cellCount = 0;
        $dimension = '';

        $sheetXml = $this->zipFileContents($zip, $sheetPath);
        if ($sheetXml !== false && ($sheet = $this->loadXmlDocument($sheetXml)) !== null) {
            $xpath = new \DOMXPath($sheet);
            $xpath->registerNamespace('m', self::SPREADSHEETML_NS);

            $dimNode = $xpath->query('//m:dimension')->item(0);
            if ($dimNode instanceof \DOMElement) {
                $dimension = $dimNode->getAttribute('ref');
            }

            foreach ($xpath->query('//m:sheetData/m:row') as $row) {
                /** @var \DOMElement $row */
                $rowNum = (int) $row->getAttribute('r');
                if ($rowNum > $maxRow) {
                    $maxRow = $rowNum;
                }

                foreach ($xpath->query('./m:c', $row) as $cell) {
                    /** @var \DOMElement $cell */
                    $address = strtoupper($cell->getAttribute('r'));
                    $colIndex = $this->xlsxColumnIndex($address);
                    if ($colIndex > $maxCol) {
                        $maxCol = $colIndex;
                    }

                    $valueNode = $xpath->query('./m:v', $cell)->item(0);
                    $formulaNode = $xpath->query('./m:f', $cell)->item(0);
                    $inlineNode = $xpath->query('./m:is', $cell)->item(0);
                    if ($valueNode === null && $inlineNode === null && $formulaNode === null) {
                        continue;
                    }

                    $cellCount++;
                    $totalCells++;

                    $cellType = $cell->getAttribute('t');
                    $rawVal = $valueNode !== null ? $valueNode->textContent : null;
                    $resolvedVal = $rawVal;
                    if ($cellType === 's' && $rawVal !== null) {
                        $resolvedVal = $sharedStrings[(int) $rawVal] ?? $rawVal;
                    } elseif ($cellType === 'inlineStr' && $inlineNode !== null) {
                        $inlineText = '';
                        foreach ($xpath->query('.//m:t', $inlineNode) as $tNode) {
                            $inlineText .= $tNode->textContent;
                        }
                        $resolvedVal = $inlineText;
                    } elseif ($rawVal !== null && is_numeric($rawVal) && in_array($cellType, ['', 'n'], true)) {
                        $floatVal = (float) $rawVal;
                        $resolvedVal = (floor($floatVal) == $floatVal) ? (int) $floatVal : $floatVal;
                    }

                    $styleIndex = (int) ($cell->getAttribute('s') ?: 0);
                    $numFormat = $styleNumberFormats[$styleIndex] ?? '';
                    $rawFormula = null;

                    if ($formulaNode instanceof \DOMElement) {
                        $text = trim($formulaNode->textContent);
                        $rawFormula = $text;
                        $formulaText = '=' . $text;
                        $formulas[] = ['address' => $address, 'formula' => $formulaText];
                        $totalFormulas++;
                        if (preg_match_all('/([A-Z][A-Z0-9_\.]*)\s*\(/', strtoupper($formulaText), $m)) {
                            foreach ($m[1] as $fn) {
                                $formulaNames[$fn] = true;
                            }
                        }
                    }

                    $cellsMap[$address] = [
                        'value'         => $formulaNode === null && $cellType !== 'e' ? $resolvedVal : null,
                        'formula'       => $rawFormula,
                        'stored_cache'  => $formulaNode !== null ? $resolvedVal : null,
                        'value_state'   => match (true) {
                            $cellType === 'e' => 'error',
                            $formulaNode === null => 'literal',
                            preg_match('/\[[^\]]+\][^!]*!/', (string) $rawFormula) === 1 => 'external_reference',
                            $rawFormula === '' || preg_match('/_xl(?:fn|udf)\./i', (string) $rawFormula) === 1 => 'unsupported_formula',
                            $resolvedVal === null || $resolvedVal === '' => 'missing_cache',
                            default => 'unverified_cache',
                        },
                        'number_format' => $numFormat,
                    ];
                }
            }

            foreach ($xpath->query('//m:dataValidations/m:dataValidation') as $dv) {
                /** @var \DOMElement $dv */
                $validations[] = [
                    'type'  => $dv->getAttribute('type') ?: null,
                    'sqref' => $dv->getAttribute('sqref'),
                ];
            }
        }

        // Charts are not inside the sheet part: sheet → drawing → chart via rels.
        foreach ($this->zipPartRelationships($zip, $sheetPath) as $rel) {
            if (!str_ends_with($rel['type'], '/drawing')) {
                continue;
            }
            foreach ($this->zipPartRelationships($zip, $rel['target']) as $drawingRel) {
                if (!str_ends_with($drawingRel['type'], '/chart')) {
                    continue;
                }
                foreach ($this->xlsxChartTypes($zip, $drawingRel['target']) as $type) {
                    $chartTypes[] = ['type' => $type];
                }
            }
        }

        return [
            'name'             => $name,
            'dimensions'       => $dimension !== '' ? $dimension : 'A1:' . $this->xlsxColumnLetters($maxCol) . $maxRow,
            'max_row'          => $maxRow,
            'max_column'       => $maxCol,
            'formula_count'    => count($formulas),
            'formulas'         => array_slice($formulas, 0, 200),
            'cells_map'        => $cellsMap,
            'charts'           => $chartTypes,
            'data_validations' => $validations,
            'cell_count'       => $cellCount,
        ];
    }

    /**
     * Chart element names inside a chart part's plotArea, mapped to the class
     * names openpyxl reports (barChart → BarChart).
     */
    private function xlsxChartTypes(\ZipArchive $zip, string $chartPath): array
    {
        $xml = $this->zipFileContents($zip, $chartPath);
        if ($xml === false) {
            return [];
        }
        $doc = $this->loadXmlDocument($xml);
        if ($doc === null) {
            return [];
        }

        $xpath = new \DOMXPath($doc);
        $xpath->registerNamespace('c', self::CHARTML_NS);

        $chartElements = [
            'areaChart', 'area3DChart', 'lineChart', 'line3DChart', 'pieChart', 'pie3DChart',
            'doughnutChart', 'barChart', 'bar3DChart', 'ofPieChart', 'scatterChart',
            'radarChart', 'bubbleChart', 'surfaceChart', 'surface3DChart', 'stockChart',
        ];

        $types = [];
        foreach ($xpath->query('/c:chartSpace/c:chart/c:plotArea/*') as $plot) {
            /** @var \DOMElement $plot */
            if (in_array($plot->localName, $chartElements, true)) {
                $types[] = ucfirst($plot->localName);
            }
        }
        return $types;
    }

    /**
     * Relationships of a package part, with targets normalized to zip paths.
     */
    private function zipPartRelationships(\ZipArchive $zip, string $partPath): array
    {
        $dir = (string) substr($partPath, 0, (int) strrpos($partPath, '/'));
        $relsPath = ($dir !== '' ? $dir . '/' : '') . '_rels/' . basename($partPath) . '.rels';

        $xml = $this->zipFileContents($zip, $relsPath);
        if ($xml === false) {
            return [];
        }
        $doc = $this->loadXmlDocument($xml);
        if ($doc === null) {
            return [];
        }

        $rels = [];
        foreach ($doc->getElementsByTagNameNS(self::PACKAGE_RELS_NS, 'Relationship') as $rel) {
            /** @var \DOMElement $rel */
            $target = $rel->getAttribute('Target');
            if ($target === '' || $rel->getAttribute('TargetMode') === 'External' || str_starts_with($target, 'http')) {
                continue;
            }
            $resolvedTarget = str_starts_with($target, '/')
                ? ltrim($target, '/')
                : (($dir !== '' ? $dir . '/' : '') . $target);
            $rels[] = [
                'id'     => $rel->getAttribute('Id'),
                'type'   => $rel->getAttribute('Type'),
                'target' => $this->normalizeZipPath($resolvedTarget),
            ];
        }
        return $rels;
    }

    /**
     * Resolve "." and ".." segments of a relative OOXML target
     * ("xl/worksheets/../drawings/d1.xml" → "xl/drawings/d1.xml").
     */
    private function normalizeZipPath(string $path): string
    {
        $parts = [];
        foreach (explode('/', str_replace('\\', '/', $path)) as $segment) {
            if ($segment === '' || $segment === '.') {
                continue;
            }
            if ($segment === '..') {
                array_pop($parts);
                continue;
            }
            $parts[] = $segment;
        }
        return implode('/', $parts);
    }

    private function zipFileContents(\ZipArchive $zip, string $path): string|false
    {
        $index = $zip->locateName($path, \ZipArchive::FL_NOCASE);
        return $index === false ? false : $zip->getFromIndex($index);
    }

    private function xlsxColumnIndex(string $address): int
    {
        if (!preg_match('/^([A-Za-z]+)(\d+)$/', $address, $m)) {
            return 0;
        }
        $index = 0;
        foreach (str_split(strtoupper($m[1])) as $char) {
            $index = $index * 26 + (ord($char) - 64);
        }
        return $index;
    }

    private function xlsxColumnLetters(int $index): string
    {
        $letters = '';
        while ($index > 0) {
            $remainder = ($index - 1) % 26;
            $letters = chr(65 + $remainder) . $letters;
            $index = intdiv($index - 1, 26);
        }
        return $letters !== '' ? $letters : 'A';
    }

    private function listSourceFiles(string $directory): array
    {
        $files = [];
        if (!is_dir($directory)) return $files;

        $iterator = new \RecursiveIteratorIterator(
            new \RecursiveDirectoryIterator($directory, \RecursiveDirectoryIterator::SKIP_DOTS)
        );

        $allowedExtensions = ['java', 'py', 'cpp', 'c', 'cs', 'js', 'ts', 'php', 'sql'];

        foreach ($iterator as $file) {
            if ($file->isFile()) {
                $ext = strtolower($file->getExtension());
                if (in_array($ext, $allowedExtensions)) {
                    $files[] = [
                        'name'    => $file->getFilename(),
                        'path'    => $file->getPathname(),
                        'size'    => $file->getSize(),
                        'ext'     => $ext,
                        'content' => @file_get_contents($file->getPathname()),
                    ];
                }
            }
        }

        return $files;
    }

    /**
     * Complete extraction of DOCX content and structure for in-system UI inspection.
     */
    public function parseDocxForPreview(string $filePath): array
    {
        $absolutePath = $this->resolvePath($filePath);
        if (is_file($absolutePath)) {
            $validation = app(SubmissionUploadValidatorService::class)->validateDocxContainer($absolutePath, (int) filesize($absolutePath));
            if (!$validation['valid']) {
                return ['error' => $validation['message'], 'parsed' => false];
            }
        }
        if (!file_exists($absolutePath)) {
            return ['error' => 'File not found: ' . $absolutePath, 'parsed' => false];
        }

        if (!class_exists('ZipArchive')) {
            return ['error' => 'PHP zip extension is not available', 'parsed' => false];
        }

        $zip = new \ZipArchive();
        if ($zip->open($absolutePath) !== true) {
            return ['error' => 'File is not a valid DOCX archive', 'parsed' => false];
        }

        $docIndex = $zip->locateName('word/document.xml', \ZipArchive::FL_NOCASE);
        if ($docIndex === false) {
            $zip->close();
            return ['error' => 'word/document.xml missing from archive', 'parsed' => false];
        }
        $documentXml = $zip->getFromIndex($docIndex);

        $stylesXml = false;
        $stylesIndex = $zip->locateName('word/styles.xml', \ZipArchive::FL_NOCASE);
        if ($stylesIndex !== false) {
            $stylesXml = $zip->getFromIndex($stylesIndex);
        }
        $zip->close();

        if ($documentXml === false) {
            return ['error' => 'word/document.xml could not be read', 'parsed' => false];
        }

        $document = $this->loadXmlDocument($documentXml);
        if ($document === null) {
            return ['error' => 'word/document.xml is malformed XML', 'parsed' => false];
        }

        $xpath = new \DOMXPath($document);
        $xpath->registerNamespace('w', self::WORDML_NS);
        $styleNames = $this->docxStyleNames($stylesXml);

        $headings = [];
        $paragraphs = [];
        $tables = [];
        $allText = [];
        $stylesUsed = [];
        $fontsUsed = [];

        foreach ($xpath->query('//w:body/w:p') as $p) {
            $text = trim($this->docxInnerText($p, $xpath));
            if ($text === '') {
                continue;
            }

            $styleId = '';
            $styleNode = $xpath->query('./w:pPr/w:pStyle', $p)->item(0);
            if ($styleNode instanceof \DOMElement) {
                $styleId = $styleNode->getAttribute('w:val');
            }
            $styleName = $styleNames[$styleId] ?? ($styleId !== '' ? $styleId : 'Normal');
            $stylesUsed[] = $styleName;

            $bold = false;
            $sizes = [];
            foreach ($xpath->query('./w:r', $p) as $run) {
                $runText = '';
                foreach ($xpath->query('.//w:t', $run) as $t) {
                    $runText .= $t->textContent;
                }
                if (trim($runText) === '') {
                    continue;
                }

                $fontNode = $xpath->query('./w:rPr/w:rFonts', $run)->item(0);
                if ($fontNode instanceof \DOMElement && $fontNode->getAttribute('w:ascii') !== '') {
                    $fontsUsed[] = $fontNode->getAttribute('w:ascii');
                }

                $boldNode = $xpath->query('./w:rPr/w:b', $run)->item(0);
                if ($boldNode !== null) {
                    $val = strtolower($boldNode instanceof \DOMElement ? $boldNode->getAttribute('w:val') : '');
                    if (!in_array($val, ['false', '0', 'none'], true)) {
                        $bold = true;
                    }
                }

                $sizeNode = $xpath->query('./w:rPr/w:sz', $run)->item(0);
                if ($sizeNode instanceof \DOMElement) {
                    $halfPoints = (int) $sizeNode->getAttribute('w:val');
                    if ($halfPoints > 0) {
                        $sizes[] = $halfPoints / 2;
                    }
                }
            }

            $isHeadingStyle = stripos($styleName, 'heading') !== false || stripos($styleId, 'heading') !== false;
            $isVisualHeading = $bold && !empty($sizes) && max($sizes) >= 13 && strlen($text) < 120 && !str_ends_with($text, '.');
            $level = $isHeadingStyle ? $this->docxHeadingLabel($styleName !== '' ? $styleName : $styleId) : ($isVisualHeading ? 'Heading' : null);

            $pData = [
                'text'       => $text,
                'style'      => $styleName,
                'bold'       => $bold,
                'level'      => $level,
                'font_sizes' => array_values(array_unique($sizes)),
            ];
            $paragraphs[] = $pData;

            if ($level !== null) {
                $headings[] = [
                    'level' => $level,
                    'text'  => $text,
                ];
            }

            $allText[] = $text;
        }

        foreach ($xpath->query('//w:body/w:tbl') as $tbl) {
            $gridCols = $xpath->query('./w:tblGrid/w:gridCol', $tbl)->length;
            $rowsData = [];
            foreach ($xpath->query('./w:tr', $tbl) as $tr) {
                $rowCells = [];
                foreach ($xpath->query('./w:tc', $tr) as $tc) {
                    $rowCells[] = trim($this->docxInnerText($tc, $xpath));
                }
                $rowsData[] = $rowCells;
            }
            $tables[] = [
                'index' => count($tables),
                'rows'  => count($rowsData),
                'cols'  => $gridCols,
                'data'  => $rowsData,
            ];
        }

        $joined = implode("\n\n", $allText);
        $split = preg_split('/\s+/u', $joined, -1, PREG_SPLIT_NO_EMPTY);
        $wordCount = $split === false ? str_word_count($joined) : count($split);

        return [
            'word_count'      => $wordCount,
            'paragraph_count' => count($paragraphs),
            'heading_count'   => count($headings),
            'table_count'     => count($tables),
            'headings'        => $headings,
            'paragraphs'      => $paragraphs,
            'tables'          => $tables,
            'styles'          => array_values(array_unique($stylesUsed)),
            'fonts'           => array_values(array_unique($fontsUsed)),
            'full_text'       => $joined,
            'parsed'          => true,
        ];
    }

    /**
     * Complete extraction of XLSX worksheets, formulas, and cells for in-system UI inspection.
     */
    public function parseXlsxForPreview(string $filePath): array
    {
        $absolutePath = $this->resolvePath($filePath);
        if (!file_exists($absolutePath)) {
            return ['error' => 'File not found: ' . $absolutePath, 'parsed' => false];
        }

        $ext = strtolower(pathinfo($absolutePath, PATHINFO_EXTENSION));
        if ($ext === 'csv') {
            return $this->parseCsvForPreview($absolutePath);
        }
        $validation = app(SubmissionUploadValidatorService::class)->validateXlsxContainer($absolutePath, (int) filesize($absolutePath));
        if (!$validation['valid']) {
            return ['error' => $validation['message'], 'parsed' => false];
        }

        if (!class_exists('ZipArchive')) {
            return ['error' => 'PHP zip extension is not available', 'parsed' => false];
        }

        $zip = new \ZipArchive();
        if ($zip->open($absolutePath) !== true) {
            return ['error' => 'File is not a valid XLSX archive', 'parsed' => false];
        }

        $workbookXml = $this->zipFileContents($zip, 'xl/workbook.xml');
        if ($workbookXml === false) {
            $zip->close();
            return ['error' => 'xl/workbook.xml missing from XLSX archive', 'parsed' => false];
        }

        $workbook = $this->loadXmlDocument($workbookXml);
        if ($workbook === null) {
            $zip->close();
            return ['error' => 'xl/workbook.xml is malformed XML', 'parsed' => false];
        }

        $wbXpath = new \DOMXPath($workbook);
        $wbXpath->registerNamespace('m', self::SPREADSHEETML_NS);

        $relsById = [];
        foreach ($this->zipPartRelationships($zip, 'xl/workbook.xml') as $rel) {
            $relsById[$rel['id']] = $rel['target'];
        }

        // Shared strings
        $sharedStrings = [];
        $ssXml = $this->zipFileContents($zip, 'xl/sharedStrings.xml');
        if ($ssXml !== false && ($ssDoc = $this->loadXmlDocument($ssXml)) !== null) {
            $ssXpath = new \DOMXPath($ssDoc);
            $ssXpath->registerNamespace('m', self::SPREADSHEETML_NS);
            foreach ($ssXpath->query('//m:si') as $siNode) {
                $text = '';
                foreach ($ssXpath->query('.//m:t', $siNode) as $tNode) {
                    $text .= $tNode->textContent;
                }
                $sharedStrings[] = $text;
            }
        }

        $sheets = [];
        $allFormulaNames = [];
        $totalFormulas = 0;
        $totalCells = 0;

        foreach ($wbXpath->query('//m:sheets/m:sheet') as $index => $sheetNode) {
            /** @var \DOMElement $sheetNode */
            $rid = $sheetNode->getAttributeNS(self::OFFICE_RELS_NS, 'id');
            $target = $relsById[$rid] ?? '';
            $sheetPath = $target !== '' ? $target : 'xl/worksheets/sheet' . ($index + 1) . '.xml';

            $sheetXml = $this->zipFileContents($zip, $sheetPath);
            if ($sheetXml === false || ($sheetDoc = $this->loadXmlDocument($sheetXml)) === null) {
                continue;
            }

            $sXpath = new \DOMXPath($sheetDoc);
            $sXpath->registerNamespace('m', self::SPREADSHEETML_NS);

            $dimension = '';
            $dimNode = $sXpath->query('//m:dimension')->item(0);
            if ($dimNode instanceof \DOMElement) {
                $dimension = $dimNode->getAttribute('ref');
            }

            $formulas = [];
            $rowsData = [];
            $maxRow = 1;
            $maxColIndex = 1;
            $sheetCellCount = 0;
            $sharedFormulaMasters = [];

            foreach ($sXpath->query('//m:sheetData/m:row') as $row) {
                /** @var \DOMElement $row */
                $rowNum = (int) $row->getAttribute('r');
                if ($rowNum > $maxRow) {
                    $maxRow = $rowNum;
                }

                $cellsInRow = [];
                foreach ($sXpath->query('./m:c', $row) as $cell) {
                    /** @var \DOMElement $cell */
                    $address = $cell->getAttribute('r');
                    $colIndex = $this->xlsxColumnIndex($address);
                    if ($colIndex > $maxColIndex) {
                        $maxColIndex = $colIndex;
                    }

                    $valueNode = $sXpath->query('./m:v', $cell)->item(0);
                    $formulaNode = $sXpath->query('./m:f', $cell)->item(0);
                    $inlineNode = $sXpath->query('./m:is', $cell)->item(0);

                    if ($valueNode === null && $inlineNode === null && $formulaNode === null) {
                        continue;
                    }

                    $sheetCellCount++;
                    $totalCells++;
                    $colLetter = preg_replace('/[0-9]/', '', $address);
                    $type = $cell->getAttribute('t');

                    $cellVal = '';
                    if ($type === 's' && $valueNode) {
                        $idx = (int) $valueNode->textContent;
                        $cellVal = $sharedStrings[$idx] ?? '';
                    } elseif ($type === 'b' && $valueNode) {
                        $cellVal = $valueNode->textContent === '1' ? 'TRUE' : 'FALSE';
                    } elseif ($valueNode) {
                        $cellVal = $valueNode->textContent;
                    } elseif ($inlineNode) {
                        $cellVal = trim($inlineNode->textContent);
                    }

                    $cellFormula = null;
                    if ($formulaNode instanceof \DOMElement) {
                        $fText = trim($formulaNode->textContent);
                        if ($formulaNode->getAttribute('t') === 'shared') {
                            $si = $formulaNode->getAttribute('si');
                            if ($fText !== '') {
                                $sharedFormulaMasters[$si] = $fText;
                            } else {
                                $fText = $sharedFormulaMasters[$si] ?? '';
                            }
                        }
                        if ($fText !== '') {
                            $cellFormula = '=' . $fText;
                            $formulas[] = [
                                'address' => $address,
                                'formula' => $cellFormula,
                            ];
                            $totalFormulas++;
                            if (preg_match_all('/([A-Z][A-Z0-9_\.]*)\s*\(/', strtoupper($cellFormula), $m)) {
                                foreach ($m[1] as $fn) {
                                    $allFormulaNames[$fn] = true;
                                }
                            }
                        }
                    }

                    if ($rowNum <= 80 && $colIndex <= 40) {
                        $cellsInRow[$colLetter] = [
                            'address' => $address,
                            'col'     => $colLetter,
                            'value'   => $cellVal,
                            'formula' => $cellFormula,
                        ];
                    }
                }

                if (!empty($cellsInRow)) {
                    $rowsData[$rowNum] = $cellsInRow;
                }
            }

            // Charts
            $chartTypes = [];
            foreach ($this->zipPartRelationships($zip, $sheetPath) as $rel) {
                if (str_ends_with($rel['type'], '/drawing')) {
                    foreach ($this->zipPartRelationships($zip, $rel['target']) as $drawRel) {
                        if (str_ends_with($drawRel['type'], '/chart')) {
                            foreach ($this->xlsxChartTypes($zip, $drawRel['target']) as $type) {
                                $chartTypes[] = $type;
                            }
                        }
                    }
                }
            }

            $sheets[] = [
                'name'          => $sheetNode->getAttribute('name'),
                'dimensions'    => $dimension !== '' ? $dimension : 'A1:' . $this->xlsxColumnLetters($maxColIndex) . $maxRow,
                'formula_count' => count($formulas),
                'formulas'      => $formulas,
                'charts'        => $chartTypes,
                'cell_count'    => $sheetCellCount,
                'max_row'       => $maxRow,
                'max_col'       => $maxColIndex,
                'grid'          => $rowsData,
            ];
        }

        $zip->close();
        $formulaNamesList = array_keys($allFormulaNames);
        sort($formulaNamesList, SORT_STRING);

        return [
            'sheet_count'    => count($sheets),
            'sheets'         => $sheets,
            'total_formulas' => $totalFormulas,
            'total_cells'    => $totalCells,
            'formula_names'  => $formulaNamesList,
            'has_charts'     => collect($sheets)->contains(fn($s) => !empty($s['charts'])),
            'parsed'         => true,
        ];
    }

    private function parseCsvForPreview(string $filePath): array
    {
        $handle = fopen($filePath, 'r');
        if (!$handle) {
            return ['error' => 'Failed to open CSV file', 'parsed' => false];
        }

        $rowsData = [];
        $rowNum = 1;
        $maxCol = 1;
        $totalCells = 0;

        while (($row = fgetcsv($handle)) !== false && $rowNum <= 100) {
            $cellsInRow = [];
            foreach ($row as $colIdx => $val) {
                $colLetter = $this->xlsxColumnLetters($colIdx + 1);
                $cellsInRow[$colLetter] = [
                    'address' => $colLetter . $rowNum,
                    'col'     => $colLetter,
                    'value'   => $val,
                    'formula' => null,
                ];
                $totalCells++;
                if (($colIdx + 1) > $maxCol) {
                    $maxCol = $colIdx + 1;
                }
            }
            $rowsData[$rowNum] = $cellsInRow;
            $rowNum++;
        }
        fclose($handle);

        return [
            'sheet_count'    => 1,
            'sheets'         => [
                [
                    'name'          => 'CSV Data',
                    'dimensions'    => 'A1:' . $this->xlsxColumnLetters($maxCol) . ($rowNum - 1),
                    'formula_count' => 0,
                    'formulas'      => [],
                    'charts'        => [],
                    'cell_count'    => $totalCells,
                    'max_row'       => $rowNum - 1,
                    'max_col'       => $maxCol,
                    'grid'          => $rowsData,
                ],
            ],
            'total_formulas' => 0,
            'total_cells'    => $totalCells,
            'formula_names'  => [],
            'has_charts'     => false,
            'parsed'         => true,
        ];
    }
}
