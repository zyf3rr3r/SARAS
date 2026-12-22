<?php

namespace Tests\Unit;

use App\Services\FileParserService;
use Tests\TestCase;
use ZipArchive;

class FileParserServiceDocxTest extends TestCase
{
    private array $tempFiles = [];

    protected function tearDown(): void
    {
        foreach ($this->tempFiles as $file) {
            @unlink($file);
        }
        parent::tearDown();
    }

    public function test_extracts_real_headings_words_and_tables_from_docx(): void
    {
        $result = $this->service()->parseDocx($this->buildFixtureDocx());

        $this->assertTrue($result['parsed']);
        $this->assertSame(2, $result['heading_count']);
        $this->assertSame('Introduction', $result['headings'][0]['text']);
        $this->assertSame('Heading 1', $result['headings'][0]['level']);
        $this->assertSame('Background Study', $result['headings'][1]['text']);
        $this->assertSame(5, $result['paragraph_count']);
        $this->assertGreaterThanOrEqual(60, $result['word_count']);
        $this->assertLessThanOrEqual(70, $result['word_count']);
        $this->assertSame(1, $result['table_count']);
        $this->assertSame(2, $result['tables'][0]['rows']);
        $this->assertSame(3, $result['tables'][0]['cols']);
        $this->assertContains('Gabriel', $result['tables'][0]['cells']);
        $this->assertStringContainsString('Introduction', $result['content']);
        $this->assertContains('Custom Caption', $result['styles']);
        $this->assertContains('Normal', $result['styles']);
        $this->assertTrue($result['paragraphs'][3]['bold']);
        $this->assertSame('Custom Caption', $result['paragraphs'][4]['style']);
    }

    public function test_both_parsers_include_body_text_and_exclude_captions_from_body_fonts(): void
    {
        $path = $this->buildFixtureDocx();
        $zip = new ZipArchive();
        $this->assertTrue($zip->open($path));
        $zip->addFromString('word/_rels/document.xml.rels', <<<'XML'
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>
XML);
        $zip->addFromString('word/styles.xml', str_replace('</w:styles>', <<<'XML'
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>
  <w:style w:type="paragraph" w:styleId="BodyText"><w:name w:val="Body Text"/></w:style>
</w:styles>
XML, $zip->getFromName('word/styles.xml')));
        $zip->addFromString('word/document.xml', <<<'XML'
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
  <w:p><w:r><w:rPr><w:rFonts w:ascii="Arial"/></w:rPr><w:t>First draft.</w:t></w:r></w:p>
  <w:p><w:pPr><w:pStyle w:val="BodyText"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Georgia"/></w:rPr><w:t>Pasted paragraph.</w:t></w:r></w:p>
  <w:p><w:pPr><w:pStyle w:val="CustomCaption"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Tahoma"/></w:rPr><w:t>Figure.</w:t></w:r></w:p>
  <w:sectPr/>
</w:body></w:document>
XML);
        $zip->close();
        $service = $this->service();
        $fallback = new \ReflectionMethod($service, 'fallbackDocxParse');
        foreach ([$service->parseDocx($path), $fallback->invoke($service, $path)] as $parsed) {
            $fonts = $parsed['body_font_analysis'];
            $this->assertFalse($fonts['consistent_body_font']);
            $this->assertEqualsCanonicalizing(['arial', 'georgia'], $fonts['body_fonts_observed']);
        }
    }

    public function test_php_fallback_matches_python_output_shape(): void
    {
        $method = new \ReflectionMethod(FileParserService::class, 'fallbackDocxParse');
        $result = $method->invoke($this->service(), $this->buildFixtureDocx());

        $this->assertTrue($result['parsed']);
        $this->assertSame(65, $result['word_count']);
        $this->assertSame('Heading 1', $result['headings'][0]['level']);
        $this->assertSame('Heading 2', $result['headings'][1]['level']);
        $this->assertSame(1, $result['section_count']);
        foreach (['word_count', 'paragraph_count', 'heading_count', 'headings', 'content', 'parsed'] as $key) {
            $this->assertArrayHasKey($key, $result);
        }
    }

