<?php

$request = json_decode(stream_get_contents(STDIN), true);
if (!is_array($request)) {
    exit(2);
}

$_GET = is_array($request['get'] ?? null) ? $request['get'] : [];
$_POST = is_array($request['post'] ?? null) ? $request['post'] : [];
$_REQUEST = array_merge($_GET, $_POST);
$_SERVER['REQUEST_METHOD'] = $request['method'] ?? 'GET';
$_SERVER['SCRIPT_NAME'] = '/' . basename((string) ($request['entry_file'] ?? ''));
$_SERVER['REQUEST_URI'] = $_SERVER['SCRIPT_NAME'];
$_SERVER['CONTENT_TYPE'] = 'application/x-www-form-urlencoded';

$entry = basename((string) ($request['entry_file'] ?? ''));
if ($entry === '' || !is_file(getcwd() . '/' . $entry)) {
    fwrite(STDERR, 'Entry file missing');
    exit(2);
}

$schema = $request['schema_file'] ?? null;
if (is_string($schema) && $schema !== '') {
    $schema = basename($schema);
    $sql = file_get_contents(getcwd() . '/' . $schema);
    if ($sql === false) {
        fwrite(STDERR, 'Schema file missing');
        exit(2);
    }
    $database = new PDO(getenv('SARAS_TEST_DSN'));
    $database->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $database->exec($sql);
    $database = null;
}

require getcwd() . '/' . $entry;
