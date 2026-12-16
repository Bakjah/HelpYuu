<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
use App\Services\WalletService;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class PaymentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $payments = Payment::query()
            ->whereHas('job', fn ($query) => $query->where('customer_id', $request->user()->id))
            ->with(['job:id,title,status', 'offer.worker:id,name'])
            ->latest()
            ->get();

        return response()->json([
            'status' => 'success',
            'data' => $payments,
        ]);
    }

    /**
     * The payment methods the platform offers, with what each one needs from the customer.
     */
    public function methods(): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => [
                [
                    'value' => 'bank_transfer',
                    'label' => 'Bank Transfer',
                    'detail' => 'Virtual account dari bank pilihan Anda.',
                    'requires_gateway' => true,
                ],
                [
                    'value' => 'ewallet',
                    'label' => 'E-Wallet',
                    'detail' => 'GoPay, OVO, DANA, atau ShopeePay.',
                    'requires_gateway' => true,
                ],
                [
                    'value' => 'qris',
                    'label' => 'QRIS',
                    'detail' => 'Scan QRIS dari aplikasi pembayaran apa pun.',
                    'requires_gateway' => true,
                ],
                [
                    'value' => 'cash',
                    'label' => 'Cash',
                    'detail' => 'Bayar langsung ke worker, lalu konfirmasi di sini.',
                    'requires_gateway' => false,
                ],
            ],
        ]);
    }

    public function checkout(Request $request, Payment $payment): JsonResponse
    {
        if (! $this->belongsToCustomer($payment, $request)) {
            return response()->json(['status' => 'error', 'message' => 'Pembayaran tidak ditemukan.'], 404);
        }

        $payment->loadMissing(['job.customer', 'offer.worker']);

        if (in_array($payment->status, ['failed', 'expired'], true)) {
            $payment = Payment::create([
                'service_job_id' => $payment->service_job_id,
                'offer_id' => $payment->offer_id,
                'midtrans_order_id' => 'HY-'.Str::uuid(),
                'amount' => $payment->amount,
                'method' => $payment->method,
                'status' => 'pending',
            ])->load(['job.customer', 'offer.worker']);
        } elseif ($payment->status !== 'pending') {
            return response()->json([
                'status' => 'error',
                'message' => 'Pembayaran ini sudah diselesaikan.',
            ], 422);
        }

        // The customer picks how they want to pay when they open checkout.
        if ($request->filled('method')) {
            $method = $request->string('method')->toString();

            if (! in_array($method, ['bank_transfer', 'ewallet', 'qris', 'cash'], true)) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Metode pembayaran tidak dikenal.',
                ], 422);
            }

            if ($method !== $payment->method) {
                // A different gateway means a different Midtrans session.
                $payment->update([
                    'method' => $method,
                    'snap_token' => null,
                ]);
            }
        }

        // Cash is settled in person; there is no gateway session to open.
        if ($payment->method === 'cash') {
            return response()->json([
                'status' => 'success',
                'message' => 'Bayar secara tunai ke worker, lalu konfirmasi pembayaran Anda.',
                'data' => [
                    'payment' => $payment->fresh(['job:id,title,status', 'offer.worker:id,name']),
                    'snap_token' => null,
                    'client_key' => null,
                    'is_production' => (bool) config('services.midtrans.is_production'),
                    'requires_gateway' => false,
                ],
            ]);
        }

        $serverKey = config('services.midtrans.server_key');
        $clientKey = config('services.midtrans.client_key');
        if (! $serverKey || ! $clientKey) {
            return response()->json([
                'status' => 'error',
                'message' => 'Midtrans belum dikonfigurasi. Isi MIDTRANS_SERVER_KEY dan MIDTRANS_CLIENT_KEY di Backend/.env.',
            ], 503);
        }

        if (! $payment->snap_token) {
            $baseUrl = $this->midtransBaseUrl();
            try {
                $response = Http::acceptJson()
                    ->withBasicAuth($serverKey, '')
                    ->timeout(15)
                    ->post("{$baseUrl}/snap/v1/transactions", [
                        'transaction_details' => [
                            'order_id' => $payment->midtrans_order_id,
                            'gross_amount' => $payment->amount,
                        ],
                        'item_details' => [[
                            'id' => (string) $payment->service_job_id,
                            'price' => $payment->amount,
                            'quantity' => 1,
                            'name' => Str::limit($payment->job->title, 50, ''),
                        ]],
                        'customer_details' => [
                            'first_name' => $payment->job->customer->name,
                            'email' => $payment->job->customer->email,
                        ],
                    ]);
            } catch (ConnectionException $exception) {
                Log::error('Midtrans Snap session request could not connect.', [
                    'payment_id' => $payment->id,
                    'message' => $exception->getMessage(),
                ]);

                return response()->json([
                    'status' => 'error',
                    'message' => 'Tidak dapat terhubung ke Midtrans. Coba lagi beberapa saat.',
                ], 502);
            }

            if ($response->failed() || ! $response->json('token')) {
                Log::error('Midtrans Snap session creation failed.', [
                    'payment_id' => $payment->id,
                    'response' => $response->json(),
                ]);

                return response()->json([
                    'status' => 'error',
                    'message' => 'Midtrans gagal membuat sesi pembayaran. Coba lagi beberapa saat.',
                ], 502);
            }

            $payment->update(['snap_token' => $response->json('token')]);
        }

        return response()->json([
            'status' => 'success',
            'data' => [
                'payment' => $payment->fresh(['job:id,title,status', 'offer.worker:id,name']),
                'snap_token' => $payment->snap_token,
                'client_key' => $clientKey,
                'is_production' => (bool) config('services.midtrans.is_production'),
                'requires_gateway' => true,
            ],
        ]);
    }

    public function sync(Request $request, Payment $payment): JsonResponse
    {
        if (! $this->belongsToCustomer($payment, $request)) {
            return response()->json(['status' => 'error', 'message' => 'Pembayaran tidak ditemukan.'], 404);
        }

        if ($payment->method === 'cash') {
            return response()->json([
                'status' => 'error',
                'message' => 'Pembayaran tunai dikonfirmasi secara manual.',
            ], 422);
        }

        $serverKey = config('services.midtrans.server_key');
        if (! $serverKey) {
            return response()->json([
                'status' => 'error',
                'message' => 'Midtrans belum dikonfigurasi. Isi MIDTRANS_SERVER_KEY di Backend/.env.',
            ], 503);
        }

        try {
            $response = Http::acceptJson()
                ->withBasicAuth($serverKey, '')
                ->timeout(15)
                ->get($this->midtransBaseUrl().'/v2/'.rawurlencode($payment->midtrans_order_id).'/status');
        } catch (ConnectionException $exception) {
            Log::error('Midtrans status request could not connect.', [
                'payment_id' => $payment->id,
                'message' => $exception->getMessage(),
            ]);

            return response()->json([
                'status' => 'error',
                'message' => 'Tidak dapat terhubung ke Midtrans untuk memeriksa status.',
            ], 502);
        }

        if ($response->failed()) {
            Log::error('Midtrans transaction status check failed.', [
                'payment_id' => $payment->id,
                'response' => $response->json(),
            ]);

            return response()->json([
                'status' => 'error',
                'message' => 'Gagal memeriksa status pembayaran ke Midtrans.',
            ], 502);
        }

        $updatedPayment = $this->applyProviderStatus($payment, $response->json());

        return response()->json([
            'status' => 'success',
            'data' => $updatedPayment->load(['job:id,title,status', 'offer.worker:id,name']),
        ]);
    }

    public function notification(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'order_id' => ['required', 'string'],
            'status_code' => ['required', 'string'],
            'gross_amount' => ['required', 'numeric'],
            'signature_key' => ['required', 'string'],
            'transaction_status' => ['required', 'string'],
            'fraud_status' => ['nullable', 'string'],
        ]);

        $serverKey = config('services.midtrans.server_key');
        if (! $serverKey) {
            return response()->json(['status' => 'error', 'message' => 'Midtrans belum dikonfigurasi.'], 503);
        }

        $signature = hash(
            'sha512',
            $validated['order_id'].$validated['status_code'].$validated['gross_amount'].$serverKey,
        );
        if (! hash_equals($signature, $validated['signature_key'])) {
            return response()->json(['status' => 'error', 'message' => 'Signature Midtrans tidak valid.'], 403);
        }

        $payment = Payment::where('midtrans_order_id', $validated['order_id'])->firstOrFail();
        $this->applyProviderStatus($payment, $validated);

        return response()->json(['status' => 'success']);
    }

    /**
     * Cash payments are settled by the customer in the app, not by a gateway.
     */
    public function confirmCash(Request $request, Payment $payment): JsonResponse
    {
        if (! $this->belongsToWorker($payment, $request)) {
            return response()->json(['status' => 'error', 'message' => 'Pembayaran tidak ditemukan.'], 404);
        }

        if ($payment->method !== 'cash') {
            return response()->json([
                'status' => 'error',
                'message' => 'Pembayaran ini bukan pembayaran tunai.',
            ], 422);
        }

        if ($payment->status === 'paid') {
            return response()->json([
                'status' => 'error',
                'message' => 'Pembayaran ini sudah dikonfirmasi.',
            ], 422);
        }

        $payment->update(['status' => 'paid', 'paid_at' => now()]);

        // Cash paid for a job that is already finished earns the helper their balance.
        WalletService::creditForCompletedJob($payment->job);

        return response()->json([
            'status' => 'success',
            'message' => 'Pembayaran tunai berhasil dikonfirmasi.',
            'data' => $payment->fresh(['job:id,title,status', 'offer.worker:id,name']),
        ]);
    }

    private function belongsToCustomer(Payment $payment, Request $request): bool
    {
        return $payment->job()->where('customer_id', $request->user()->id)->exists();
    }

    private function belongsToWorker(Payment $payment, Request $request): bool
    {
        return $payment->offer()->where('worker_id', $request->user()->id)->exists();
    }

    private function midtransBaseUrl(): string
    {
        return config('services.midtrans.is_production')
            ? 'https://app.midtrans.com'
            : 'https://app.sandbox.midtrans.com';
    }

    private function applyProviderStatus(Payment $payment, array $payload): Payment
    {
        if (! isset($payload['transaction_status'], $payload['gross_amount'])
            || abs((float) $payload['gross_amount'] - (float) $payment->amount) > 0.001) {
            abort(422, 'Data transaksi dari Midtrans tidak cocok dengan pembayaran.');
        }

        $status = match ($payload['transaction_status']) {
            'settlement' => 'paid',
            'capture' => ($payload['fraud_status'] ?? null) === 'accept' ? 'paid' : 'pending',
            'expire' => 'expired',
            'cancel', 'deny' => 'failed',
            default => 'pending',
        };

        $updatedPayment = DB::transaction(function () use ($payment, $status): Payment {
            $lockedPayment = Payment::query()->lockForUpdate()->findOrFail($payment->id);
            if ($lockedPayment->status !== 'paid') {
                $lockedPayment->update([
                    'status' => $status,
                    'paid_at' => $status === 'paid' ? now() : null,
                ]);
            }

            return $lockedPayment->fresh();
        });

        // A gateway payment for an already finished job earns the helper their balance.
        if ($updatedPayment->status === 'paid') {
            WalletService::creditForCompletedJob($updatedPayment->job);
        }

        return $updatedPayment;
    }
}
