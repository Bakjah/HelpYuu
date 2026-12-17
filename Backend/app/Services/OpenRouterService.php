<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Talks to OpenRouter. The key, the model and the persona all come from
 * config/openrouter.php, so the assistant can be retuned without a deploy.
 */
class OpenRouterService
{
    /**
     * Is the assistant ready to answer?
     */
    public static function isReady(): bool
    {
        return (bool) config('openrouter.enabled') && filled(config('openrouter.api_key'));
    }

    /**
     * Sends a conversation to the model and returns its reply.
     *
     * @param  array<int, array{role: string, content: string}>  $messages
     */
    public static function chat(array $messages, ?string $systemPrompt = null): string
    {
        if (! config('openrouter.enabled')) {
            throw new RuntimeException('Layanan customer service sedang dinonaktifkan.');
        }

        if (blank(config('openrouter.api_key'))) {
            throw new RuntimeException('Layanan customer service belum dikonfigurasi.');
        }

        $payload = [
            'model' => config('openrouter.model'),
            'messages' => array_values(array_filter([
                $systemPrompt ? ['role' => 'system', 'content' => $systemPrompt] : null,
                ...$messages,
            ])),
            'temperature' => (float) config('openrouter.temperature'),
            'max_tokens' => (int) config('openrouter.max_tokens'),
        ];

        try {
            $response = Http::withToken((string) config('openrouter.api_key'))
                ->baseUrl((string) config('openrouter.base_url'))
                ->withHeaders([
                    'HTTP-Referer' => (string) config('openrouter.site_url'),
                    'X-Title' => (string) config('openrouter.app_name'),
                ])
                ->acceptJson()
                ->asJson()
                ->timeout((int) config('openrouter.timeout'))
                ->post('/chat/completions', $payload);
        } catch (ConnectionException) {
            throw new RuntimeException('Tidak dapat menghubungi layanan AI. Coba lagi sebentar lagi.');
        }

        if ($response->failed()) {
            throw new RuntimeException('Layanan AI sedang sibuk. Coba lagi sebentar lagi.');
        }

        $reply = $response->json('choices.0.message.content');

        if (! is_string($reply) || trim($reply) === '') {
            throw new RuntimeException('Layanan AI tidak mengembalikan jawaban.');
        }

        return trim($reply);
    }
}
