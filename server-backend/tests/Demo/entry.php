<?php

use Illuminate\Contracts\Console\Kernel as ConsoleKernel;
use Illuminate\Contracts\Http\Kernel as HttpKernel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;

$id = (string) getenv('SARAS_DEMO_ID');
$storage = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR
    . 'framework' . DIRECTORY_SEPARATOR . 'testing' . DIRECTORY_SEPARATOR . "demo-$id";
if (!in_array(PHP_SAPI, ['cli', 'cli-server'], true)
    || !preg_match('/^[a-f0-9]{16}$/D', $id) || getenv('APP_ENV') !== 'testing'
    || !is_dir($storage) || getenv('LARAVEL_STORAGE_PATH') !== $storage
    || getenv('APP_CONFIG_CACHE') !== $storage . DIRECTORY_SEPARATOR . 'config.php'
    || file_exists(getenv('APP_CONFIG_CACHE'))) {
    throw new RuntimeException('Start this isolated environment with npm run demo.');
}

require __DIR__ . '/../../vendor/autoload.php';
$app = require __DIR__ . '/../../bootstrap/app.php';
$app->addAbsoluteCachePathPrefix($storage . DIRECTORY_SEPARATOR);
$app->useEnvironmentPath($storage);
$app->useStoragePath($storage);
$http = PHP_SAPI === 'cli-server';
if ($http && (!getenv('SARAS_DEMO_PROXY') ||
    !hash_equals(getenv('SARAS_DEMO_PROXY'), $_SERVER['HTTP_X_DEMO_PROXY'] ?? ''))) {
    http_response_code(403);
    exit;
}
if ($http) {
    $request = Request::capture();
    $app->instance('request', $request);
}
$app->make($http ? HttpKernel::class : ConsoleKernel::class)->bootstrap();

$db = config('database.connections.mysql');
$eval = config('database.connections.eval_mysql');
if (!$app->environment('testing') || config('database.default') !== 'mysql'
    || $db['url'] || $db['unix_socket'] || $db['host'] !== '127.0.0.1'
    || $db['database'] !== "saras_demo_$id" || $db['username'] !== "demo_$id"
    || $eval['host'] !== '127.0.0.1' || $db['port'] === $eval['port']
    || min((int) $db['port'], (int) $eval['port']) < 1024
    || min(strlen($db['password']), strlen($eval['password'])) < 32
    || !preg_match('#^http://127\.0\.0\.1:[0-9]+$#D', config('services.ollama.url'))
    || config('queue.default') !== 'database' || config('filesystems.default') !== 'local') {
    throw new RuntimeException('Unexpected demo configuration.');
}

// Check both Docker hostnames before allowing migrations, HTTP traffic or grading.
foreach (['mysql' => 'app', 'eval_mysql' => 'sql'] as $connection => $purpose) {
    $deadline = time() + ($http ? 0 : 80);
    do {
        try {
            $host = DB::connection($connection)->selectOne('SELECT @@hostname AS host')->host;
            break;
        } catch (Throwable $e) {
            if (time() >= $deadline) {
                throw new RuntimeException("Demo $purpose database did not start.", 0, $e);
            }
            DB::purge($connection);
            sleep(1);
        }
    } while (true);
    if ($host !== "saras-demo-$id-$purpose") {
        throw new RuntimeException("Wrong demo $purpose database.");
    }
}

config([
    'saras.allow_synthetic_ai_inference' => true,
    'saras.allow_live_synthetic_ai_http' => true,
    'saras.allow_synthetic_sandbox_execution' => true,
]);

$loadSize = (int) getenv('SARAS_LOAD_STUDENTS');
if ($loadSize) {
    if (!in_array($loadSize, [10, 25, 40, 50, 100], true)) {
        throw new RuntimeException('Unsupported practice class size.');
    }
    require __DIR__ . '/classroom.php';
}

if ($http) {
    $app->handleRequest($request);
} elseif (in_array($argv[1] ?? '', ['seed', 'seed-accuracy'], true) && getenv('SARAS_DEMO_PASSWORD')) {
    if (DB::select('SHOW TABLES') || Artisan::call('migrate', ['--force' => true]) !== 0) {
        throw new RuntimeException('Expected a new, empty demo database. ' . Artisan::output());
    }
    require __DIR__ . '/seed.php';
} elseif (($argv[1] ?? '') === 'accuracy') {
    require __DIR__ . '/accuracy.php';
} elseif (($argv[1] ?? '') === 'feedback') {
    require __DIR__ . '/feedback.php';
} elseif (($argv[1] ?? '') === 'recovery-scores') {
    $items = App\Models\Submission::where('status', 'queued')->get();
    if ($items->count() !== 8 || App\Models\Submission::count() !== 8) {
        throw new RuntimeException('Expected eight fresh recovery samples.');
    }
    foreach ($items as $submission) {
        app(App\Services\EvaluationOrchestratorService::class)->runDeterministicChecks($submission);
    }
} elseif (($argv[1] ?? '') === 'verify') {
    require __DIR__ . '/verify.php';
} elseif (($argv[1] ?? '') === 'worker') {
    exit(Artisan::call('queue:work', [
        'connection' => 'database', '--sleep' => 1, '--timeout' => 300, '--tries' => 1,
    ], new Symfony\Component\Console\Output\ConsoleOutput()));
} else {
    throw new RuntimeException('Unknown demo operation.');
}
