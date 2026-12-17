<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\OpenRouterService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

class CustomerServiceController extends Controller
{
    /**
     * What the assistant screen needs before the student types anything.
     */
    public function index(): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => [
                'enabled' => OpenRouterService::isReady(),
                'model' => config('openrouter.model'),
                'suggested_questions' => config('openrouter.suggested_questions', []),
            ],
        ]);
    }

    /**
     * Answers a student question with the OpenRouter model.
     */
    public function reply(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'message' => ['required', 'string', 'max:2000'],
            'history' => ['nullable', 'array', 'max:20'],
            'history.*.role' => ['required', 'string', 'in:user,assistant'],
            'history.*.content' => ['required', 'string', 'max:2000'],
        ]);

        $history = collect($validated['history'] ?? [])->map(fn (array $entry) => [
            'role' => $entry['role'],
            'content' => $entry['content'],
        ])->all();

        $messages = [
            ...$history,
            ['role' => 'user', 'content' => $validated['message']],
        ];

        try {
            $reply = OpenRouterService::chat($messages, $this->systemPrompt($request));
        } catch (RuntimeException $exception) {
            return response()->json([
                'status' => 'error',
                'message' => $exception->getMessage(),
            ], 422);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Jawaban siap.',
            'data' => [
                'reply' => $reply,
                'model' => config('openrouter.model'),
            ],
        ]);
    }

    /**
     * The persona, plus a little about who is asking.
     */
    private function systemPrompt(Request $request): string
    {
        $user = $request->user();
        $role = $user->role === 'worker' ? 'a helper (worker)' : 'a customer';
        $name = $user->name;

        return trim(
            config('openrouter.system_prompt')
            ." You are talking to {$name}, who is {$role} on HelpYuu."
        );
    }
}
