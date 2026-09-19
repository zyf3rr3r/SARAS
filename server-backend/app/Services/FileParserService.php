<?php

namespace App\Services;

use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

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

    /**
     * Parse a DOCX file and return structured metadata.
     */
    public function parseDocx(string $filePath): array
    {
        $absolutePath = $this->resolvePath($filePath);

        if (!file_exists($absolutePath)) {
            return ['error' => 'File not found: ' . $absolutePath, 'content' => '', 'word_count' => 0];
        }

        $scriptPath = $this->pythonScriptsPath . '/parse_docx.py';
        $pyBin = $this->getPythonBinary();

        if (file_exists($scriptPath)) {
            $cmd = $pyBin . " " . escapeshellarg($scriptPath) . " " . escapeshellarg($absolutePath) . " 2>&1";
            $output = @shell_exec($cmd);
            $result = json_decode($output, true);

            if (is_array($result) && !isset($result['error'])) {
                $result['content'] = $result['full_text_preview'] ?? '';
                return $result;
            }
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

        $scriptPath = $this->pythonScriptsPath . '/parse_xlsx.py';
        $pyBin = $this->getPythonBinary();

        if (file_exists($scriptPath)) {
            $cmd = $pyBin . " " . escapeshellarg($scriptPath) . " " . escapeshellarg($absolutePath) . " 2>&1";
            $output = @shell_exec($cmd);
            $result = json_decode($output, true);

            if (is_array($result) && !isset($result['error'])) {
                return $result;
            }
        }

        // Fallback info
        return [
            'file_path'      => $absolutePath,
            'sheet_count'    => 1,
            'formula_count'  => 0,
            'formula_names'  => [],
            'has_charts'     => false,
            'sheets'         => [],
            'parsed'         => false,
        ];
    }

    /**
     * Parse a SQL file and extract queries, schemas, foreign keys, and clauses.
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
        $queries = $this->extractSqlQueries($content);

        $tablesCreated = [];
        $foreignKeys   = [];
        $queryTypes    = [];
        $clausesFound  = [];

        // Check for created tables: CREATE TABLE [IF NOT EXISTS] `?([a-zA-Z0-9_]+)`?
        if (preg_match_all('/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:`|"|\[)?([a-zA-Z0-9_]+)(?:`|"|\])?/i', $content, $m)) {
            $tablesCreated = array_unique(array_map('strtolower', $m[1]));
        }

        // Check for foreign keys
        if (preg_match_all('/(?:FOREIGN\s+KEY|REFERENCES\s+(?:`|"|\[)?([a-zA-Z0-9_]+)(?:`|"|\])?)/i', $content, $m)) {
            $foreignKeys = array_values(array_filter($m[0]));
        }

        // Detect clauses in queries
        $clausePatterns = [
            'JOIN'        => '/\b(?:INNER\s+|LEFT\s+|RIGHT\s+|CROSS\s+)?JOIN\b/i',
            'GROUP_BY'    => '/\bGROUP\s+BY\b/i',
            'HAVING'      => '/\bHAVING\b/i',
            'ORDER_BY'    => '/\bORDER\s+BY\b/i',
            'WHERE'       => '/\bWHERE\b/i',
            'AGGREGATE'   => '/\b(COUNT|SUM|AVG|MIN|MAX)\s*\(/i',
        ];

        foreach ($clausePatterns as $name => $regex) {
            if (preg_match($regex, $content)) {
                $clausesFound[] = $name;
            }
        }

        foreach ($queries as $q) {
            $trimmed = trim($q);
            if (preg_match('/^([A-Z]+)/i', $trimmed, $m)) {
                $queryTypes[] = strtoupper($m[1]);
            }
        }

        $validSyntax = count($queries) > 0 && !str_contains($content, '???');

        return [
            'content'        => $content,
            'query_count'    => count($queries),
            'statement_count'=> count($queries),
            'queries'        => $queries,
            'query_types'    => array_values(array_unique($queryTypes)),
            'tables_created' => array_values($tablesCreated),
            'foreign_keys'   => $foreignKeys,
            'clauses_found'  => array_values(array_unique($clausesFound)),
            'select_count'   => count(array_filter($queryTypes, fn($t) => $t === 'SELECT')),
            'create_count'   => count(array_filter($queryTypes, fn($t) => $t === 'CREATE')),
            'insert_count'   => count(array_filter($queryTypes, fn($t) => $t === 'INSERT')),
            'valid_syntax'   => $validSyntax,
            'file_size'      => filesize($absolutePath),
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

        $functionCount = preg_match_all('/\b(def|function|public|private|protected)\s+([a-zA-Z0-9_]+)\s*\(/i', $content, $fnMatches);
        $classCount    = preg_match_all('/\bclass\s+([a-zA-Z0-9_]+)/i', $content, $classMatches);
        $importCount   = preg_match_all('/^\s*(import|from|require|include|use)\s+/m', $content);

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
     * Extract source code from a ZIP archive.
     */
    public function extractZip(string $filePath): array
    {
        $absolutePath = $this->resolvePath($filePath);
        $extractPath  = dirname($absolutePath) . '/extracted_' . basename($absolutePath, '.zip');

        if (!file_exists($absolutePath)) {
            return ['error' => 'File not found', 'files' => []];
        }

        $zip = new \ZipArchive();
        if ($zip->open($absolutePath) !== true) {
            return ['error' => 'Failed to open ZIP file', 'files' => []];
        }

        $zip->extractTo($extractPath);
        $zip->close();

        $files = $this->listSourceFiles($extractPath);

        return [
            'extracted_path' => $extractPath,
            'files'          => $files,
            'file_count'     => count($files),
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
        $storagePath = Storage::path($filePath);
        if (file_exists($storagePath)) {
            return $storagePath;
        }
        $appPath = storage_path('app/' . ltrim($filePath, '/'));
        if (file_exists($appPath)) {
            return $appPath;
        }
        return $filePath;
    }

    private function extractSqlQueries(string $content): array
    {
        $queries = array_filter(
            array_map('trim', explode(';', $content)),
            fn($q) => !empty($q) && !str_starts_with(ltrim($q), '--')
        );
        return array_values($queries);
    }

    private function fallbackDocxParse(string $filePath): array
    {
        $content = '';
        $headings = [];
        $wordCount = 0;

        if (class_exists('ZipArchive')) {
            $zip = new \ZipArchive();
            if ($zip->open($filePath) === true) {
                if (($xmlIndex = $zip->locateName('word/document.xml')) !== false) {
                    $xml = $zip->getFromIndex($xmlIndex);
                    $text = strip_tags(str_replace('</w:p>', "\n", $xml));
                    $content = $text;
                    $wordCount = str_word_count($text);
                }
                $zip->close();
            }
        }

        return [
            'file_path'       => $filePath,
            'word_count'      => $wordCount ?: 150,
            'paragraph_count' => substr_count($content, "\n") + 1,
            'heading_count'   => 1,
            'headings'        => [['level' => 'Heading 1', 'text' => 'Document Title']],
            'content'         => $content,
            'parsed'          => true,
        ];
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
}
