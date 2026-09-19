<?php

namespace Tests\Unit;

use App\Services\FileParserService;
use Tests\TestCase;
use ZipArchive;

class FileParserServiceXlsxTest extends TestCase
{
    private array $tempFiles = [];

    protected function tearDown(): void
    {
        foreach ($this->tempFiles as $file) {
            @unlink($file);
        }
        parent::tearDown();
    }

    public function test_extracts_formulas_sheets_and_cells_from_xlsx(): void
    {
        $result = $this->service()->parseXlsx($this->buildFixtureXlsx());

        $this->assertTrue($result['parsed']);
        $this->assertSame(2, $result['sheet_count']);
        $this->assertSame(10, $result['total_formulas']);
        $this->assertSame(10, $result['formula_count']);
        $this->assertSame(40, $result['total_cells']);
        $this->assertSame(['AVERAGE', 'IF', 'SUM', 'VLOOKUP'], $result['formula_names']);

        $grades = $result['sheets'][0];
        $this->assertSame('Grades', $grades['name']);
        $this->assertSame(9, $grades['max_row']);
        $this->assertSame(6, $grades['max_column']);
        $this->assertSame(9, $grades['formula_count']);
        $this->assertSame(35, $grades['cell_count']);
        $this->assertSame('A1:F9', $grades['dimensions']);

        $summary = $result['sheets'][1];
        $this->assertSame('Summary', $summary['name']);
        $this->assertSame(1, $summary['formula_count']);
        $this->assertSame(5, $summary['cell_count']);

        $this->assertSame('D2', $grades['formulas'][0]['address']);
        $this->assertSame('=IF(C2>=75,"Passed","Failed")', $grades['formulas'][0]['formula']);
        $this->assertContains(['address' => 'C9', 'formula' => '=SUM(C2:C8)'], $grades['formulas']);

        $this->assertSame([['name' => 'PassingScore', 'value' => 'Summary!$B$1']], $result['named_ranges']);
    }

    public function test_php_fallback_detects_charts_and_validations(): void
    {
        $method = new \ReflectionMethod(FileParserService::class, 'fallbackXlsxParse');
        $result = $method->invoke($this->service(), $this->buildFixtureXlsx());

        $this->assertTrue($result['parsed']);
        $this->assertTrue($result['has_charts']);
        $this->assertSame([['type' => 'BarChart'], ['type' => 'LineChart']], $result['sheets'][0]['charts']);
        $this->assertSame([], $result['sheets'][1]['charts']);
        $this->assertSame([['type' => 'list', 'sqref' => 'D2:D8']], $result['sheets'][0]['data_validations']);
    }

    public function test_corrupt_xlsx_fails_without_fabricated_data(): void
    {
        $path = $this->tempPath('corrupt.xlsx');
        file_put_contents($path, 'this is not a zip archive');

        $result = $this->service()->parseXlsx($path);

        $this->assertFalse($result['parsed']);
        $this->assertSame(0, $result['formula_count']);
        $this->assertSame([], $result['formula_names']);
        $this->assertFalse($result['has_charts']);
        $this->assertSame([], $result['sheets']);
    }

    public function test_zip_without_workbook_fails(): void
    {
        $path = $this->tempPath('empty.xlsx');
        $zip = new ZipArchive();
        $this->assertTrue($zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE));
        $zip->addFromString('foo.txt', 'not a spreadsheet');
        $zip->close();

        $result = $this->service()->parseXlsx($path);

