<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\WalletTransaction;
use App\Models\Withdrawal;
use App\Services\WalletService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class WalletController extends Controller
{
    /**
     * The helper's balance, its ledger, and the withdrawal requests it has made.
     */
    public function index(Request $request): JsonResponse
    {
        $worker = $request->user();

        $transactions = WalletTransaction::query()
            ->where('worker_id', $worker->id)
            ->with('job:id,title')
            ->latest()
            ->limit(50)
            ->get();

        $withdrawals = Withdrawal::query()
            ->where('worker_id', $worker->id)
            ->latest()
            ->limit(50)
            ->get();

        return response()->json([
            'status' => 'success',
            'data' => [
                'balance' => (int) $worker->wallet_balance,
                'pending_withdrawal' => WalletService::pendingAmount($worker),
                'available_balance' => WalletService::availableBalance($worker),
                'transactions' => $transactions,
                'withdrawals' => $withdrawals,
                'options' => $this->options(),
            ],
        ]);
    }

    /**
     * A helper asks to be paid out. The money stays in the balance until an
     * admin approves the request.
     */
    public function withdraw(Request $request): JsonResponse
    {
        $worker = $request->user();

        $validated = $request->validate([
            'amount' => ['required', 'integer', 'min:10000'],
            'method' => ['required', Rule::in([Withdrawal::METHOD_EWALLET, Withdrawal::METHOD_BANK_TRANSFER])],
            'account_name' => ['required', 'string', 'max:120'],
            'account_number' => ['required', 'string', 'max:40'],
            'bank_name' => ['nullable', 'string', 'max:80'],
            'ewallet_provider' => ['nullable', 'string', 'max:40'],
        ]);

        if ($validated['method'] === Withdrawal::METHOD_BANK_TRANSFER && empty($validated['bank_name'])) {
            return response()->json([
                'status' => 'error',
                'message' => 'Nama bank wajib diisi untuk transfer bank.',
            ], 422);
        }

        if ($validated['method'] === Withdrawal::METHOD_EWALLET && empty($validated['ewallet_provider'])) {
            return response()->json([
                'status' => 'error',
                'message' => 'Pilih e-wallet yang Anda gunakan.',
            ], 422);
        }

        $available = WalletService::availableBalance($worker);

        if ($validated['amount'] > $available) {
            return response()->json([
                'status' => 'error',
                'message' => 'Saldo tidak mencukupi untuk penarikan ini.',
            ], 422);
        }

        $withdrawal = Withdrawal::create([
            'worker_id' => $worker->id,
            'amount' => $validated['amount'],
            'method' => $validated['method'],
            'account_name' => $validated['account_name'],
            'account_number' => $validated['account_number'],
            'bank_name' => $validated['bank_name'] ?? null,
            'ewallet_provider' => $validated['ewallet_provider'] ?? null,
            'status' => Withdrawal::STATUS_PENDING,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Permintaan penarikan dikirim. Menunggu persetujuan admin.',
            'data' => $withdrawal,
        ], 201);
    }

    /**
     * Every withdrawal request on the platform, for the admin to work through.
     */
    public function withdrawals(Request $request): JsonResponse
    {
        $query = Withdrawal::query()->with('worker:id,name,email,nim')->latest();

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        return response()->json([
            'status' => 'success',
            'data' => $query->get(),
        ]);
    }

    /**
     * Approving a request pays the money out of the balance; rejecting it
     * leaves the balance untouched.
     */
    public function reviewWithdrawal(Request $request, Withdrawal $withdrawal): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in([Withdrawal::STATUS_APPROVED, Withdrawal::STATUS_REJECTED])],
            'admin_note' => ['nullable', 'string', 'max:300'],
        ]);

        $result = DB::transaction(function () use ($request, $withdrawal, $validated): array {
            $locked = Withdrawal::query()->lockForUpdate()->findOrFail($withdrawal->id);

            // Re-check under the lock: two admins approving at once must not pay twice.
            if ($locked->status !== Withdrawal::STATUS_PENDING) {
                return ['error' => 'Permintaan ini sudah diproses.'];
            }

            if ($validated['status'] === Withdrawal::STATUS_APPROVED) {
                $worker = User::query()->lockForUpdate()->findOrFail($locked->worker_id);

                if ((int) $worker->wallet_balance < (int) $locked->amount) {
                    return ['error' => 'Saldo helper tidak mencukupi untuk penarikan ini.'];
                }
            }

            $locked->update([
                'status' => $validated['status'],
                'admin_note' => $validated['admin_note'] ?? null,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
            ]);

            if ($locked->status === Withdrawal::STATUS_APPROVED) {
                WalletService::payWithdrawal($locked);
            }

            return ['withdrawal' => $locked->fresh()];
        });

        if (isset($result['error'])) {
            return response()->json([
                'status' => 'error',
                'message' => $result['error'],
            ], 422);
        }

        $updated = $result['withdrawal'];

        return response()->json([
            'status' => 'success',
            'message' => $updated->status === Withdrawal::STATUS_APPROVED
                ? 'Penarikan disetujui dan dana sudah dikirim.'
                : 'Penarikan ditolak.',
            'data' => $updated,
        ]);
    }

    /**
     * Where the money can be sent to.
     */
    private function options(): array
    {
        return [
            'methods' => [
                [
                    'value' => Withdrawal::METHOD_EWALLET,
                    'label' => 'E-Wallet',
                    'detail' => 'GoPay, OVO, DANA, atau ShopeePay.',
                ],
                [
                    'value' => Withdrawal::METHOD_BANK_TRANSFER,
                    'label' => 'Bank Transfer',
                    'detail' => 'Transfer ke rekening bank Anda.',
                ],
            ],
            'ewallets' => ['GoPay', 'OVO', 'DANA', 'ShopeePay'],
            'banks' => ['BCA', 'BNI', 'BRI', 'Mandiri', 'Permata', 'BSI'],
        ];
    }
}
