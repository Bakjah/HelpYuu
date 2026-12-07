<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Payment;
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

    public function checkout(Request $request, Payment $payment): JsonResponse
    {
        if (! $this->belongsToCustomer($payment, $request)) {
            return response()->json(['status' => 'error', 'message' => 'Pembayaran tidak ditemukan.'], 404);
        }

        $payment->loadMissing(['job.customer', 'offer.worker']);
        $serverKey = config('services.midtrans.server_key');
        $clientKey = config('services.midtrans.client_key');
        if (! $serverKey || ! $clientKey) {
            return response()->json([
                'status' => 'error',
                'message' => 'Midtrans belum dikonfigurasi. Isi MIDTRANS_SERVER_KEY dan MIDTRANS_CLIENT_KEY di Backend/.env.',
            ], 503);
        }

        if (in_array($payment->status, ['failed', 'expired'], true)) {
            $payment = Payment::create([
                'service_job_id' => $payment->service_job_id,
                'offer_id' => $payment->offer_id,
                'midtrans_order_id' => 'HY-'.Str::uuid(),
                'amount' => $payment->amount,
                'status' => 'pending',
            ])->load(['job.customer', 'offer.worker']);
        } elseif ($payment->status !== 'pending') {
            return response()->json([
                'status' => 'error',
                'message' => 'Pembayaran ini sudah diselesaikan.',
            ], 422);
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
            ],
        ]);
    }

    public function sync(Request $request, Payment $payment): JsonResponse
    {
        if (! $this->belongsToCustomer($payment, $request)) {
            return response()->json(['status' => 'error', 'message' => 'Pembayaran tidak ditemukan.'], 404);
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

    private function belongsToCustomer(Payment $payment, Request $request): bool
    {
        return $payment->job()->where('customer_id', $request->user()->id)->exists();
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

        return DB::transaction(function () use ($payment, $status): Payment {
            $lockedPayment = Payment::query()->lockForUpdate()->findOrFail($payment->id);
            if ($lockedPayment->status !== 'paid') {
                $lockedPayment->update(['status' => $status]);
                if ($status === 'paid') {
                    $lockedPayment->job()->update(['status' => 'paid']);
                }
            }

            return $lockedPayment->fresh();
        });
    }
}