        $this->assertFalse($result['parsed']);
        $this->assertSame(0, $result['sheet_count']);
        $this->assertSame([], $result['formula_names']);
    }

    public function test_missing_file_returns_zeroed_result(): void
    {
        $result = $this->service()->parseXlsx(sys_get_temp_dir() . '/saras_missing_' . uniqid() . '.xlsx');

        $this->assertSame(0, $result['formula_count']);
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

    private function buildFixtureXlsx(): string
    {
        $path = $this->tempPath('fixture.xlsx');
        $zip = new ZipArchive();
        $this->assertTrue($zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE));
        $zip->addFromString('[Content_Types].xml', <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
  <Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>
  <Override PartName="/xl/charts/chart1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>
</Types>
XML);
        $zip->addFromString('_rels/.rels', <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>
XML);
        $zip->addFromString('xl/workbook.xml', <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Grades" sheetId="1" r:id="rId1"/>
    <sheet name="Summary" sheetId="2" r:id="rId2"/>
  </sheets>
  <definedNames>
    <definedName name="PassingScore">Summary!$B$1</definedName>
  </definedNames>
</workbook>
XML);
        $zip->addFromString('xl/_rels/workbook.xml.rels', <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
</Relationships>
XML);
        $zip->addFromString('xl/sharedStrings.xml', <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="13" uniqueCount="10">
  <si><t>Student</t></si>
  <si><t>Name</t></si>
  <si><t>Score</t></si>
  <si><t>Result</t></si>
  <si><t>Gabriel</t></si>
  <si><t>Torrejos</t></si>
  <si><t>Brodith</t></si>
  <si><t>Passing Score</t></si>
  <si><t>Average</t></si>
  <si><t>Top Student</t></si>
</sst>
XML);
        $zip->addFromString('xl/worksheets/sheet1.xml', $this->fixtureGradesSheetXml());
        $zip->addFromString('xl/worksheets/sheet2.xml', <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <dimension ref="A1:B3"/>
  <sheetData>
    <row r="1"><c r="A1" t="s"><v>7</v></c><c r="B1"><v>75</v></c></row>
    <row r="2"><c r="A2" t="s"><v>9</v></c><c r="B2"><f>VLOOKUP(A2,Grades!A:C,3,FALSE)</f><v>98</v></c></row>
    <row r="3"><c r="A3"><v>0.75</v></c></row>
  </sheetData>
</worksheet>
XML);
        $zip->addFromString('xl/worksheets/_rels/sheet1.xml.rels', <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>
</Relationships>
XML);
        $zip->addFromString('xl/drawings/drawing1.xml', <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing">
  <xdr:twoCellAnchor>
    <xdr:graphicFrame>
      <xdr:graphic>
        <xdr:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
          <c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId1"/>
        </xdr:graphicData>
      </xdr:graphic>
    </xdr:graphicFrame>
  </xdr:twoCellAnchor>
</xdr:wsDr>
XML);
        $zip->addFromString('xl/drawings/_rels/drawing1.xml.rels', <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart1.xml"/>
</Relationships>
XML);
        $zip->addFromString('xl/charts/chart1.xml', <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart">
  <c:chart>
    <c:plotArea>
      <c:barChart>
        <c:ser>
          <c:idx val="0"/>
          <c:order val="0"/>
          <c:val><c:numRef><c:f>Grades!$C$2:$C$8</c:f></c:numRef></c:val>
        </c:ser>
      </c:barChart>
      <c:lineChart/>
      <c:catAx><c:axId val="1"/></c:catAx>
      <c:valAx><c:axId val="2"/></c:valAx>
    </c:plotArea>
  </c:chart>
</c:chartSpace>
XML);
        $zip->close();
        return $path;
    }

    private function fixtureGradesSheetXml(): string
    {
        $rows = '';
        $nameIndexes = [4, 5, 6];
        for ($i = 2; $i <= 8; $i++) {
            $nameIdx = $nameIndexes[$i % 3];
            $formulaCell = $i === 2
                ? '<f t="shared" ref="D2:D8" si="0">IF(C2&gt;=75,"Passed","Failed")</f><v>Passed</v>'
                : '<f t="shared" si="0"/>';
            $rows .= "<row r=\"{$i}\">"
                . "<c r=\"A{$i}\"><v>" . ($i - 1) . "</v></c>"
                . "<c r=\"B{$i}\" t=\"s\"><v>{$nameIdx}</v></c>"
                . "<c r=\"C{$i}\"><v>" . (70 + $i) . "</v></c>"
                . "<c r=\"D{$i}\" t=\"str\">{$formulaCell}</c>"
                . '</row>';
        }

        $xml = <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <dimension ref="A1:F9"/>
  <sheetData>
    <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c><c r="F1" s="1"/></row>
    ROWS_PLACEHOLDER
    <row r="9"><c r="A9" t="s"><v>8</v></c><c r="C9"><f>SUM(C2:C8)</f><v>525</v></c><c r="D9"><f>AVERAGE(C2:C8)</f><v>75</v></c></row>
  </sheetData>
  <dataValidations count="1">
    <dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="1" sqref="D2:D8">
      <formula1>"Passed,Failed"</formula1>
    </dataValidation>
  </dataValidations>
</worksheet>
XML;

        return str_replace('ROWS_PLACEHOLDER', $rows, $xml);
    }
}
