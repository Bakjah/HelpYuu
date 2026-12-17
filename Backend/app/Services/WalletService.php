<?php

namespace App\Services;

use App\Models\ServiceJob;
use App\Models\User;
use App\Models\WalletTransaction;
use App\Models\Withdrawal;
use Illuminate\Support\Facades\DB;

/**
 * The worker's money: what the platform owes them for finished jobs, and what
 * they have asked to be paid out.
 */
class WalletService
{
    /**
     * Credits a helper for a job they finished. Safe to call more than once —
     * a job can only ever be credited to the wallet once.
     */
    public static function creditForCompletedJob(ServiceJob $job): ?WalletTransaction
    {
        if ($job->status !== ServiceJob::STATUS_COMPLETED) {
            return null;
        }

        $offer = $job->offers()->where('status', 'accepted')->first();

        if (! $offer) {
            return null;
        }

        $payment = $job->payment()->where('status', 'paid')->latest('paid_at')->first();
        $amount = (int) ($payment?->amount ?? $offer->proposed_price);

        if ($amount <= 0) {
            return null;
        }

        return DB::transaction(function () use ($job, $offer, $amount): ?WalletTransaction {
            $alreadyCredited = WalletTransaction::query()
                ->where('service_job_id', $job->id)
                ->where('type', WalletTransaction::TYPE_CREDIT)
                ->exists();

            if ($alreadyCredited) {
                return null;
            }

            $worker = User::query()->lockForUpdate()->findOrFail($offer->worker_id);
            $balance = (int) $worker->wallet_balance + $amount;

            $worker->forceFill(['wallet_balance' => $balance])->save();

            return WalletTransaction::create([
                'worker_id' => $worker->id,
                'service_job_id' => $job->id,
                'type' => WalletTransaction::TYPE_CREDIT,
                'amount' => $amount,
                'balance_after' => $balance,
                'description' => 'Pekerjaan selesai: '.$job->title,
            ]);
        });
    }

    /**
     * Money the worker already owns but has not been paid out yet.
     */
    public static function pendingAmount(User $worker): int
    {
        return (int) Withdrawal::query()
            ->where('worker_id', $worker->id)
            ->where('status', Withdrawal::STATUS_PENDING)
            ->sum('amount');
    }

    public static function availableBalance(User $worker): int
    {
        return max(0, (int) $worker->wallet_balance - self::pendingAmount($worker));
    }

    /**
     * Pays a withdrawal out of the balance the moment an admin approves it.
     */
    public static function payWithdrawal(Withdrawal $withdrawal): WalletTransaction
    {
        return DB::transaction(function () use ($withdrawal): WalletTransaction {
            $worker = User::query()->lockForUpdate()->findOrFail($withdrawal->worker_id);
            $balance = (int) $worker->wallet_balance - (int) $withdrawal->amount;

            $worker->forceFill(['wallet_balance' => $balance])->save();

            return WalletTransaction::create([
                'worker_id' => $worker->id,
                'withdrawal_id' => $withdrawal->id,
                'type' => WalletTransaction::TYPE_DEBIT,
                'amount' => (int) $withdrawal->amount,
                'balance_after' => $balance,
                'description' => 'Penarikan saldo: '.str_replace('_', ' ', strtoupper($withdrawal->method)),
            ]);
        });
    }
}
