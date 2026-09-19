<?php

namespace App\Console\Commands;

use App\Http\Controllers\GradingController;
use App\Models\DeterministicCheck;
use App\Models\Exam;
use App\Models\RubricCriterion;
use App\Models\Submission;
use App\Models\TestCase;
use App\Models\User;
use App\Services\Judge0Service;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use ZipArchive;

/**
 * End-to-end verification of the four deterministic skill checkers.
 *
 * Generates a "good" and a "bad" sample file per skill area, runs them
 * through the real check pipeline (parsers + rubric rule_config + check
 * logic + persistence) inside a rolled-back database transaction, and
 * compares every check result against what a correct engine must report.
 */
class TestGradingCommand extends Command
{
    protected $signature = 'saras:test-grading
                            {--skill= : Restrict to one skill (word|spreadsheet|database|programming)}';

    protected $description = 'Verify all 4 skill checkers end-to-end with generated good/bad sample files (no data is kept)';

    private string $workDir;

    public function handle(): int
    {
        $skills = ['word', 'spreadsheet', 'database', 'programming'];
        if ($filter = $this->option('skill')) {
            if (!in_array($filter, $skills, true)) {
                $this->error("Unknown skill '{$filter}'. Use one of: " . implode(', ', $skills));
                return self::FAILURE;
            }
            $skills = [$filter];
        }

        $this->workDir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'saras_e2e_' . uniqid();
        mkdir($this->workDir, 0700, true);

        $this->info('SARAS grading engine — end-to-end checker verification');
        $judge0 = app(Judge0Service::class);
        $this->line('Judge0 sandbox: ' . ($judge0->isAvailable()
            ? 'online'
            : 'offline — programming falls back to local syntax checking'));

        $rows = [];
        $failures = 0;
        $inTransaction = false;

        try {
            DB::beginTransaction();
            $inTransaction = true;

            $exam = Exam::create([
                'name'   => 'E2E Verification Exam',
                'code'   => 'E2E-' . uniqid(),
                'date'   => now()->toDateString(),
                'status' => 'active',
            ]);
            $student = User::where('role', 'student')->first()
                ?? User::create([
                    'name'     => 'E2E Test Student',
                    'email'    => 'e2e-test@smccnasipit.edu.ph',
                    'password' => bcrypt('e2e-verification'),
                    'role'     => 'student',
                ]);
            $controller = app(GradingController::class);

            foreach ($skills as $skill) {
                $spec = $this->spec($skill);
                foreach (['good', 'bad'] as $scenario) {
                    $file = $this->buildSample($skill, $scenario);
                    $criteria = $this->buildCriteria($skill);

                    $submission = Submission::create([
                        'student_id'   => $student->id,
                        'exam_id'      => $exam->id,
                        'skill_area'   => $skill,
                        'status'       => 'checking',
                        'submitted_at' => now(),
                    ]);

                    $method = [
                        'word'        => 'runWordChecks',
                        'spreadsheet' => 'runSpreadsheetChecks',
                        'database'    => 'runDatabaseChecks',
                        'programming' => 'runProgrammingChecks',
                    ][$skill];
                    (new \ReflectionMethod($controller, $method))->invoke($controller, $file, $submission->id, $criteria);

                    $checks = DeterministicCheck::where('submission_id', $submission->id)->get()->keyBy('check_type');

                    foreach ($spec['expect'][$scenario] as $checkType => $expected) {
                        $check = $checks->get($checkType);
                        $actual = $check->status ?? 'missing';
                        $ok = $actual === $expected;
                        if (!$ok) {
                            $failures++;
                        }
                        $details = json_decode($check->details ?? '{}', true);
                        $rows[] = [
                            $skill,
                            $scenario,
                            $checkType,
                            $actual,
                            $expected,
                            mb_substr($details['message'] ?? ($ok ? '' : 'check missing'), 0, 58),
                        ];
                    }
                }
            }
        } catch (\Throwable $e) {
            $this->error('Verification crashed: ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
            $failures = $failures ?: 1;
        } finally {
            if ($inTransaction) {
                DB::rollBack();
            }
            $this->removeWorkDir();
        }

        $this->table(['Skill', 'Scenario', 'Check', 'Result', 'Expected', 'Detail'], $rows);

        $total = count($rows);
        if ($failures === 0) {
            $this->info("PASS — all {$total} check expectations met across " . count($skills) . ' skill(s), good and bad samples. No data was kept.');
            return self::SUCCESS;
        }

        $this->error("FAIL — {$failures} of {$total} check expectations not met. The checkers are not judging correctly.");
        return self::FAILURE;
    }

    /**
     * Per-skill rubric rule_config and the expected verdict for every check
     * on the good and bad samples. Expectations hold whether Judge0 and
     * Ollama are online or offline.
     */
    private function spec(string $skill): array
    {
        return match ($skill) {
            'word' => [
                'expect' => [
                    'good' => [
                        'document_structure'   => 'passed',
                        'word_count'           => 'passed',
                        'paragraph_count'      => 'passed',
                        'content_requirements' => 'passed',
                    ],
                    'bad' => [
                        'document_structure'   => 'failed',
                        'word_count'           => 'failed',
                        'paragraph_count'      => 'failed',
                        'content_requirements' => 'failed',
                    ],
                ],
            ],
            'spreadsheet' => [
                'expect' => [
                    'good' => [
                        'formula_presence' => 'passed',
                        'sheet_structure'  => 'passed',
                        'data_rows'        => 'passed',
                        'chart_presence'   => 'passed',
                    ],
                    'bad' => [
                        'formula_presence' => 'failed',
                        'data_rows'        => 'failed',
                        'chart_presence'   => 'failed',
                        'sheet_structure'  => 'passed', // one valid sheet exists — granular, not all-or-nothing
                    ],
                ],
            ],
            'database' => [
                'expect' => [
                    'good' => [
                        'query_syntax'      => 'passed',
                        'schema_compliance' => 'passed',
                        'foreign_keys'      => 'passed',
                        'select_statements' => 'passed',
                        'required_queries'  => 'passed',
                    ],
                    'bad' => [
                        'query_syntax'      => 'failed',
                        'schema_compliance' => 'failed',
                        'foreign_keys'      => 'failed',
                        'select_statements' => 'failed',
                        'required_queries'  => 'failed',
                    ],
                ],
            ],
            'programming' => [
                'expect' => [
                    'good' => [
                        'syntax_validation' => 'passed',
                        'test_suite'        => 'passed',
                        'code_structure'    => 'passed',
                        'required_imports'  => 'passed',
                    ],
                    'bad' => [
                        'syntax_validation' => 'failed',
                        'test_suite'        => 'failed',
                    ],
                ],
            ],
        };
    }

    private function buildCriteria(string $skill)
    {
        $ruleConfig = match ($skill) {
            'word'        => ['min_words' => 100, 'min_paragraphs' => 3, 'required_headings' => ['Introduction', 'Background Study']],
            'spreadsheet' => ['required_formulas' => ['SUM', 'IF', 'AVERAGE', 'VLOOKUP'], 'min_rows' => 5, 'require_chart' => true],
            'database'    => ['required_tables' => ['students', 'courses', 'enrollments'], 'require_foreign_keys' => true, 'required_queries' => ['SELECT', 'JOIN']],
            default       => [],
        };

        $criterion = new RubricCriterion([
            'name'        => "E2E {$skill} criterion",
            'rule_config' => $ruleConfig,
        ]);
        $criterion->setRelation('testCases', collect());

        if ($skill === 'programming') {
            $criterion->setRelation('testCases', collect([
                new TestCase(['input' => '2', 'expected_output' => '12.57', 'points' => 10, 'is_hidden' => false, 'description' => 'Area for radius 2']),
                new TestCase(['input' => '3', 'expected_output' => '28.27', 'points' => 10, 'is_hidden' => false, 'description' => 'Area for radius 3']),
            ]));
        }

        return collect([$criterion]);
    }

    private function buildSample(string $skill, string $scenario): string
    {
        $ext = ['word' => 'docx', 'spreadsheet' => 'xlsx', 'database' => 'sql', 'programming' => 'py'][$skill];
        $path = $this->workDir . DIRECTORY_SEPARATOR . "{$skill}_{$scenario}." . $ext;

        match ($skill) {
            'word' => $scenario === 'good'
                ? $this->buildWordDocx($path, ['Introduction', 'Background Study'], [
                    str_repeat('The quick brown fox jumps over the lazy dog near the river bank every morning. ', 3),
                    str_repeat('The research focuses on automated assessment of practical IT competency. ', 3),
                    str_repeat('Deterministic checks verify document structure before AI grading begins. ', 3),
                    str_repeat('The system reports every check with exact evidence for faculty review. ', 3),
                ])
                : $this->buildWordDocx($path, [], ['Too short.']),
            'spreadsheet' => $scenario === 'good'
                ? $this->buildGoodXlsx($path)
                : $this->buildPlainXlsx($path),
            'database' => file_put_contents($path, $scenario === 'good' ? $this->goodSql() : $this->badSql()),
            'programming' => file_put_contents($path, $scenario === 'good' ? <<<'PY'
import math


def area_of_circle(radius):
    return math.pi * radius ** 2


def main():
    radius = float(input())
    print(f"{area_of_circle(radius):.2f}")


if __name__ == "__main__":
    main()
PY : "def broken(:\n    pass\n"),
        };

        return $path;
    }

    private function goodSql(): string
    {
        return <<<'SQL'
-- Revalida exam schema
CREATE TABLE `Students` (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  course_id INT,
  FOREIGN KEY (course_id) REFERENCES `Courses`(id)
);

CREATE TABLE Courses (
  id INT PRIMARY KEY,
  title VARCHAR(50)
);

create table if not exists "Enrollments" (
  student_id INT REFERENCES "Students"(id),
  course_id INT,
  CONSTRAINT fk_enroll FOREIGN KEY (course_id) REFERENCES dbo.Courses (id)
);

INSERT INTO `Students` (name, course_id) VALUES ('Juan Dela Cruz', 1);
insert into Courses (title) values ('IT Fundamentals');
UPDATE Students SET name = 'Edited' WHERE id = 1;
SELECT s.name, c.title
FROM Students s
INNER JOIN Enrollments e ON s.id = e.student_id
JOIN Courses c ON c.id = e.course_id
WHERE s.name LIKE '%a%'
GROUP BY s.name
HAVING COUNT(*) > 1
ORDER BY s.name;
SQL;
    }

    private function badSql(): string
    {
        return <<<'SQL'
CREATE TABLE only_one (
  id INT PRIMARY KEY;
SQL;
    }

    private function buildWordDocx(string $path, array $headings, array $bodyParagraphs): void
    {
        $paragraphs = '';
        foreach ($headings as $i => $text) {
            $style = 'Heading' . (($i % 2) + 1);
            $escaped = htmlspecialchars($text, ENT_XML1);
            $paragraphs .= "<w:p><w:pPr><w:pStyle w:val=\"{$style}\"/></w:pPr><w:r><w:t>{$escaped}</w:t></w:r></w:p>";
        }
        foreach ($bodyParagraphs as $text) {
            $escaped = htmlspecialchars($text, ENT_XML1);
            $paragraphs .= "<w:p><w:r><w:t xml:space=\"preserve\">{$escaped}</w:t></w:r></w:p>";
        }

        $zip = new ZipArchive();
        $zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE);
        $zip->addFromString('[Content_Types].xml', $this->docxContentTypes());
        $zip->addFromString('word/styles.xml', <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/></w:style>
  <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/></w:style>
</w:styles>
XML);
        $zip->addFromString('word/document.xml',
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
            . $paragraphs
            . '<w:sectPr/></w:body></w:document>');
        $zip->close();
    }

    private function docxContentTypes(): string
    {
        return <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>
XML;
    }

    private function buildGoodXlsx(string $path): void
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

        $zip = new ZipArchive();
        $zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE);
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
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="10" uniqueCount="7">
  <si><t>Student</t></si>
  <si><t>Name</t></si>
  <si><t>Score</t></si>
  <si><t>Result</t></si>
  <si><t>Gabriel</t></si>
  <si><t>Torrejos</t></si>
  <si><t>Brodith</t></si>
</sst>
XML);
        $zip->addFromString('xl/worksheets/sheet1.xml',
            '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
            . '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            . '<dimension ref="A1:D9"/><sheetData>'
            . '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c></row>'
            . $rows
            . '<row r="9"><c r="C9"><f>SUM(C2:C8)</f><v>525</v></c></row>'
            . '</sheetData></worksheet>');
        $zip->addFromString('xl/worksheets/sheet2.xml', <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <dimension ref="A1:B2"/>
  <sheetData>
    <row r="1"><c r="A1" t="s"><v>4</v></c><c r="B1"><f>AVERAGE(C2:C8)</f><v>75</v></c></row>
    <row r="2"><c r="A2" t="s"><v>6</v></c><c r="B2"><f>VLOOKUP(A2,Grades!A:C,3,FALSE)</f><v>Gabriel</v></c></row>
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
      <c:barChart><c:ser><c:idx val="0"/><c:order val="0"/></c:ser></c:barChart>
    </c:plotArea>
  </c:chart>
</c:chartSpace>
XML);
        $zip->close();
    }

    private function buildPlainXlsx(string $path): void
    {
        $zip = new ZipArchive();
        $zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE);
        $zip->addFromString('xl/workbook.xml', <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheets><sheet name="Notes" sheetId="1" r:id="rId1"/></sheets>
</workbook>
XML);
        $zip->addFromString('xl/worksheets/sheet1.xml', <<<'XML'
<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    <row r="1"><c r="A1"><v>1</v></c><c r="B1"><v>2</v></c></row>
    <row r="2"><c r="A2"><v>3</v></c><c r="B2"><v>4</v></c></row>
  </sheetData>
</worksheet>
XML);
        $zip->close();
    }

    private function removeWorkDir(): void
    {
        if (!is_dir($this->workDir)) {
            return;
        }
        foreach (glob($this->workDir . '/*') ?: [] as $entry) {
            if (is_dir($entry)) {
                // e.g. __pycache__ created next to the python sample
                foreach (glob($entry . '/*') ?: [] as $nested) {
                    @unlink($nested);
                }
                @rmdir($entry);
            } else {
                @unlink($entry);
            }
        }
        @rmdir($this->workDir);
    }
}
