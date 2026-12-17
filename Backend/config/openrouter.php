<?php

return [
    /*
    |--------------------------------------------------------------------------
    | OpenRouter
    |--------------------------------------------------------------------------
    |
    | Everything the "Customer Service" assistant needs to talk to OpenRouter.
    | The key lives in the environment, never in the repository, and the model
    | can be swapped without touching any code.
    |
    */

    'enabled' => env('OPENROUTER_ENABLED', true),

    'api_key' => env('OPENROUTER_API_KEY'),

    'base_url' => env('OPENROUTER_BASE_URL', 'https://openrouter.ai/api/v1'),

    'model' => env('OPENROUTER_MODEL', 'anthropic/claude-sonnet-4.5'),

    // OpenRouter uses these to show the app in its dashboard.
    'app_name' => env('OPENROUTER_APP_NAME', 'HelpYuu'),

    'site_url' => env('OPENROUTER_SITE_URL', env('APP_URL', 'http://localhost:8000')),

    'timeout' => (int) env('OPENROUTER_TIMEOUT', 60),

    'max_tokens' => (int) env('OPENROUTER_MAX_TOKENS', 1024),

    'temperature' => (float) env('OPENROUTER_TEMPERATURE', 0.7),

    /*
    |--------------------------------------------------------------------------
    | Assistant persona
    |--------------------------------------------------------------------------
    |
    | The system prompt tells the model who it is and what the platform is. It
    | is a plain config value so it can be tuned without a deploy.
    |
    */

    'system_prompt' => env(
        'OPENROUTER_SYSTEM_PROMPT',
        'You are the HelpYuu customer service assistant for Telkom University students. '
        .'HelpYuu is a campus marketplace where students post small jobs (delivering documents, '
        .'moving items, printing, tutoring, campus errands) and other students take them for a fee. '
        .'Answer in the language the student writes in, keep it short and practical, and give '
        .'step-by-step guidance when a student is stuck. If a question is about money, payments, '
        .'or a wallet balance, explain the platform flow instead of inventing balances. Never '
        .'share another student\'s data and never make promises on behalf of the admin team.'
    ),

    /*
    |--------------------------------------------------------------------------
    | Suggested questions
    |--------------------------------------------------------------------------
    |
    | The chips the student can tap instead of typing. Shown on the Customer
    | Service screen.
    |
    */

    'suggested_questions' => [
        'How do I post a new job?',
        'How does the payment and wallet work?',
        'My helper has not shown up yet, what should I do?',
        'How do I withdraw my balance?',
    ],
];
