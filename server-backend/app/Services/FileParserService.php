<?php

namespace App\Services;

use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

/**
 * FileParserService
 *
 * Handles parsing of submission files:
 *   - DOCX: extracts text, structure, formatting metadata
 *   - XLSX: extracts formulas, values, sheet structure
 *   - SQL: validates and extracts SQL queries
 *   - ZIP/Code: extracts source files for analysis
 *
 * Python scripts (parse_docx.py, parse_xlsx.py) are called via shell
 * for heavy parsing work.
 */
class FileParserService
{
    protected string $pythonScriptsPath;

    public function __construct()
    {
        $this->pythonScriptsPath = base_path('scripts/parsers');
    }

    /**
     * Parse a DOCX file and return structured metadata.
     */
    public function parseDocx(string $filePath): array
    {
        $absolutePath = Storage::path($filePath);

        if (!file_exists($absolutePath)) {
            return ['error' => 'File not found: ' . $absolutePath];
        }

        $scriptPath = $this->pythonScriptsPath . '/parse_docx.py';

        if (!file_exists($scriptPath)) {
            // Fallback: basic file info
            return $this->basicFileInfo($absolutePath, 'docx');
        }

        $output = shell_exec("python3 " . escapeshellarg($scriptPath) . " " . escapeshellarg($absolutePath) . " 2>&1");
        $result = json_decode($output, true);

        if (!$result) {
            Log::warning('DOCX parser returned invalid JSON', ['output' => $output]);
            return $this->basicFileInfo($absolutePath, 'docx');
        }

        return $result;
    }

    /**
     * Parse an XLSX file and return structured metadata.
     */
    public function parseXlsx(string $filePath): array
    {
        $absolutePath = Storage::path($filePath);

        if (!file_exists($absolutePath)) {
            return ['error' => 'File not found: ' . $absolutePath];
        }

        $scriptPath = $this->pythonScriptsPath . '/parse_xlsx.py';

        if (!file_exists($scriptPath)) {
            return $this->basicFileInfo($absolutePath, 'xlsx');
        }

        $output = shell_exec("python3 " . escapeshellarg($scriptPath) . " " . escapeshellarg($absolutePath) . " 2>&1");
        $result = json_decode($output, true);

        if (!$result) {
            Log::warning('XLSX parser returned invalid JSON', ['output' => $output]);
            return $this->basicFileInfo($absolutePath, 'xlsx');
        }

        return $result;
    }

    /**
     * Parse a SQL file and extract queries.
     */
    public function parseSql(string $filePath): array
    {
        $absolutePath = Storage::path($filePath);

        if (!file_exists($absolutePath)) {
            return ['error' => 'File not found'];
        }

        $content  = file_get_contents($absolutePath);
        $queries  = $this->extractSqlQueries($content);
        $analysis = $this->analyzeSqlQueries($queries);

        return [
            'content'       => $content,
            'query_count'   => count($queries),
            'queries'       => $queries,
            'analysis'      => $analysis,
            'file_size'     => filesize($absolutePath),
        ];
    }

