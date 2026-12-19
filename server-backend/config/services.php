<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'token' => env('POSTMARK_TOKEN'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'resend' => [
        'key' => env('RESEND_KEY'),
    ],

    'judge0' => [
        'url'                          => env('JUDGE0_URL', 'http://localhost:2358'),
        'api_key'                      => env('JUDGE0_API_KEY'),
        'timeout'                      => (int) env('JUDGE0_TIMEOUT', 20),
        'cpu_time_limit'               => (float) env('JUDGE0_CPU_TIME_LIMIT', 5.0),
        'wall_time_limit'              => (float) env('JUDGE0_WALL_TIME_LIMIT', 10.0),
        'memory_limit'                 => (int) env('JUDGE0_MEMORY_LIMIT', 262144),
        'max_processes_and_or_threads' => (int) env('JUDGE0_MAX_PROCESSES', 32),
        'max_file_size'                => (int) env('JUDGE0_MAX_FILE_SIZE', 1024),
        'allowed_languages'            => ['python', 'java', 'c'],
    ],

    'web_runner' => [
        'url' => env('WEB_RUNNER_URL'),
        'token' => env('WEB_RUNNER_TOKEN'),
    ],

    'ollama' => [
        'url'                   => env('OLLAMA_URL', 'http://localhost:11434'),
        'model'                 => env('OLLAMA_MODEL', 'qwen3:8b'),
        'quantization'          => env('OLLAMA_QUANTIZATION', 'Q4_K_M'),
        'expected_digest'       => env('OLLAMA_MODEL_DIGEST'),
        'verify_model_metadata' => filter_var(env('OLLAMA_VERIFY_MODEL_METADATA', false), FILTER_VALIDATE_BOOLEAN),
        'timeout'               => (int) env('OLLAMA_TIMEOUT', 180),
        'num_ctx'               => (int) env('OLLAMA_NUM_CTX', 8192),
        'temperature'           => (float) env('OLLAMA_TEMPERATURE', 0),
        'top_p'                 => (float) env('OLLAMA_TOP_P', 0.90),
        'top_k'                 => (int) env('OLLAMA_TOP_K', 20),
        'seed'                  => (int) env('OLLAMA_SEED', 42),
        'num_predict'           => (int) env('OLLAMA_NUM_PREDICT', 2048),
        'prompt_version'        => env('OLLAMA_PROMPT_VERSION', 'saras-eval-v2.0'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
