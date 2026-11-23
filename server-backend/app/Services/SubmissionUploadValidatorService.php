<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use ZipArchive;

class SubmissionUploadValidatorService
{
    public const OFFICIAL_COMPETENCY_EXTENSIONS = [
        'word'        => ['docx'],
        'spreadsheet' => ['xlsx'],
        'database'    => ['sql'],
        'programming' => ['py', 'java', 'c'],
        'web_development' => ['html', 'htm', 'css', 'js', 'php', 'sql'],
    ];

    public const MAX_DOCX_BYTES = 10_000_000;
    public const MAX_XLSX_BYTES = 3_000_000;
    public const MAX_TEXT_BYTES = 2_000_000;
    public const MAX_ARCHIVE_EXPANDED_BYTES = 20_000_000;
    public const MAX_ARCHIVE_ENTRIES = 500;
    public const MAX_WEB_FILES = 30;
    public const MAX_WEB_TOTAL_BYTES = 50_000_000;

    /**
     * Validate uploaded files for a new SARAS assessment submission.
     *
     * @param string $skillArea
     * @param array<int, UploadedFile> $files
     * @param string|null $expectedProgrammingLanguage
     * @return array{valid: bool, message?: string, hashes?: array<int, string>}
     */
    public function validateSubmissionUpload(
        string $skillArea,
        array $files,
        ?string $expectedProgrammingLanguage = null
    ): array {
        $skill = strtolower(trim($skillArea));

        if (!array_key_exists($skill, self::OFFICIAL_COMPETENCY_EXTENSIONS)) {
            return [
                'valid'   => false,
                'message' => "Unsupported competency '{$skillArea}'. Allowed competencies are word, spreadsheet, database, programming, and web development.",
            ];
        }

        if (count($files) === 0) {
            return [
                'valid'   => false,
                'message' => 'Please upload at least one submission file.',
            ];
        }

        if ($skill !== 'web_development' && count($files) > 1) {
            return [
                'valid'   => false,
                'message' => "Exactly one file is allowed for {$skill} submissions.",
            ];
        }

        if ($skill === 'web_development' && count($files) > self::MAX_WEB_FILES) {
            return ['valid' => false, 'message' => 'Web Development submissions may contain at most 30 files.'];
        }

        $hashes = [];
        $totalBytes = 0;
        $seenNames = [];
        foreach ($files as $file) {
            if (!$file instanceof UploadedFile || !$file->isValid()) {
                return [
                    'valid'   => false,
                    'message' => 'The uploaded file is invalid or could not be read.',
                ];
            }

            $ext = strtolower($file->getClientOriginalExtension());
            $name = strtolower($file->getClientOriginalName());
            if (isset($seenNames[$name])) {
                return ['valid' => false, 'message' => 'Duplicate file names are not allowed in one submission.'];
            }
            $seenNames[$name] = true;
            $allowedExtensions = self::OFFICIAL_COMPETENCY_EXTENSIONS[$skill];

            if (!in_array($ext, $allowedExtensions, true)) {
                return [
                    'valid'   => false,
                    'message' => "Invalid file format .{$ext} for " . strtoupper($skill) . ". Allowed format(s): ." . implode(', .', $allowedExtensions),
                ];
            }

            if ($skill === 'programming' && $expectedProgrammingLanguage !== null && trim($expectedProgrammingLanguage) !== '') {
                $langMap = [
                    'python' => 'py',
                    'py'     => 'py',
                    'java'   => 'java',
                    'c'      => 'c',
                ];
                $normalizedLang = strtolower(trim($expectedProgrammingLanguage));
                if (isset($langMap[$normalizedLang]) && $ext !== $langMap[$normalizedLang]) {
                    return [
                        'valid'   => false,
                        'message' => "This programming task requires a .{$langMap[$normalizedLang]} submission file, but .{$ext} was uploaded.",
                    ];
                }
            }

            $realPath = $file->getRealPath();
            if (!$realPath || !is_file($realPath)) {
                return [
                    'valid'   => false,
                    'message' => 'Temporary upload file could not be located on the server.',
                ];
            }

            $diskSize = (int) @filesize($realPath);
            $size = $diskSize > 0 ? $diskSize : (int) $file->getSize();
            if ($size <= 0) {
                return [
                    'valid'   => false,
                    'message' => 'Uploaded submission file cannot be empty (0 bytes).',
                ];
            }
            $totalBytes += $size;
            if ($skill === 'web_development' && $totalBytes > self::MAX_WEB_TOTAL_BYTES) {
                return ['valid' => false, 'message' => 'Web Development project files exceed the 50 MB total limit.'];
            }

            $structureCheck = match ($ext) {
                'docx' => $this->validateDocxContainer($realPath, $size),
                'xlsx' => $this->validateXlsxContainer($realPath, $size),
                'sql', 'py', 'java', 'c', 'html', 'htm', 'css', 'js', 'php' => $this->validateSourceTextFile($realPath, $size, $ext),
                default => ['valid' => false, 'message' => "Unsupported extension .{$ext}."],
            };

            if (!$structureCheck['valid']) {
                return $structureCheck;
            }

            $hashes[] = hash_file('sha256', $realPath) ?: '';
        }

        return [
            'valid'  => true,
            'hashes' => $hashes,
        ];
    }

