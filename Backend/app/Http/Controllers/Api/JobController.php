<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ServiceJob;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class JobController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = ServiceJob::with([
            'category:id,name,slug',
            'location:id,name,code',
            'customer:id,name,nim',
            'offers.worker:id,name,nim,rating_avg',
        ])
            ->withCount('offers')
            ->latest();

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }
        if ($request->filled('category_id')) {
            $query->where('category_id', $request->integer('category_id'));
        }
        if ($request->filled('customer_id')) {
            $query->where('customer_id', $request->integer('customer_id'));
        }

        return response()->json([
            'status' => 'success',
            'data' => $query->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'customer_id' => ['required', 'exists:users,id'],
            'category_id' => ['required', 'exists:categories,id'],
            'location_id' => ['required', 'exists:campus_locations,id'],
            'title' => ['required', 'string', 'max:150'],
            'description' => ['required', 'string', 'max:2000'],
            'difficulty' => ['required', Rule::in(['easy', 'medium', 'hard'])],
            'budget_min' => ['required', 'integer', 'min:5000'],
            'budget_max' => ['required', 'integer', 'gte:budget_min'],
        ]);

        $job = ServiceJob::create([
            ...$validated,
            'status' => 'open',
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Tugas berhasil diposting.',
            'data' => $job->load(['category:id,name', 'location:id,name,code']),
        ], 201);
    }

    public function show(ServiceJob $job): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => $job->load([
                'category:id,name,slug',
                'location:id,name,code,latitude,longitude',
                'customer:id,name,nim',
                'offers.worker:id,name,nim,rating_avg',
            ]),
        ]);
    }

    public function activeForWorker(Request $request): JsonResponse
    {
        $jobs = ServiceJob::query()
            ->whereIn('status', ['assigned', 'paid', 'in_progress'])
            ->whereHas('offers', fn ($query) => $query
                ->where('worker_id', $request->user()->id)
                ->where('status', 'accepted'))
            ->with([
                'category:id,name,slug',
                'location:id,name,code',
                'customer:id,name',
                'offers' => fn ($query) => $query
                    ->where('worker_id', $request->user()->id)
                    ->where('status', 'accepted')
                    ->with('worker:id,name,rating_avg'),
                'payment:id,service_job_id,status,amount',
            ])
            ->latest('updated_at')
            ->get();

        return response()->json([
            'status' => 'success',
            'data' => $jobs,
        ]);
    }

    public function updateWorkerStatus(Request $request, ServiceJob $job): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in(['in_progress', 'completed'])],
        ]);

        $result = DB::transaction(function () use ($request, $job, $validated): array {
            $lockedJob = ServiceJob::query()->lockForUpdate()->findOrFail($job->id);
            $isAssignedWorker = $lockedJob->offers()
                ->where('worker_id', $request->user()->id)
                ->where('status', 'accepted')
                ->exists();

            if (! $isAssignedWorker) {
                return ['error' => 'Tugas ini bukan tugas aktif Anda.', 'code' => 403];
            }

            $allowedTransition = ($lockedJob->status === 'paid' && $validated['status'] === 'in_progress')
                || ($lockedJob->status === 'in_progress' && $validated['status'] === 'completed');
            if (! $allowedTransition) {
                return ['error' => 'Status tugas belum dapat diubah ke tahap tersebut.', 'code' => 422];
            }

            $lockedJob->update(['status' => $validated['status']]);

            return ['job' => $lockedJob->fresh()];
        });

        if (isset($result['error'])) {
            return response()->json([
                'status' => 'error',
                'message' => $result['error'],
            ], $result['code']);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Status tugas berhasil diperbarui.',
            'data' => $result['job'],
        ]);
    }
}
