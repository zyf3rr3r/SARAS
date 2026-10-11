<?php

namespace Tests\Unit;

use App\Services\FileParserService;
use Tests\TestCase;

class FileParserServiceWebTest extends TestCase
{
    private array $tempFiles = [];

    protected function tearDown(): void
    {
        foreach ($this->tempFiles as $file) {
            @unlink($file);
        }
        parent::tearDown();
    }

    public function test_parses_multi_file_web_project_correctly(): void
    {
        $htmlFile = $this->writeFixture('index.html', <<<'HTML'
<!DOCTYPE html>
<html>
<head><title>Student Registration</title></head>
<body>
    <header><h1>SMCC Student Portal</h1></header>
    <main>
        <form method="POST" action="process.php">
            <input type="text" name="student_id" placeholder="ID Number" />
            <button type="submit">Submit</button>
        </form>
    </main>
</body>
</html>
HTML);

        $cssFile = $this->writeFixture('style.css', <<<'CSS'
body { font-family: sans-serif; margin: 0; }
.container { display: flex; flex-direction: column; }
@media (max-width: 768px) {
    .container { flex-direction: row; }
}
CSS);

        $jsFile = $this->writeFixture('app.js', <<<'JS'
document.addEventListener('DOMContentLoaded', function() {
    const btn = document.querySelector('button');
    btn.onclick = function() {
        console.log('Button clicked');
    };
});
JS);

        $phpFile = $this->writeFixture('process.php', <<<'PHP'
<?php
session_start();
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $id = $_POST['student_id'] ?? '';
    $_SESSION['id'] = $id;
    $pdo = new PDO('mysql:host=localhost;dbname=saras', 'root', '');
    $stmt = $pdo->prepare('INSERT INTO students (student_id) VALUES (?)');
    $stmt->execute([$id]);
}
?>
PHP);

        $sqlFile = $this->writeFixture('schema.sql', <<<'SQL'
CREATE TABLE students (
    id INT PRIMARY KEY AUTO_INCREMENT,
    student_id VARCHAR(50) NOT NULL
);
INSERT INTO students (student_id) VALUES ('2026-0001');
SQL);

        $service = new FileParserService();
        $result = $service->parseWebProjectFiles([$htmlFile, $cssFile, $jsFile, $phpFile, $sqlFile]);

        $this->assertSame(5, $result['total_files']);
        $this->assertTrue($result['html']['has_html']);
        $this->assertTrue($result['html']['has_form']);
        $this->assertTrue($result['html']['has_inputs']);
        $this->assertTrue($result['html']['has_semantic']);

        $this->assertTrue($result['css']['has_css']);
        $this->assertTrue($result['css']['has_responsive']);
        $this->assertTrue($result['css']['has_flex_grid']);

        $this->assertTrue($result['js']['has_js']);
        $this->assertTrue($result['js']['has_events']);
        $this->assertTrue($result['js']['has_dom']);

        $this->assertTrue($result['php']['has_php']);
        $this->assertTrue($result['php']['syntax_valid']);
        $this->assertTrue($result['php']['handles_request']);
        $this->assertTrue($result['php']['has_session']);
        $this->assertTrue($result['php']['db_operations']);

        $this->assertTrue($result['sql']['has_sql']);
        $this->assertContains('students', $result['sql']['tables_created']);
        $this->assertTrue($result['sql']['has_queries']);
    }

    private function writeFixture(string $name, string $content): string
    {
        $path = tempnam(sys_get_temp_dir(), 'saras_test_') . '_' . $name;
        file_put_contents($path, $content);
        $this->tempFiles[] = $path;
        return $path;
    }
}
