<?php

function respond(int $status, array $body): never
{
    http_response_code($status);
    header('Content-Type: application/json');
    echo json_encode($body, JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function validName(mixed $name, array $extensions): bool
{
    return is_string($name)
        && (bool) preg_match('/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}$/', $name)
        && in_array(strtolower(pathinfo($name, PATHINFO_EXTENSION)), $extensions, true);
}

function removeProject(string $directory): void
{
    $entries = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($directory, FilesystemIterator::SKIP_DOTS),
        RecursiveIteratorIterator::CHILD_FIRST
    );
    foreach ($entries as $entry) {
        if ($entry->isDir() && !$entry->isLink()) {
            rmdir($entry->getPathname());
        } else {
            unlink($entry->getPathname());
        }
    }
    rmdir($directory);
}

function runRequest(string $directory, array $test): array
{
    $entry = $test['entry_file'];
    $command = [
        'timeout', '-k', '1', '4', 'su-exec', 'sarasbox',
        'php', '-d', 'memory_limit=64M', '-d', 'max_execution_time=3',
        '-d', 'allow_url_fopen=0', '-d', 'open_basedir=' . $directory . ':/opt/saras',
        '-d', 'disable_functions=exec,shell_exec,system,passthru,proc_open,popen,pcntl_exec,fsockopen,stream_socket_client,chmod,chown,chgrp,symlink,link,mkdir,rmdir',
        '/opt/saras/web-request.php',
    ];
    $process = proc_open($command, [
        0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w'],
    ], $pipes, $directory, [
        'PATH' => '/usr/local/bin:/usr/bin:/bin',
        'SARAS_TEST_DSN' => 'sqlite:' . $directory . '/assessment.sqlite',
    ]);
    if (!is_resource($process)) {
        return ['passed' => false, 'error' => 'Request process could not start.'];
    }

    fwrite($pipes[0], json_encode([
        'entry_file' => $test['entry_file'],
        'method' => $test['method'] ?? 'GET',
        'get' => $test['get'] ?? [],
        'post' => $test['post'] ?? [],
        'schema_file' => $test['schema_file'] ?? null,
    ]));
    fclose($pipes[0]);
    stream_set_blocking($pipes[1], false);
    stream_set_blocking($pipes[2], false);
    $output = '';
    $error = '';
    $exitCode = null;
    $deadline = microtime(true) + 6;
    do {
        $output .= stream_get_contents($pipes[1]);
        $error .= stream_get_contents($pipes[2]);
        if (strlen($output) > 65536 || strlen($error) > 65536) {
            proc_terminate($process);
            $error = 'Request output exceeded 64 KB.';
            break;
        }
        $status = proc_get_status($process);
        if (!$status['running']) {
            $exitCode = $status['exitcode'];
            break;
        }
        usleep(10000);
    } while (microtime(true) < $deadline);
    if ($exitCode === null) {
        proc_terminate($process);
        $error = 'Request exceeded the execution time limit.';
    }
    $output .= stream_get_contents($pipes[1]);
    $error .= stream_get_contents($pipes[2]);
    fclose($pipes[1]);
    fclose($pipes[2]);
    proc_close($process);

    $passed = $exitCode === 0;
    $expectedOutput = $test['expected_output_contains'] ?? null;
    if (is_string($expectedOutput) && trim($expectedOutput) !== '') {
        $passed = $passed && str_contains($output, $expectedOutput);
    }
    $actualValue = null;
    if (isset($test['expected_sql_scalar'])) {
        try {
            $query = $test['expected_sql_scalar']['query'];
            if (!preg_match('/^\s*SELECT\b/i', $query) || str_contains($query, ';')) {
                throw new RuntimeException('Expected query must be one SELECT statement.');
            }
            $db = new PDO('sqlite:' . $directory . '/assessment.sqlite');
            $actualValue = $db->query($query)->fetchColumn();
            $passed = $passed && (string) $actualValue === (string) $test['expected_sql_scalar']['value'];
        } catch (Throwable $exception) {
            $passed = false;
            $error = $exception->getMessage();
        }
    }

    return [
        'name' => substr((string) ($test['name'] ?? $entry), 0, 100),
        'passed' => $passed,
        'output_excerpt' => substr($output, 0, 1000),
        'actual_db_value' => $actualValue,
        'error' => substr(trim($error), 0, 500),
    ];
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST' || parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) !== '/run') {
    respond(404, ['success' => false]);
}
$token = getenv('WEB_RUNNER_TOKEN');
$authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
if (!$token || !hash_equals('Bearer ' . $token, $authorization)) {
    respond(403, ['success' => false]);
}
$input = fopen('php://input', 'rb');
$raw = stream_get_contents($input, 3_000_001);
fclose($input);
if (strlen($raw) > 3_000_000) {
    respond(413, ['success' => false]);
}
$payload = json_decode($raw, true);
$files = $payload['files'] ?? null;
$tests = $payload['tests'] ?? null;
if (!is_array($files) || count($files) < 1 || count($files) > 30 || !is_array($tests) || count($tests) < 1 || count($tests) > 10) {
    respond(422, ['success' => false]);
}
$sourceFiles = [];
$bytes = 0;
foreach ($files as $file) {
    $name = $file['name'] ?? null;
    $content = base64_decode((string) ($file['content'] ?? ''), true);
    if (!validName($name, ['html', 'htm', 'css', 'js', 'php', 'sql']) || $content === false || isset($sourceFiles[strtolower($name)])) {
        respond(422, ['success' => false]);
    }
    $bytes += strlen($content);
    if ($bytes > 2_000_000) {
        respond(413, ['success' => false]);
    }
    $sourceFiles[strtolower($name)] = [$name, $content];
}

$results = [];
foreach ($tests as $test) {
    $entry = $test['entry_file'] ?? null;
    $schema = $test['schema_file'] ?? null;
    if ($schema === '') {
        $schema = null;
    }
    if (!validName($entry, ['php']) || !isset($sourceFiles[strtolower($entry)])
        || ($schema !== null && (!validName($schema, ['sql']) || !isset($sourceFiles[strtolower($schema)])))) {
        respond(422, ['success' => false]);
    }
    $test['entry_file'] = $sourceFiles[strtolower($entry)][0];
    if ($schema !== null) {
        $test['schema_file'] = $sourceFiles[strtolower($schema)][0];
    }
    $directory = '/tmp/saras-' . bin2hex(random_bytes(12));
    mkdir($directory, 0700);
    try {
        foreach ($sourceFiles as [$name, $content]) {
            $path = $directory . '/' . $name;
            file_put_contents($path, $content);
            chown($path, 10001);
            chmod($path, 0600);
        }
        chown($directory, 10001);
        $results[] = runRequest($directory, $test);
    } catch (Throwable $exception) {
        $results[] = ['name' => (string) ($test['name'] ?? $entry), 'passed' => false, 'error' => substr($exception->getMessage(), 0, 500)];
    } finally {
        removeProject($directory);
    }
}

respond(200, ['success' => true, 'tests' => $results]);