    /**
     * Validate a .docx OOXML container without executing macros or external entities.
     */
    public function validateDocxContainer(string $filePath, int $fileSize): array
    {
        if ($fileSize > self::MAX_DOCX_BYTES) {
            return [
                'valid'   => false,
                'message' => 'DOCX file exceeds the 10 MB maximum size limit.',
            ];
        }

        $archiveCheck = $this->inspectOoxmlZip(
            $filePath,
            ['[Content_Types].xml', 'word/document.xml'],
            ['word/vbaProject.bin']
        );

        if (!$archiveCheck['valid']) {
            return $archiveCheck;
        }

        return ['valid' => true];
    }

    /**
     * Validate an .xlsx OOXML container without executing macros or formulas.
     */
    public function validateXlsxContainer(string $filePath, int $fileSize): array
    {
        if ($fileSize > self::MAX_XLSX_BYTES) {
            return [
                'valid'   => false,
                'message' => 'XLSX file exceeds the 3 MB maximum size limit.',
            ];
        }

        $archiveCheck = $this->inspectOoxmlZip(
            $filePath,
            ['[Content_Types].xml', 'xl/workbook.xml'],
            ['xl/vbaProject.bin']
        );

        if (!$archiveCheck['valid']) {
            return $archiveCheck;
        }

        return ['valid' => true];
    }

    /**
     * Inspect an OOXML ZIP container for zip bombs, path traversal, macros, and malformed XML.
     */
    protected function inspectOoxmlZip(string $filePath, array $requiredEntries, array $forbiddenEntries): array
    {
        $header = @file_get_contents($filePath, false, null, 0, 4);
        if ($header !== "PK\x03\x04") {
            return [
                'valid'   => false,
                'message' => 'Uploaded Office document is not a valid OpenXML (.docx/.xlsx) archive.',
            ];
        }

        $zip = new ZipArchive();
        if ($zip->open($filePath) !== true) {
            return [
                'valid'   => false,
                'message' => 'Uploaded Office archive could not be opened.',
            ];
        }

        if ($zip->numFiles > self::MAX_ARCHIVE_ENTRIES) {
            $zip->close();
            return [
                'valid'   => false,
                'message' => 'Uploaded Office archive contains too many internal entries.',
            ];
        }

        $totalExpandedBytes = 0;
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $stat = $zip->statIndex($i);
            if (!is_array($stat)) {
                continue;
            }
            $entryName = (string) ($stat['name'] ?? '');
            $normalized = str_replace('\\', '/', $entryName);
            if (str_starts_with($normalized, '/') || in_array('..', explode('/', $normalized), true)) {
                $zip->close();
                return [
                    'valid'   => false,
                    'message' => 'Uploaded Office archive contains an unsafe internal file path.',
                ];
            }

            $totalExpandedBytes += max(0, (int) ($stat['size'] ?? 0));
            if ($totalExpandedBytes > self::MAX_ARCHIVE_EXPANDED_BYTES) {
                $zip->close();
                return [
                    'valid'   => false,
                    'message' => 'Uploaded Office archive expands beyond the 20 MB safety limit.',
                ];
            }
        }

