<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Throwable;

class WebProjectRuntimeService
{
    public const MAX_PROJECT_BYTES = 2_000_000;

    public static function validateTests(array $tests): ?string
    {
        if ($tests === [] || count($tests) > 10) {
            return 'Add between one and ten PHP request tests.';
        }

        foreach ($tests as $test) {
            if (!is_array($test)) {
                return 'Each PHP request test must be an object.';
            }
            $entry = $test['entry_file'] ?? null;
            if (!self::validFileName($entry, ['php'])) {
                return 'Each PHP request test needs a submitted .php entry file name.';
            }
            if (!in_array(strtoupper((string) ($test['method'] ?? 'GET')), ['GET', 'POST'], true)) {
                return 'PHP request test method must be GET or POST.';
            }
            foreach (['get', 'post'] as $field) {
                if (isset($test[$field]) && (!is_array($test[$field]) || count($test[$field]) > 20)) {
                    return "PHP request test {$field} fields must be an object with at most 20 entries.";
                }
                foreach (($test[$field] ?? []) as $key => $value) {
                    if (!is_string($key) || !preg_match('/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/', $key) || !is_scalar($value) || strlen((string) $value) > 1000) {
                        return "PHP request test {$field} fields must have simple names and short scalar values.";
                    }
                }
            }
            if (isset($test['schema_file']) && $test['schema_file'] !== '' && !self::validFileName($test['schema_file'], ['sql'])) {
                return 'PHP request test schema file must name a submitted .sql file.';
            }
            $output = $test['expected_output_contains'] ?? null;
            $db = $test['expected_sql_scalar'] ?? null;
            if (($output === null || !is_string($output) || trim($output) === '') && $db === null) {
                return 'Each PHP request test needs an expected response or database value.';
            }
            if ($output !== null && (!is_string($output) || strlen($output) > 1000)) {
                return 'Expected response text must be at most 1000 characters.';
            }
            if ($db !== null) {
                if (!is_array($db) || !isset($test['schema_file']) || !self::validFileName($test['schema_file'], ['sql'])
                    || !is_string($db['query'] ?? null) || !preg_match('/^\s*SELECT\b/i', $db['query'])
                    || str_contains($db['query'], ';') || strlen($db['query']) > 500
                    || !array_key_exists('value', $db) || !is_scalar($db['value'])) {
                    return 'Database expectations need a submitted SQL schema, one SELECT query, and a scalar expected value.';
                }
            }
        }

        return null;
    }

    public function run(array $filePaths, array $tests): array
    {
        if (!app()->environment('testing') || config('saras.allow_synthetic_sandbox_execution') !== true) {
            return ['available' => false, 'error' => 'Web Development runtime execution is disabled.'];
        }

        $error = self::validateTests($tests);
        if ($error !== null) {
            return ['available' => false, 'error' => $error];
        }

        $url = trim((string) config('services.web_runner.url'));
        $token = trim((string) config('services.web_runner.token'));
        if ($url === '' || $token === '') {
            return ['available' => false, 'error' => 'Isolated Web Development runner is not configured.'];
        }
        if ($filePaths === [] || count($filePaths) > 30) {
            return ['available' => false, 'error' => 'Runtime tests need between one and thirty submitted project files.'];
        }

        $files = [];
        $bytes = 0;
        foreach ($filePaths as $path) {
            if (!is_file($path)) {
                return ['available' => false, 'error' => 'A submitted project file is missing.'];
            }
            $name = basename($path);
            if (!self::validFileName($name, ['html', 'htm', 'css', 'js', 'php', 'sql']) || isset($files[strtolower($name)])) {
                return ['available' => false, 'error' => 'Project file names must be unique, flat, and use a supported web extension.'];
            }
            $bytes += filesize($path);
            if ($bytes > self::MAX_PROJECT_BYTES) {
                return ['available' => false, 'error' => 'Runtime test project exceeds the 2 MB runner limit.'];
            }
            $content = file_get_contents($path);
            if ($content === false) {
                return ['available' => false, 'error' => 'A submitted project file could not be read.'];
            }
            $files[strtolower($name)] = ['name' => $name, 'content' => base64_encode($content)];
        }

        try {
            $response = Http::withToken($token)->timeout(75)->post(rtrim($url, '/') . '/run', [
                'files' => array_values($files),
                'tests' => array_values($tests),
            ]);
            if (!$response->successful() || $response->json('success') !== true) {
                return ['available' => false, 'error' => 'Isolated runner rejected the request or is unavailable.'];
            }
            $results = $response->json('tests');
            if (!is_array($results) || count($results) !== count($tests)
                || collect($results)->contains(fn ($result) => !is_array($result) || !is_bool($result['passed'] ?? null))) {
                return ['available' => false, 'error' => 'Isolated runner returned incomplete test results.'];
            }
            return ['available' => true, 'tests' => $results];
        } catch (Throwable) {
            return ['available' => false, 'error' => 'Isolated Web Development runner is unavailable.'];
        }
    }

    private static function validFileName(mixed $name, array $extensions): bool
    {
        return is_string($name)
            && (bool) preg_match('/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}$/', $name)
            && in_array(strtolower(pathinfo($name, PATHINFO_EXTENSION)), $extensions, true);
    }
}
