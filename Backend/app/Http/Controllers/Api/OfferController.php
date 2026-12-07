<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Offer;
use App\Models\Payment;
use App\Models\ServiceJob;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class OfferController extends Controller
{
    public function store(Request $request, ServiceJob $job): JsonResponse
    {
        if ($job->status !== 'open') {
            return response()->json([
                'status' => 'error',
                'message' => 'Tugas ini sudah tidak menerima penawaran.',
            ], 422);
        }

        $validated = $request->validate([
            'proposed_price' => ['required', 'integer', 'min:5000'],
            'message' => ['nullable', 'string', 'max:500'],
        ]);

        $offer = Offer::create([
            'service_job_id' => $job->id,
            'worker_id' => $request->user()->id,
            'proposed_price' => $validated['proposed_price'],
            'message' => $validated['message'] ?? null,
            'status' => 'pending',
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Penawaran berhasil dikirim.',
            'data' => $offer->load('worker:id,name,rating_avg'),
        ], 201);
    }

    public function accept(Request $request, Offer $offer): JsonResponse
    {
        $result = DB::transaction(function () use ($request, $offer): array {
            $job = ServiceJob::query()->lockForUpdate()->findOrFail($offer->service_job_id);
            if ($job->customer_id !== $request->user()->id) {
                return ['error' => 'Anda tidak memiliki tugas ini.', 'code' => 403];
            }

            $lockedOffer = Offer::query()->lockForUpdate()->findOrFail($offer->id);
            if ($lockedOffer->status !== 'accepted' && $job->status !== 'open') {
                return ['error' => 'Penawaran untuk tugas ini sudah dipilih.', 'code' => 422];
            }

            if ($lockedOffer->status !== 'accepted') {
                $lockedOffer->update(['status' => 'accepted']);
                Offer::where('service_job_id', $job->id)
                    ->where('id', '!=', $lockedOffer->id)
                    ->update(['status' => 'rejected']);

                $job->update(['status' => 'assigned']);
            }

            $payment = Payment::firstOrCreate(
                ['offer_id' => $lockedOffer->id],
                [
                    'service_job_id' => $job->id,
                    'midtrans_order_id' => 'HY-'.Str::uuid(),
                    'amount' => $lockedOffer->proposed_price,
                    'status' => 'pending',
                ],
            );

            return [
                'offer' => $lockedOffer->fresh(['worker:id,name']),
                'payment' => $payment,
            ];
        });

        if (isset($result['error'])) {
            return response()->json([
                'status' => 'error',
                'message' => $result['error'],
            ], $result['code']);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Penawaran diterima. Silakan lanjutkan ke pembayaran.',
            'data' => $result,
        ]);
    }
}