        foreach ($forbiddenEntries as $forbidden) {
            if ($zip->locateName($forbidden, ZipArchive::FL_NOCASE) !== false) {
                $zip->close();
                return [
                    'valid'   => false,
                    'message' => 'Macro-enabled Office files (vbaProject.bin) are not permitted.',
                ];
            }
        }

        foreach ($requiredEntries as $required) {
            $idx = $zip->locateName($required, ZipArchive::FL_NOCASE);
            if ($idx === false) {
                $zip->close();
                return [
                    'valid'   => false,
                    'message' => "Malformed Office archive: required part '{$required}' is missing.",
                ];
            }

            $xmlContent = $zip->getFromIndex($idx);
            if (!is_string($xmlContent) || trim($xmlContent) === '') {
                $zip->close();
                return [
                    'valid'   => false,
                    'message' => "Malformed Office archive: part '{$required}' is empty.",
                ];
            }

            if (preg_match('/<!(?:DOCTYPE|ENTITY)\b/i', $xmlContent)) {
                $zip->close();
                return [
                    'valid'   => false,
                    'message' => "Unsafe XML declaration detected in '{$required}'.",
                ];
            }

            $dom = new \DOMDocument();
            $prev = libxml_use_internal_errors(true);
            $loaded = $dom->loadXML($xmlContent, LIBXML_NONET | LIBXML_COMPACT);
            libxml_clear_errors();
            libxml_use_internal_errors($prev);

            if (!$loaded) {
                $zip->close();
                return [
                    'valid'   => false,
                    'message' => "Malformed XML structure in '{$required}'.",
                ];
            }
        }

        $zip->close();
        return ['valid' => true];
    }

    /**
     * Validate a source text file (.sql, .py, .java, .c) without executing it.
     */
    public function validateSourceTextFile(string $filePath, int $fileSize, string $ext): array
    {
        if ($fileSize > self::MAX_TEXT_BYTES) {
            return [
                'valid'   => false,
                'message' => strtoupper($ext) . ' submission file exceeds the 2 MB maximum size limit.',
            ];
        }

        $content = @file_get_contents($filePath);
        if ($content === false || ($content === '' && $fileSize <= 0)) {
            return [
                'valid'   => false,
                'message' => 'Uploaded source file could not be read.',
            ];
        }

        $binarySignatures = [
            "PK\x03\x04"       => 'ZIP/Office archive',
            "MZ"               => 'Windows executable',
            "\x7FELF"          => 'ELF binary',
            "%PDF-"            => 'PDF document',
            "\x89PNG\r\n\x1a\n"=> 'PNG image',
            "\xFF\xD8\xFF"     => 'JPEG image',
            "SQLite format 3"  => 'SQLite binary database',
            "\xD0\xCF\x11\xE0" => 'Legacy OLE2 binary document',
            "Rar!"             => 'RAR archive',
            "\x1F\x8B"         => 'GZIP archive',
        ];

        foreach ($binarySignatures as $sig => $label) {
            if (str_starts_with($content, $sig)) {
                return [
                    'valid'   => false,
                    'message' => "Uploaded .{$ext} file contains a binary {$label} header instead of plain source text.",
                ];
            }
        }

        if (!mb_check_encoding($content, 'UTF-8')) {
            return [
                'valid'   => false,
                'message' => "Uploaded .{$ext} file must be UTF-8 encoded plain text.",
            ];
        }

        return ['valid' => true];
    }
}
