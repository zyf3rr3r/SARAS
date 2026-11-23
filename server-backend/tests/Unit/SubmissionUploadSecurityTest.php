<?php

namespace Tests\Unit;

use App\Services\SubmissionUploadValidatorService;
use Tests\TestCase;
use ZipArchive;

class SubmissionUploadSecurityTest extends TestCase
{
    private array $tempFiles = [];

    protected function tearDown(): void
    {
        foreach ($this->tempFiles as $file) {
            @unlink($file);
        }
        parent::tearDown();
    }

    public function test_exact_20_mib_byte_boundary_is_enforced_for_office_and_source_files(): void
    {
        $validator = new SubmissionUploadValidatorService();
        $validDocx = base_path('tests/Fixtures/Evaluation/SARAS_Test05_Word_Processing_Sample.docx');
        $validXlsx = base_path('tests/Fixtures/Evaluation/SARAS_Spreadsheet_Test01_Correct.xlsx');

        // Exact 20 MiB (20,971,520 bytes) passes
        $this->assertTrue($validator->validateDocxContainer($validDocx, 20_971_520)['valid']);
        $this->assertTrue($validator->validateXlsxContainer($validXlsx, 20_971_520)['valid']);

        // 20 MiB + 1 byte (20,971,521 bytes) is rejected
        $overDocx = $validator->validateDocxContainer($validDocx, 20_971_521);
        $this->assertFalse($overDocx['valid']);
        $this->assertStringContainsString('20 MiB', $overDocx['message']);

        $overXlsx = $validator->validateXlsxContainer($validXlsx, 20_971_521);
        $this->assertFalse($overXlsx['valid']);
        $this->assertStringContainsString('20 MiB', $overXlsx['message']);

        $sqlFile = $this->makeTempFile('SELECT 1;', 'sql');
        $this->assertTrue($validator->validateSourceTextFile($sqlFile, 20_971_520, 'sql')['valid']);
        $overSql = $validator->validateSourceTextFile($sqlFile, 20_971_521, 'sql');
        $this->assertFalse($overSql['valid']);
        $this->assertStringContainsString('20 MiB', $overSql['message']);
    }

    public function test_controlled_zip_bomb_with_extreme_compression_ratio_is_rejected(): void
    {
        $validator = new SubmissionUploadValidatorService();
        $path = $this->makeZip([
            '[Content_Types].xml' => '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
            'word/document.xml'   => '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body/></w:document>',
            // 2 MiB of repetitive zeros compresses to ~2 KB (> 500x ratio)
            'word/media/bomb.bin' => str_repeat("\0", 2 * 1024 * 1024),
        ]);

        $result = $validator->validateDocxContainer($path, filesize($path));
        $this->assertFalse($result['valid']);
        $this->assertStringContainsString('compression-ratio', $result['message']);
    }

    public function test_archive_with_path_traversal_macros_or_xxe_is_rejected(): void
    {
        $validator = new SubmissionUploadValidatorService();

        $traversalPath = $this->makeZip([
            '[Content_Types].xml' => '<Types/>',
            'word/document.xml'   => '<doc/>',
            '../escape.txt'       => 'evil',
        ]);
        $this->assertFalse($validator->validateDocxContainer($traversalPath, filesize($traversalPath))['valid']);

        $macroPath = $this->makeZip([
            '[Content_Types].xml' => '<Types/>',
            'word/document.xml'   => '<doc/>',
            'word/vbaProject.bin' => 'macro',
        ]);
        $this->assertFalse($validator->validateDocxContainer($macroPath, filesize($macroPath))['valid']);

        $xxePath = $this->makeZip([
            '[Content_Types].xml' => '<Types/>',
            'word/document.xml'   => '<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><doc>&xxe;</doc>',
        ]);
        $this->assertFalse($validator->validateDocxContainer($xxePath, filesize($xxePath))['valid']);
    }

    private function makeTempFile(string $content, string $ext): string
    {
        $path = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'saras_sec_' . uniqid() . '.' . $ext;
        file_put_contents($path, $content);
        $this->tempFiles[] = $path;
        return $path;
    }

    private function makeZip(array $entries): string
    {
        $path = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'saras_zip_' . uniqid() . '.docx';
        $zip = new ZipArchive();
        $zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE);
        foreach ($entries as $name => $content) {
            $zip->addFromString($name, $content);
        }
        $zip->close();
        $this->tempFiles[] = $path;
        return $path;
    }
}
