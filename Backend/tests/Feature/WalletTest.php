<?php

namespace Tests\Feature;

use App\Models\CampusLocation;
use App\Models\Category;
use App\Models\Offer;
use App\Models\Payment;
use App\Models\ServiceJob;
use App\Models\User;
use App\Models\WalletTransaction;
use App\Models\Withdrawal;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class WalletTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_finished_job_credits_the_helper_wallet_once(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer, ['status' => 'accepted']);
        $offer = $this->createOffer($job, $worker, 30000, 'accepted');
        Payment::create([
            'service_job_id' => $job->id,
            'offer_id' => $offer->id,
            'midtrans_order_id' => 'HY-wallet-order',
            'amount' => 30000,
            'method' => 'cash',
            'status' => 'pending',
        ]);

        $this->authenticate($worker, 'finishing-worker-token');
        $this->patchJson("/api/v1/worker/jobs/{$job->id}/status", ['status' => 'in_progress'])->assertOk();
        $this->patchJson("/api/v1/worker/jobs/{$job->id}/status", ['status' => 'completed'])->assertOk();

        $this->assertDatabaseHas('users', ['id' => $worker->id, 'wallet_balance' => 30000]);
        $this->assertDatabaseHas('wallet_transactions', [
            'worker_id' => $worker->id,
            'service_job_id' => $job->id,
            'type' => 'credit',
            'amount' => 30000,
            'balance_after' => 30000,
        ]);

        // The cash landing after the job is finished must not pay the helper twice.
        $payment = Payment::firstOrFail();
        $this->postJson("/api/v1/worker/payments/{$payment->id}/confirm-cash")->assertOk();

        $this->assertDatabaseHas('payments', ['id' => $payment->id, 'status' => 'paid']);
        $this->assertSame(1, WalletTransaction::where('worker_id', $worker->id)->count());
        $this->assertSame(30000, $worker->fresh()->wallet_balance);
    }

    public function test_the_paid_amount_is_what_reaches_the_wallet(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer, ['status' => 'accepted']);
        $offer = $this->createOffer($job, $worker, 30000, 'accepted');
        Payment::create([
            'service_job_id' => $job->id,
            'offer_id' => $offer->id,
            'midtrans_order_id' => 'HY-wallet-paid-order',
            'amount' => 28000,
            'method' => 'ewallet',
            'status' => 'paid',
            'paid_at' => now(),
        ]);

        $this->authenticate($worker, 'paid-amount-worker-token');
        $this->patchJson("/api/v1/worker/jobs/{$job->id}/status", ['status' => 'in_progress'])->assertOk();
        $this->patchJson("/api/v1/worker/jobs/{$job->id}/status", ['status' => 'completed'])->assertOk();

        // The payment was already logged, so its amount is what the wallet holds.
        $this->assertDatabaseHas('wallet_transactions', [
            'worker_id' => $worker->id,
            'service_job_id' => $job->id,
            'type' => 'credit',
            'amount' => 28000,
        ]);
        $this->assertSame(28000, $worker->fresh()->wallet_balance);
    }

    public function test_the_wallet_screen_reports_the_balance_and_the_ledger(): void
    {
        $customer = $this->customer();
        $worker = $this->worker();
        $job = $this->createJob($customer, ['status' => 'completed']);
        $this->createOffer($job, $worker, 25000, 'accepted');
        WalletTransaction::create([
            'worker_id' => $worker->id,
            'service_job_id' => $job->id,
            'type' => 'credit',
            'amount' => 25000,
            'balance_after' => 25000,
            'description' => 'Pekerjaan selesai: Deliver documents',
        ]);
        $worker->forceFill(['wallet_balance' => 25000])->save();

        $this->authenticate($worker, 'wallet-screen-token');

        $this->getJson('/api/v1/worker/wallet')
            ->assertOk()
            ->assertJsonPath('data.balance', 25000)
            ->assertJsonPath('data.available_balance', 25000)
            ->assertJsonPath('data.pending_withdrawal', 0)
            ->assertJsonCount(1, 'data.transactions');
    }

    public function test_a_withdrawal_waits_for_admin_approval_before_the_money_leaves_the_balance(): void
    {
        $worker = $this->worker();
        $worker->forceFill(['wallet_balance' => 50000])->save();

        $this->authenticate($worker, 'withdrawing-worker-token');
        $this->postJson('/api/v1/worker/wallet/withdraw', [
            'amount' => 20000,
            'method' => 'ewallet',
            'account_name' => 'Dimas Pratama',
            'account_number' => '081234567890',
            'ewallet_provider' => 'GoPay',
        ])->assertCreated();

        $withdrawal = Withdrawal::firstOrFail();
        $this->assertSame('pending', $withdrawal->status);

        // The money is reserved, not spent, while the request waits.
        $this->getJson('/api/v1/worker/wallet')
            ->assertOk()
            ->assertJsonPath('data.balance', 50000)
            ->assertJsonPath('data.available_balance', 30000)
            ->assertJsonPath('data.pending_withdrawal', 20000);

        $admin = $this->admin();
        $this->authenticate($admin, 'approving-admin-token');
        $this->patchJson("/api/v1/admin/withdrawals/{$withdrawal->id}", ['status' => 'approved'])->assertOk();

        $this->assertDatabaseHas('withdrawals', ['id' => $withdrawal->id, 'status' => 'approved']);
        $this->assertDatabaseHas('users', ['id' => $worker->id, 'wallet_balance' => 30000]);
        $this->assertDatabaseHas('wallet_transactions', [
            'worker_id' => $worker->id,
            'withdrawal_id' => $withdrawal->id,
            'type' => 'debit',
            'amount' => 20000,
            'balance_after' => 30000,
        ]);
    }

    public function test_a_rejected_withdrawal_leaves_the_balance_untouched(): void
    {
        $worker = $this->worker();
        $worker->forceFill(['wallet_balance' => 50000])->save();

        $this->authenticate($worker, 'rejected-withdrawal-token');
        $this->postJson('/api/v1/worker/wallet/withdraw', [
            'amount' => 20000,
            'method' => 'bank_transfer',
            'account_name' => 'Dimas Pratama',
            'account_number' => '1234567890',
            'bank_name' => 'BCA',
        ])->assertCreated();

        $withdrawal = Withdrawal::firstOrFail();

        $admin = $this->admin();
        $this->authenticate($admin, 'rejecting-admin-token');
        $this->patchJson("/api/v1/admin/withdrawals/{$withdrawal->id}", [
            'status' => 'rejected',
            'admin_note' => 'Rekening tidak sesuai.',
        ])->assertOk();

        $this->assertDatabaseHas('withdrawals', [
            'id' => $withdrawal->id,
            'status' => 'rejected',
            'admin_note' => 'Rekening tidak sesuai.',
        ]);
        $this->assertSame(50000, $worker->fresh()->wallet_balance);
        $this->assertSame(0, WalletTransaction::where('type', 'debit')->count());
    }

    public function test_a_helper_cannot_withdraw_more_than_the_available_balance(): void
    {
        $worker = $this->worker();
        $worker->forceFill(['wallet_balance' => 15000])->save();

        $this->authenticate($worker, 'greedy-worker-token');

        $this->postJson('/api/v1/worker/wallet/withdraw', [
            'amount' => 25000,
            'method' => 'ewallet',
            'account_name' => 'Dimas Pratama',
            'account_number' => '081234567890',
            'ewallet_provider' => 'GoPay',
        ])->assertStatus(422);

        $this->assertDatabaseCount('withdrawals', 0);
    }

    public function test_a_withdrawal_needs_the_destination_that_matches_its_method(): void
    {
        $worker = $this->worker();
        $worker->forceFill(['wallet_balance' => 50000])->save();

        $this->authenticate($worker, 'incomplete-withdrawal-token');

        $this->postJson('/api/v1/worker/wallet/withdraw', [
            'amount' => 20000,
            'method' => 'bank_transfer',
            'account_name' => 'Dimas Pratama',
            'account_number' => '1234567890',
        ])->assertStatus(422);

        $this->postJson('/api/v1/worker/wallet/withdraw', [
            'amount' => 20000,
            'method' => 'ewallet',
            'account_name' => 'Dimas Pratama',
            'account_number' => '081234567890',
        ])->assertStatus(422);

        $this->assertDatabaseCount('withdrawals', 0);
    }

    public function test_a_withdrawal_cannot_be_reviewed_twice(): void
    {
        $worker = $this->worker();
        $worker->forceFill(['wallet_balance' => 50000])->save();

        $this->authenticate($worker, 'twice-reviewed-worker-token');
        $this->postJson('/api/v1/worker/wallet/withdraw', [
            'amount' => 20000,
            'method' => 'ewallet',
            'account_name' => 'Dimas Pratama',
            'account_number' => '081234567890',
            'ewallet_provider' => 'GoPay',
        ])->assertCreated();

        $withdrawal = Withdrawal::firstOrFail();

        $admin = $this->admin();
        $this->authenticate($admin, 'double-review-admin-token');
        $this->patchJson("/api/v1/admin/withdrawals/{$withdrawal->id}", ['status' => 'approved'])->assertOk();
        $this->patchJson("/api/v1/admin/withdrawals/{$withdrawal->id}", ['status' => 'approved'])->assertStatus(422);

        $this->assertSame(30000, $worker->fresh()->wallet_balance);
    }

    public function test_a_customer_cannot_reach_the_wallet_endpoints(): void
    {
        $customer = $this->customer();

        $this->authenticate($customer, 'customer-wallet-token');

        $this->getJson('/api/v1/worker/wallet')->assertStatus(403);
        $this->postJson('/api/v1/worker/wallet/withdraw', [
            'amount' => 20000,
            'method' => 'ewallet',
            'account_name' => 'Bagja',
            'account_number' => '081234567890',
            'ewallet_provider' => 'GoPay',
        ])->assertStatus(403);
        $this->getJson('/api/v1/admin/withdrawals')->assertStatus(403);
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

    private function admin(): User
    {
        return User::factory()->create([
            'role' => 'admin',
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

    private function createJob(User $customer, array $attributes = []): ServiceJob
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
            ...$attributes,
        ]);
    }

    private function createOffer(ServiceJob $job, User $worker, int $price, string $status = 'pending'): Offer
    {
        return Offer::create([
            'service_job_id' => $job->id,
            'worker_id' => $worker->id,
            'proposed_price' => $price,
            'status' => $status,
        ]);
    }

    private function authenticate(User $user, string $token): void
    {
        Cache::put("auth_token_{$token}", $user->id, now()->addHour());
        $this->withToken($token);
    }
}
