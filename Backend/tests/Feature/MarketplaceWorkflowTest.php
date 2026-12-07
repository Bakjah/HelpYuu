<?php

namespace Tests\Feature;

use App\Models\CampusLocation;
use App\Models\Category;
use App\Models\Offer;
use App\Models\Payment;
use App\Models\ServiceJob;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class MarketplaceWorkflowTest extends TestCase
{
    use RefreshDatabase;

    public function test_accepting_an_offer_creates_a_pending_payment_for_the_customer(): void
    {
        $customer = User::factory()->create(['role' => 'customer']);
        $worker = User::factory()->create(['role' => 'worker']);
        $job = $this->createJob($customer);
        $offer = Offer::create([
            'service_job_id' => $job->id,
            'worker_id' => $worker->id,
            'proposed_price' => 35000,
            'status' => 'pending',
        ]);
        $this->authenticate($customer, 'customer-token');

        $this->postJson("/api/v1/offers/{$offer->id}/accept")
            ->assertOk()
            ->assertJsonPath('data.payment.status', 'pending')
            ->assertJsonPath('data.payment.amount', 35000);

        $this->assertDatabaseHas('service_jobs', ['id' => $job->id, 'status' => 'assigned']);
        $this->assertDatabaseHas('offers', ['id' => $offer->id, 'status' => 'accepted']);
        $this->assertDatabaseHas('payments', [
            'service_job_id' => $job->id,
            'offer_id' => $offer->id,
            'amount' => 35000,
            'status' => 'pending',
        ]);
    }

    public function test_customer_can_create_midtrans_checkout_and_worker_can_update_paid_active_jobs(): void
    {
        config([
            'services.midtrans.server_key' => 'SB-Mid-server-test',
            'services.midtrans.client_key' => 'SB-Mid-client-test',
            'services.midtrans.is_production' => false,
        ]);
        Http::fake([
            'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
                'token' => 'snap-token-test',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-test',
            ], 201),
        ]);

        $customer = User::factory()->create(['role' => 'customer']);
        $worker = User::factory()->create(['role' => 'worker']);
        $job = $this->createJob($customer, ['status' => 'assigned']);
        $offer = Offer::create([
            'service_job_id' => $job->id,
            'worker_id' => $worker->id,
            'proposed_price' => 42000,
            'status' => 'accepted',
        ]);
        $payment = Payment::create([
            'service_job_id' => $job->id,
            'offer_id' => $offer->id,
            'midtrans_order_id' => 'HY-test-order',
            'amount' => 42000,
            'status' => 'pending',
        ]);
        $this->authenticate($customer, 'checkout-customer-token');

        $this->postJson("/api/v1/payments/{$payment->id}/checkout")
            ->assertOk()
            ->assertJsonPath('data.snap_token', 'snap-token-test')
            ->assertJsonPath('data.client_key', 'SB-Mid-client-test');

        $this->assertDatabaseHas('payments', ['id' => $payment->id, 'snap_token' => 'snap-token-test']);
        Http::assertSent(fn ($request) => $request->url() === 'https://app.sandbox.midtrans.com/snap/v1/transactions'
            && $request['transaction_details']['gross_amount'] === 42000);

        $this->postJson('/api/v1/payments/midtrans/notifications', [
            'order_id' => 'HY-test-order',
            'status_code' => '200',
            'gross_amount' => '42000.00',
            'signature_key' => hash('sha512', 'HY-test-order20042000.00SB-Mid-server-test'),
            'transaction_status' => 'settlement',
        ])->assertOk();
        $this->assertDatabaseHas('service_jobs', ['id' => $job->id, 'status' => 'paid']);

        $this->authenticate($worker, 'active-worker-token');
        $this->getJson('/api/v1/worker/active-jobs')
            ->assertOk()
            ->assertJsonPath('data.0.id', $job->id)
            ->assertJsonPath('data.0.status', 'paid');

        $this->patchJson("/api/v1/worker/jobs/{$job->id}/status", ['status' => 'in_progress'])
            ->assertOk();
        $this->patchJson("/api/v1/worker/jobs/{$job->id}/status", ['status' => 'completed'])
            ->assertOk();
        $this->assertDatabaseHas('service_jobs', ['id' => $job->id, 'status' => 'completed']);
    }

    private function createJob(User $customer, array $attributes = []): ServiceJob
    {
        $category = Category::create([
            'name' => 'Delivery',
            'slug' => 'delivery-'.uniqid(),
        ]);
        $location = CampusLocation::create([
            'name' => 'GKU',
            'code' => 'GKU-'.uniqid(),
            'latitude' => -6.9730070,
            'longitude' => 107.6303390,
        ]);

        return ServiceJob::create([
            'customer_id' => $customer->id,
            'category_id' => $category->id,
            'location_id' => $location->id,
            'title' => 'Deliver documents',
            'description' => 'Pick up and deliver documents.',
            'difficulty' => 'easy',
            'budget_min' => 20000,
            'budget_max' => 50000,
            ...$attributes,
        ]);
    }

    private function authenticate(User $user, string $token): void
    {
        Cache::put("auth_token_{$token}", $user->id, now()->addHour());
        $this->withToken($token);
    }
}
