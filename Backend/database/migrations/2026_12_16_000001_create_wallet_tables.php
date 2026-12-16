<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * A worker earns into a balance as soon as a job they were assigned is finished,
 * and turns that balance into money through withdrawal requests an admin approves.
 * Every movement is kept in the ledger so the balance can always be explained.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->unsignedBigInteger('wallet_balance')->default(0);
        });

        Schema::create('withdrawals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('worker_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedBigInteger('amount');
            $table->string('method', 30);
            $table->string('account_name');
            $table->string('account_number');
            $table->string('bank_name')->nullable();
            $table->string('ewallet_provider')->nullable();
            $table->string('status', 20)->default('pending');
            $table->text('admin_note')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('wallet_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('worker_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('service_job_id')->nullable()->constrained('service_jobs')->nullOnDelete();
            $table->foreignId('withdrawal_id')->nullable()->constrained('withdrawals')->nullOnDelete();
            $table->string('type', 20);
            $table->unsignedBigInteger('amount');
            $table->unsignedBigInteger('balance_after');
            $table->string('description');
            $table->timestamps();
        });

        $this->backfillFinishedJobs();
    }

    public function down(): void
    {
        Schema::dropIfExists('wallet_transactions');
        Schema::dropIfExists('withdrawals');

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('wallet_balance');
        });
    }

    /**
     * Jobs that were already finished before the wallet existed still owe the
     * helper who did them, so their earnings are credited here.
     */
    private function backfillFinishedJobs(): void
    {
        DB::table('service_jobs')
            ->where('status', 'completed')
            ->get()
            ->each(function (object $job): void {
                $offer = DB::table('offers')
                    ->where('service_job_id', $job->id)
                    ->where('status', 'accepted')
                    ->first();

                if (! $offer) {
                    return;
                }

                $payment = DB::table('payments')
                    ->where('service_job_id', $job->id)
                    ->where('status', 'paid')
                    ->orderByDesc('id')
                    ->first();

                if (! $payment) {
                    return;
                }

                $balance = (int) DB::table('users')->where('id', $offer->worker_id)->value('wallet_balance');
                $balance += (int) $payment->amount;

                DB::table('users')->where('id', $offer->worker_id)->update(['wallet_balance' => $balance]);
                DB::table('wallet_transactions')->insert([
                    'worker_id' => $offer->worker_id,
                    'service_job_id' => $job->id,
                    'type' => 'credit',
                    'amount' => (int) $payment->amount,
                    'balance_after' => $balance,
                    'description' => 'Pekerjaan selesai: '.$job->title,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            });
    }
};
