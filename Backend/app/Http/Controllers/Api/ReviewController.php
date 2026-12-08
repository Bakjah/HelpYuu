<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Review;
use App\Models\ServiceJob;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReviewController extends Controller
{
    /**
     * The customer reviews a worker once the job is completed.
     */
    public function store(Request $request, ServiceJob $job): JsonResponse
    {
        if ($job->customer_id !== $request->user()->id) {
            return response()->json([
                'status' => 'error',
                'message' => 'Anda tidak memiliki tugas ini.',
            ], 403);
        }

        if ($job->status !== ServiceJob::STATUS_COMPLETED) {
            return response()->json([
                'status' => 'error',
                'message' => 'Ulasan hanya bisa diberikan setelah tugas selesai.',
            ], 422);
        }

        $acceptedOffer = $job->offers()->where('status', 'accepted')->first();

        if (! $acceptedOffer) {
            return response()->json([
                'status' => 'error',
                'message' => 'Belum ada worker yang menerima tugas ini.',
            ], 422);
        }

        $validated = $request->validate([
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['nullable', 'string', 'max:1000'],
        ]);

        $existing = Review::where('service_job_id', $job->id)
            ->where('reviewer_id', $request->user()->id)
            ->first();

        if ($existing) {
            return response()->json([
                'status' => 'error',
                'message' => 'Anda sudah memberikan ulasan untuk tugas ini.',
            ], 422);
        }

        $review = DB::transaction(function () use ($job, $request, $validated, $acceptedOffer): Review {
            $review = Review::create([
                'service_job_id' => $job->id,
                'reviewer_id' => $request->user()->id,
                'worker_id' => $acceptedOffer->worker_id,
                'rating' => $validated['rating'],
                'comment' => $validated['comment'] ?? null,
            ]);

            $acceptedOffer->worker->refreshReputation();

            return $review;
        });

        return response()->json([
            'status' => 'success',
            'message' => 'Ulasan berhasil disimpan.',
            'data' => $review->load('worker:id,name,rating_avg,rating_count'),
        ], 201);
    }

    /**
     * The reviews the signed-in customer has written.
     */
    public function myReviews(Request $request): JsonResponse
    {
        $reviews = Review::with([
            'worker:id,name,rating_avg,rating_count',
            'job:id,title,status,category_id',
            'job.category:id,name',
        ])
            ->where('reviewer_id', $request->user()->id)
            ->latest()
            ->get();

        return response()->json([
            'status' => 'success',
            'data' => $reviews,
        ]);
    }
}
