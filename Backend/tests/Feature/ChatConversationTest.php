<?php

namespace Tests\Feature;

use App\Models\CampusLocation;
use App\Models\Category;
use App\Models\ChatMessage;
use App\Models\Conversation;
use App\Models\Offer;
use App\Models\ServiceJob;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class ChatConversationTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_customer_can_open_a_chat_with_a_helper_who_offered_on_their_job(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer);
        $this->createOffer($job, $worker, 28000);

        $this->authenticate($customer, 'chat-customer-token');

        $this->postJson('/api/v1/chat/conversations', [
            'service_job_id' => $job->id,
            'partner_id' => $worker->id,
        ])
            ->assertCreated()
            ->assertJsonPath('data.partner.id', $worker->id)
            ->assertJsonPath('data.job.title', 'Deliver documents')
            ->assertJsonPath('data.is_locked', false);

        $this->assertDatabaseHas('conversations', [
            'service_job_id' => $job->id,
            'customer_id' => $customer->id,
            'worker_id' => $worker->id,
        ]);
    }

    public function test_opening_the_same_chat_twice_reuses_the_conversation(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer);
        $this->createOffer($job, $worker, 28000);

        $this->authenticate($customer, 'chat-reuse-token');

        $first = $this->postJson('/api/v1/chat/conversations', [
            'service_job_id' => $job->id,
            'partner_id' => $worker->id,
        ])->assertCreated();

        $second = $this->postJson('/api/v1/chat/conversations', [
            'service_job_id' => $job->id,
            'partner_id' => $worker->id,
        ])->assertCreated();

        $this->assertSame($first->json('data.id'), $second->json('data.id'));
        $this->assertSame(1, Conversation::count());
    }

    public function test_a_chat_closes_after_24_hours_without_a_reply(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer);
        $conversation = $this->createConversation($job, $customer, $worker, [
            'last_message_at' => now()->subHours(26),
            'expires_at' => now()->subHours(2),
        ]);

        ChatMessage::create([
            'conversation_id' => $conversation->id,
            'sender_id' => $worker->id,
            'body' => 'Are you still there?',
            'created_at' => now()->subHours(26),
            'updated_at' => now()->subHours(26),
        ]);

        $this->authenticate($customer, 'locked-customer-token');

        $this->postJson("/api/v1/chat/conversations/{$conversation->id}/messages", [
            'body' => 'Sorry, I missed this.',
        ])->assertStatus(422);

        $this->getJson("/api/v1/chat/conversations/{$conversation->id}")
            ->assertOk()
            ->assertJsonPath('data.is_locked', true)
            ->assertJsonPath('data.seconds_until_lock', 0)
            ->assertJsonCount(1, 'data.messages');

        $this->assertNotNull($conversation->fresh()->locked_at);
    }

    public function test_a_locked_chat_stays_visible_in_the_conversation_list(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer);
        $this->createConversation($job, $customer, $worker, [
            'last_message_at' => now()->subHours(30),
            'expires_at' => now()->subHours(6),
        ]);

        $this->authenticate($customer, 'locked-list-token');

        $this->getJson('/api/v1/chat/conversations')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.is_locked', true);
    }

    public function test_sending_a_message_restarts_the_24_hour_window(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer);
        $conversation = $this->createConversation($job, $customer, $worker, [
            'last_message_at' => now()->subHours(23),
            'expires_at' => now()->addHour(),
        ]);

        $this->authenticate($customer, 'window-token');

        $this->postJson("/api/v1/chat/conversations/{$conversation->id}/messages", [
            'body' => 'One more thing, can you bring the receipt?',
        ])
            ->assertCreated()
            ->assertJsonPath('data.conversation.is_locked', false);

        $fresh = $conversation->fresh();
        $this->assertEqualsWithDelta(
            now()->diffInSeconds($fresh->expires_at, false),
            Conversation::LOCK_WINDOW_HOURS * 3600,
            30,
        );
    }

    public function test_the_conversation_list_carries_the_partner_and_the_last_message(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer);
        $conversation = $this->createConversation($job, $customer, $worker, [
            'last_message_at' => now()->subMinutes(5),
            'expires_at' => now()->addHours(23),
        ]);

        ChatMessage::create([
            'conversation_id' => $conversation->id,
            'sender_id' => $worker->id,
            'body' => 'Meet at the main gate?',
            'created_at' => now()->subMinutes(5),
            'updated_at' => now()->subMinutes(5),
        ]);

        $this->authenticate($customer, 'list-token');

        $this->getJson('/api/v1/chat/conversations')
            ->assertOk()
            ->assertJsonPath('data.0.partner.name', $worker->name)
            ->assertJsonPath('data.0.last_message.body', 'Meet at the main gate?')
            ->assertJsonPath('data.0.unread', 1);
    }

    public function test_marking_a_conversation_as_read_clears_the_unread_counter(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer);
        $conversation = $this->createConversation($job, $customer, $worker);

        $message = ChatMessage::create([
            'conversation_id' => $conversation->id,
            'sender_id' => $worker->id,
            'body' => 'Sent you the location pin.',
        ]);

        $this->authenticate($customer, 'read-token');

        $this->postJson("/api/v1/chat/conversations/{$conversation->id}/read")->assertOk();

        $this->assertNotNull($message->fresh()->read_at);

        $this->getJson('/api/v1/chat/conversations')
            ->assertOk()
            ->assertJsonPath('data.0.unread', 0);
    }

    public function test_a_stranger_cannot_read_or_write_a_conversation(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $stranger = $this->customer('stranger@student.telkomuniversity.ac.id');
        $job = $this->createJob($customer);
        $conversation = $this->createConversation($job, $customer, $worker);

        $this->authenticate($stranger, 'stranger-token');

        $this->getJson("/api/v1/chat/conversations/{$conversation->id}")->assertStatus(403);
        $this->postJson("/api/v1/chat/conversations/{$conversation->id}/messages", [
            'body' => 'Hello?',
        ])->assertStatus(403);
    }

    public function test_a_customer_cannot_open_a_chat_with_a_helper_who_did_not_offer(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer);

        $this->authenticate($customer, 'no-offer-token');

        $this->postJson('/api/v1/chat/conversations', [
            'service_job_id' => $job->id,
            'partner_id' => $worker->id,
        ])->assertStatus(403);

        $this->assertSame(0, Conversation::count());
    }

    public function test_a_worker_can_open_a_chat_with_the_owner_of_the_job_they_offered_on(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer);
        $this->createOffer($job, $worker, 28000);

        $this->authenticate($worker, 'chat-worker-token');

        $this->postJson('/api/v1/chat/conversations', [
            'service_job_id' => $job->id,
            'partner_id' => $customer->id,
        ])
            ->assertCreated()
            ->assertJsonPath('data.partner.id', $customer->id);

        $this->getJson('/api/v1/chat/contacts')
            ->assertOk()
            ->assertJsonPath('data.0.partner.id', $customer->id);
    }

    private function customer(string $email = 'bagja@student.telkomuniversity.ac.id'): User
    {
        return User::factory()->create([
            'email' => $email,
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

    private function categoryId(): int
    {
        return Category::firstOrCreate(
            ['slug' => 'delivery'],
            ['name' => 'Delivery', 'base_price' => 20000, 'min_price' => 10000, 'max_price' => 50000],
        )->id;
    }

    private function locationId(): int
    {
        return CampusLocation::firstOrCreate(
            ['code' => 'GKU'],
            ['name' => 'Gedung Kuliah Umum', 'latitude' => -6.9730070, 'longitude' => 107.6303390],
        )->id;
    }

    private function createJob(User $customer): ServiceJob
    {
        return ServiceJob::create([
            'customer_id' => $customer->id,
            'category_id' => $this->categoryId(),
            'location_id' => $this->locationId(),
            'title' => 'Deliver documents',
            'description' => 'Pick up and deliver documents.',
            'difficulty' => 'easy',
            'budget_min' => 20000,
            'budget_max' => 50000,
        ]);
    }

    private function createOffer(ServiceJob $job, User $worker, int $price): Offer
    {
        return Offer::create([
            'service_job_id' => $job->id,
            'worker_id' => $worker->id,
            'proposed_price' => $price,
            'status' => Offer::STATUS_PENDING,
        ]);
    }

    private function createConversation(
        ServiceJob $job,
        User $customer,
        User $worker,
        array $attributes = [],
    ): Conversation {
        return Conversation::create([
            'service_job_id' => $job->id,
            'customer_id' => $customer->id,
            'worker_id' => $worker->id,
            'last_message_at' => now(),
            'expires_at' => now()->addHours(Conversation::LOCK_WINDOW_HOURS),
            ...$attributes,
        ]);
    }

    private function authenticate(User $user, string $token): void
    {
        Cache::put("auth_token_{$token}", $user->id, now()->addHour());
        $this->withToken($token);
    }
}
