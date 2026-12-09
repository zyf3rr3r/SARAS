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
        'url'     => env('JUDGE0_URL', 'http://localhost:2358'),
        'api_key' => env('JUDGE0_API_KEY'),
    ],

    'web_runner' => [
        'url' => env('WEB_RUNNER_URL'),
        'token' => env('WEB_RUNNER_TOKEN'),
    ],

    'ollama' => [
        'url'            => env('OLLAMA_URL', 'http://localhost:11434'),
        'model'          => env('OLLAMA_MODEL', 'qwen3:8b'),
        'quantization'   => env('OLLAMA_QUANTIZATION', 'Q4_K_M'),
        'timeout'        => (int) env('OLLAMA_TIMEOUT', 120),
        'num_ctx'        => (int) env('OLLAMA_NUM_CTX', 8192),
        'temperature'    => (float) env('OLLAMA_TEMPERATURE', 0),
        'top_p'          => (float) env('OLLAMA_TOP_P', 0.90),
        'top_k'          => (int) env('OLLAMA_TOP_K', 20),
        'seed'           => (int) env('OLLAMA_SEED', 42),
        'num_predict'    => (int) env('OLLAMA_NUM_PREDICT', 2048),
        'prompt_version' => env('OLLAMA_PROMPT_VERSION', 'saras-eval-v1.0'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

];
