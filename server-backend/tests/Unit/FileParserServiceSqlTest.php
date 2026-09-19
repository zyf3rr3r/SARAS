<?php

namespace Tests\Unit;

use App\Services\FileParserService;
use Tests\TestCase;

class FileParserServiceSqlTest extends TestCase
{
    private array $tempFiles = [];

    protected function tearDown(): void
    {
        foreach ($this->tempFiles as $file) {
            @unlink($file);
        }
        parent::tearDown();
    }

    public function test_extracts_tables_keys_and_dml_across_quoting_and_case(): void
    {
        $result = $this->service()->parseSql($this->writeFixture('full.sql', <<<'SQL'
-- Exam schema (comment trap: CREATE TABLE fake_table; INSERT INTO trap;)
/* Block comment trap: SELECT * FROM ghost; */
# MySQL comment trap: DROP TABLE users;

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

INSERT INTO `Students` (name, course_id) VALUES ('Juan; the; kid', 1);
insert into Courses (title) values ('IT Fundamentals');
UPDATE Students SET name = 'Edited' WHERE id = 1;
Delete from Students WHERE id = 2;
SELECT s.name, c.title
FROM Students s
INNER JOIN Enrollments e ON s.id = e.student_id
JOIN Courses c ON c.id = e.course_id
WHERE s.name LIKE '%a%'
GROUP BY s.name
HAVING COUNT(*) > 1
ORDER BY s.name;
SQL));

        $this->assertSame(8, $result['statement_count']);
        $this->assertSame("INSERT INTO `Students` (name, course_id) VALUES ('Juan; the; kid', 1)", $result['queries'][3]);

        $this->assertSame(['students', 'courses', 'enrollments'], $result['tables_created']);
        $this->assertSame(['courses', 'students'], $result['foreign_keys']);

        $this->assertSame(['CREATE', 'INSERT', 'UPDATE', 'DELETE', 'SELECT'], $result['query_types']);
        $this->assertSame(3, $result['create_count']);
        $this->assertSame(2, $result['insert_count']);
        $this->assertSame(1, $result['update_count']);
        $this->assertSame(1, $result['delete_count']);
        $this->assertSame(4, $result['dml_count']);
        $this->assertSame(1, $result['select_count']);

        $this->assertTrue($result['valid_syntax']);
        $this->assertSame(['JOIN', 'GROUP_BY', 'HAVING', 'ORDER_BY', 'WHERE', 'AGGREGATE'], $result['clauses_found']);
    }

    public function test_unbalanced_parentheses_fail_syntax_check(): void
    {
        $result = $this->service()->parseSql($this->writeFixture('broken.sql', <<<'SQL'
CREATE TABLE broken (
  id INT PRIMARY KEY;
INSERT INTO logs VALUES ('x');
SQL));

        $this->assertSame(2, $result['statement_count']);
        $this->assertSame(['broken'], $result['tables_created']);
        $this->assertFalse($result['valid_syntax']);
    }

    public function test_empty_file_returns_zeroed_result(): void
    {
        $result = $this->service()->parseSql($this->writeFixture('empty.sql', ''));

        $this->assertSame(0, $result['statement_count']);
        $this->assertSame([], $result['tables_created']);
        $this->assertFalse($result['valid_syntax']);
    }

    public function test_missing_file_returns_error(): void
    {
        $result = $this->service()->parseSql(sys_get_temp_dir() . '/saras_missing_' . uniqid() . '.sql');

        $this->assertArrayHasKey('error', $result);
        $this->assertSame(0, $result['query_count']);
        $this->assertFalse($result['valid_syntax']);
    }

    private function service(): FileParserService
    {
        return new FileParserService();
    }

    private function writeFixture(string $name, string $content): string
    {
        $path = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'saras_' . uniqid() . '_' . $name;
        file_put_contents($path, $content);
        $this->tempFiles[] = $path;
        return $path;
    }
}
