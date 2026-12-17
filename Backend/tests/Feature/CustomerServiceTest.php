<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class CustomerServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_assistant_answers_a_question(): void
    {
        config(['openrouter.api_key' => 'test-key']);

        Http::fake([
            'openrouter.ai/*' => Http::response([
                'choices' => [
                    ['message' => ['content' => 'Open Create a Job, describe the task, and pick a budget.']],
                ],
            ]),
        ]);

        $this->authenticate($this->customer());

        $this->postJson('/api/v1/ai/customer-service', ['message' => 'How do I post a job?'])
            ->assertOk()
            ->assertJsonPath('data.reply', 'Open Create a Job, describe the task, and pick a budget.');
    }

    public function test_the_assistant_receives_the_conversation_so_far(): void
    {
        config(['openrouter.api_key' => 'test-key']);

        Http::fake([
            'openrouter.ai/*' => Http::response([
                'choices' => [['message' => ['content' => 'Your balance sits in My Wallet.']]],
            ]),
        ]);

        $this->authenticate($this->worker());

        $this->postJson('/api/v1/ai/customer-service', [
            'message' => 'And the wallet?',
            'history' => [
                ['role' => 'user', 'content' => 'How do I post a job?'],
                ['role' => 'assistant', 'content' => 'Use Create a Job.'],
            ],
        ])->assertOk();

        Http::assertSent(function ($request) {
            $messages = $request->data()['messages'];

            return count($messages) === 4
                && $messages[0]['role'] === 'system'
                && $messages[1]['content'] === 'How do I post a job?'
                && $messages[3]['content'] === 'And the wallet?';
        });
    }

    public function test_the_assistant_needs_a_question(): void
    {
        config(['openrouter.api_key' => 'test-key']);
        Http::fake();

        $this->authenticate($this->customer());

        $this->postJson('/api/v1/ai/customer-service', ['message' => ''])->assertStatus(422);
        Http::assertNothingSent();
    }

    public function test_the_assistant_stays_quiet_when_it_is_not_configured(): void
    {
        config(['openrouter.api_key' => '']);
        Http::fake();

        $this->authenticate($this->customer());

        $this->postJson('/api/v1/ai/customer-service', ['message' => 'Hello?'])->assertStatus(422);
        Http::assertNothingSent();
    }

    public function test_the_assistant_screen_reports_whether_it_can_answer(): void
    {
        config(['openrouter.api_key' => '']);

        $this->authenticate($this->customer());

        $this->getJson('/api/v1/ai/customer-service')
            ->assertOk()
            ->assertJsonPath('data.enabled', false)
            ->assertJsonStructure(['data' => ['enabled', 'model', 'suggested_questions']]);
    }

    private function customer(): User
    {
        return User::factory()->create([
            'role' => 'customer',
            'verification_status' => 'approved',
        ]);
    }

    private function worker(): User
    {
        return User::factory()->create([
            'role' => 'worker',
            'verification_status' => 'approved',
        ]);
    }

    private function authenticate(User $user, string $token = 'customer-service-token'): void
    {
        Cache::put("auth_token_{$token}", $user->id, now()->addHour());
        $this->withToken($token);
    }
}