    public function test_corrupt_docx_fails_without_fabricated_data(): void
    {
        $path = $this->tempPath('corrupt.docx');
        file_put_contents($path, 'this is not a zip archive');

        $result = $this->service()->parseDocx($path);

        $this->assertFalse($result['parsed']);
        $this->assertSame(0, $result['word_count']);
        $this->assertSame([], $result['headings']);
        $this->assertSame('', $result['content']);
    }

    public function test_zip_without_document_xml_fails(): void
    {
        $path = $this->tempPath('empty.docx');
        $zip = new ZipArchive();
        $this->assertTrue($zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE));
        $zip->addFromString('foo.txt', 'not a word document');
        $zip->close();

        $result = $this->service()->parseDocx($path);

        $this->assertFalse($result['parsed']);
        $this->assertSame(0, $result['word_count']);
        $this->assertSame([], $result['headings']);
    }

    public function test_missing_file_returns_zeroed_result(): void
    {
        $result = $this->service()->parseDocx(sys_get_temp_dir() . '/saras_missing_' . uniqid() . '.docx');

        $this->assertSame(0, $result['word_count']);
        $this->assertArrayHasKey('error', $result);
        $this->assertTrue(empty($result['parsed']) || $result['parsed'] === false);
    }

    private function service(): FileParserService
    {
        return new FileParserService();
    }

    private function tempPath(string $name): string
    {
        $path = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'saras_' . uniqid() . '_' . $name;
        $this->tempFiles[] = $path;
        return $path;
    }

    private function buildFixtureDocx(): string
    {
        $path = $this->tempPath('fixture.docx');
        $zip = new ZipArchive();
        $this->assertTrue($zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE));
        $zip->addFromString('[Content_Types].xml', <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>
XML);
        $zip->addFromString('_rels/.rels', <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>
XML);
        $zip->addFromString('word/styles.xml', <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/></w:style>
  <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/></w:style>
  <w:style w:type="paragraph" w:styleId="CustomCaption"><w:name w:val="Custom Caption"/></w:style>
</w:styles>
XML);
        $zip->addFromString('word/document.xml', $this->fixtureDocumentXml());
        $zip->close();
        return $path;
    }

    private function fixtureDocumentXml(): string
    {
        $body = str_repeat('The quick brown fox jumps over the lazy dog. ', 6);
        $xml = <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p>
      <w:pPr><w:pStyle w:val="Heading1"/></w:pPr>
      <w:r><w:t>Introduction</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:pStyle w:val="Heading2"/></w:pPr>
      <w:r><w:t>Background Study</w:t></w:r>
    </w:p>
    <w:p><w:r><w:t xml:space="preserve">BODY_TEXT</w:t></w:r></w:p>
    <w:p>
      <w:r><w:rPr><w:b/></w:rPr><w:t>Important note:</w:t></w:r>
      <w:r><w:t xml:space="preserve"> verify all checks.</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:pStyle w:val="CustomCaption"/></w:pPr>
      <w:r><w:t>alpha</w:t></w:r>
      <w:r><w:tab/></w:r>
      <w:r><w:t>beta</w:t></w:r>
      <w:r><w:br/></w:r>
      <w:r><w:t>gamma</w:t></w:r>
    </w:p>
    <w:tbl>
      <w:tblGrid><w:gridCol/><w:gridCol/><w:gridCol/></w:tblGrid>
      <w:tr>
        <w:tc><w:p><w:r><w:t>ID</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Name</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Score</w:t></w:r></w:p></w:tc>
      </w:tr>
      <w:tr>
        <w:tc><w:p><w:r><w:t>1</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>Gabriel</w:t></w:r></w:p></w:tc>
        <w:tc><w:p><w:r><w:t>98</w:t></w:r></w:p></w:tc>
      </w:tr>
    </w:tbl>
    <w:p/>
    <w:p><w:r><w:t>   </w:t></w:r></w:p>
    <w:sectPr/>
  </w:body>
</w:document>
XML;
        return str_replace('BODY_TEXT', $body, $xml);
    }
}