    /**
     * Extract source code from a ZIP archive.
     */
    public function extractZip(string $filePath): array
    {
        $absolutePath = Storage::path($filePath);
        $extractPath  = dirname($absolutePath) . '/extracted_' . basename($absolutePath, '.zip');

        if (!file_exists($absolutePath)) {
            return ['error' => 'File not found'];
        }

        $zip = new \ZipArchive();
        if ($zip->open($absolutePath) !== true) {
            return ['error' => 'Failed to open ZIP file'];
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
     * Run deterministic checks on a DOCX file.
     */
    public function checkDocx(array $parsedData, array $requirements = []): array
    {
        $checks = [];

        // Check document structure
        $checks[] = [
            'check_type' => 'document_structure',
            'status'     => !empty($parsedData['headings']) ? 'passed' : 'failed',
            'score'      => !empty($parsedData['headings']) ? 10 : 0,
            'details'    => ['headings_found' => $parsedData['headings'] ?? []],
        ];

        // Check word count
        $wordCount = $parsedData['word_count'] ?? 0;
        $minWords  = $requirements['min_words'] ?? 100;
        $checks[]  = [
            'check_type' => 'word_count',
            'status'     => $wordCount >= $minWords ? 'passed' : 'failed',
            'score'      => min(10, ($wordCount / $minWords) * 10),
            'details'    => ['word_count' => $wordCount, 'minimum' => $minWords],
        ];

        // Check formatting
        $checks[] = [
            'check_type' => 'formatting',
            'status'     => !empty($parsedData['styles']) ? 'passed' : 'warning',
            'score'      => !empty($parsedData['styles']) ? 8 : 5,
            'details'    => ['styles' => $parsedData['styles'] ?? []],
        ];

        return $checks;
    }

    /**
     * Run deterministic checks on an XLSX file.
     */
    public function checkXlsx(array $parsedData, array $requirements = []): array
    {
        $checks = [];

        // Check formula presence
        $formulaCount = $parsedData['formula_count'] ?? 0;
        $checks[]     = [
            'check_type' => 'formula_presence',
            'status'     => $formulaCount > 0 ? 'passed' : 'failed',
            'score'      => min(10, $formulaCount * 2),
            'details'    => ['formula_count' => $formulaCount],
        ];

        // Check sheet count
        $sheetCount = count($parsedData['sheets'] ?? []);
        $checks[]   = [
            'check_type' => 'sheet_structure',
            'status'     => $sheetCount > 0 ? 'passed' : 'failed',
            'score'      => $sheetCount > 0 ? 10 : 0,
            'details'    => ['sheet_count' => $sheetCount, 'sheets' => $parsedData['sheets'] ?? []],
        ];

        // Check chart presence
        $hasCharts = $parsedData['has_charts'] ?? false;
        $checks[]  = [
            'check_type' => 'chart_presence',
            'status'     => $hasCharts ? 'passed' : 'warning',
            'score'      => $hasCharts ? 10 : 5,
            'details'    => ['has_charts' => $hasCharts],
        ];

        return $checks;
    }

    /**
     * Run deterministic checks on SQL content.
     */
    public function checkSql(array $parsedData, array $requirements = []): array
    {
        $checks = [];

        // Check query syntax
        $queries = $parsedData['queries'] ?? [];
        $checks[] = [
            'check_type' => 'query_syntax',
            'status'     => !empty($queries) ? 'passed' : 'failed',
            'score'      => !empty($queries) ? 10 : 0,
            'details'    => ['query_count' => count($queries)],
        ];

        // Check for required query types
        $analysis      = $parsedData['analysis'] ?? [];
        $requiredTypes = $requirements['required_query_types'] ?? ['SELECT'];
        foreach ($requiredTypes as $type) {
            $found    = in_array($type, $analysis['query_types'] ?? []);
            $checks[] = [
                'check_type' => 'has_' . strtolower($type) . '_query',
                'status'     => $found ? 'passed' : 'failed',
                'score'      => $found ? 10 : 0,
                'details'    => ['query_type' => $type, 'found' => $found],
            ];
        }

        return $checks;
    }

    // ─── Private Helpers ──────────────────────────────────────────────────────

    private function basicFileInfo(string $path, string $type): array
    {
        return [
            'file_type' => $type,
            'file_size' => file_exists($path) ? filesize($path) : 0,
            'parsed'    => false,
            'note'      => 'Parser script not available; basic info only.',
        ];
    }

    private function extractSqlQueries(string $content): array
    {
        // Split by semicolons, filter empty
        $queries = array_filter(
            array_map('trim', explode(';', $content)),
            fn($q) => !empty($q) && !str_starts_with(ltrim($q), '--')
        );
        return array_values($queries);
    }

    private function analyzeSqlQueries(array $queries): array
    {
        $types = [];
        foreach ($queries as $query) {
            $firstWord = strtoupper(explode(' ', ltrim($query))[0] ?? '');
            if (!empty($firstWord)) {
                $types[] = $firstWord;
            }
        }
        return [
            'query_types'  => array_unique($types),
            'total_queries' => count($queries),
        ];
    }

    private function listSourceFiles(string $directory): array
    {
        $files = [];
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
                        'content' => file_get_contents($file->getPathname()),
                    ];
                }
            }
        }

        return $files;
    }

    /**
     * Generic parseFile dispatcher used by GradingController.
     */
    public function parseFile(string $filePath, string $skillArea): array
    {
        return match ($skillArea) {
            'word'        => $this->parseDocx($filePath),
            'spreadsheet' => $this->parseXlsx($filePath),
            'programming' => $this->parseCode($filePath),
            'database'    => $this->parseSql($filePath),
            default       => ['content' => file_get_contents($filePath) ?: ''],
        };
    }

    /**
     * Parse a code file or ZIP archive containing code.
     */
    public function parseCode(string $filePath): array
    {
        $ext = strtolower(pathinfo($filePath, PATHINFO_EXTENSION));

        if ($ext === 'zip') {
            $extracted = $this->extractZip($filePath);
            // Find the first code file in the extracted contents
            $codeFile = collect($extracted['files'] ?? [])->first(fn($f) =>
                in_array(pathinfo($f, PATHINFO_EXTENSION), ['py', 'js', 'java', 'php', 'c', 'cpp', 'cs', 'rb', 'go'])
            );
            $filePath = $codeFile ?? $filePath;
            $ext      = strtolower(pathinfo($filePath, PATHINFO_EXTENSION));
        }

        $content = @file_get_contents($filePath) ?: '';

        $langMap = [
            'py'   => 'python',
            'js'   => 'javascript',
            'java' => 'java',
            'php'  => 'php',
            'c'    => 'c',
            'cpp'  => 'cpp',
            'cs'   => 'csharp',
            'rb'   => 'ruby',
            'go'   => 'go',
        ];

        $language = $langMap[$ext] ?? 'python';

        // Count functions, classes, imports
        $functionCount = preg_match_all('/\b(def |function |public |private |protected )\s*\w+\s*\(/', $content);
        $classCount    = preg_match_all('/\bclass\s+\w+/', $content);
        $importCount   = preg_match_all('/^\s*(import|require|include|use)\s+/m', $content);

        return [
            'content'        => $content,
            'language'       => $language,
            'line_count'     => substr_count($content, "\n") + 1,
            'function_count' => $functionCount ?: 0,
            'class_count'    => $classCount ?: 0,
            'import_count'   => $importCount ?: 0,
        ];
    }

}
