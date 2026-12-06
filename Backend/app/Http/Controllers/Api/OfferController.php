<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Offer;
use App\Models\ServiceJob;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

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
            'worker_id' => ['required', 'exists:users,id'],
            'proposed_price' => ['required', 'integer', 'min:5000'],
            'message' => ['nullable', 'string', 'max:500'],
        ]);

        $offer = Offer::create([
            'service_job_id' => $job->id,
            'worker_id' => $validated['worker_id'],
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

    public function accept(Offer $offer): JsonResponse
    {
        $job = $offer->job;
        if ($job->status !== 'open') {
            return response()->json([
                'status' => 'error',
                'message' => 'Penawaran untuk tugas ini sudah dipilih.',
            ], 422);
        }

        $offer->update(['status' => 'accepted']);
        Offer::where('service_job_id', $job->id)
            ->where('id', '!=', $offer->id)
            ->update(['status' => 'rejected']);

        $job->update(['status' => 'assigned']);

        return response()->json([
            'status' => 'success',
            'message' => 'Penawaran diterima. Silakan lanjutkan ke pembayaran.',
            'data' => $offer->fresh(['job', 'worker:id,name']),
        ]);
    }
}
