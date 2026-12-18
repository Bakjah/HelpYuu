<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\ServiceJob;
use App\Services\WalletService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class JobController extends Controller
{
    /**
     * The job board. Workers see open work, customers see their own jobs, admins see all.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        $query = ServiceJob::with([
            'category:id,name,slug',
            'location:id,name,code,latitude,longitude',
            'customer:id,name,nim',
        ])->withCount('offers')->latest();

        if ($user->role === 'customer') {
            $query->where('customer_id', $user->id);
        } elseif ($user->role === 'worker') {
            $query->whereIn('status', [
                ServiceJob::STATUS_OPEN,
                ServiceJob::STATUS_NEGOTIATING,
                ServiceJob::STATUS_ACCEPTED,
                ServiceJob::STATUS_IN_PROGRESS,
                ServiceJob::STATUS_COMPLETED,
            ]);
        }

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }
        if ($request->filled('category_id')) {
            $query->where('category_id', $request->integer('category_id'));
        }
        if ($request->filled('location_id')) {
            $query->where('location_id', $request->integer('location_id'));
        }
        if ($request->filled('difficulty')) {
            $query->where('difficulty', $request->string('difficulty'));
        }
        if ($request->filled('budget_max')) {
            $query->where('budget_min', '<=', $request->integer('budget_max'));
        }
        if ($request->filled('search')) {
            $search = '%'.str_replace('%', '\%', $request->string('search')).'%';
            $query->where(function ($inner) use ($search) {
                $inner->where('title', 'like', $search)->orWhere('description', 'like', $search);
            });
        }

        return response()->json([
            'status' => 'success',
            'data' => $query->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'category_id' => ['required', 'exists:categories,id'],
            'location_id' => ['required', 'exists:campus_locations,id'],
            'title' => ['required', 'string', 'max:150'],
            'description' => ['required', 'string', 'max:2000'],
            'schedule' => ['nullable', 'string', 'max:120'],
            'route' => ['nullable', 'string', 'max:120'],
            'estimated_duration' => ['nullable', 'string', 'max:60'],
            'customer_note' => ['nullable', 'string', 'max:1000'],
            'address_detail' => ['nullable', 'string', 'max:200'],
            'pickup_latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'pickup_longitude' => ['nullable', 'numeric', 'between:-180,180', 'required_with:pickup_latitude'],
            'destination_latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'destination_longitude' => ['nullable', 'numeric', 'between:-180,180', 'required_with:destination_latitude'],
            'destination_note' => ['nullable', 'string', 'max:200'],
            'difficulty' => ['required', Rule::in(['easy', 'medium', 'hard'])],
            'budget_min' => ['required', 'integer', 'min:5000'],
            'budget_max' => ['required', 'integer', 'gte:budget_min'],
        ]);

        $category = Category::findOrFail($validated['category_id']);

        if ($validated['budget_min'] < $category->min_price || $validated['budget_max'] > $category->max_price) {
            return response()->json([
                'status' => 'error',
                'message' => sprintf(
                    'Budget harus berada di antara Rp%s dan Rp%s untuk kategori %s.',
                    number_format($category->min_price, 0, ',', '.'),
                    number_format($category->max_price, 0, ',', '.'),
                    $category->name,
                ),
            ], 422);
        }

        $job = ServiceJob::create([
            ...$validated,
            'customer_id' => $request->user()->id,
            'status' => ServiceJob::STATUS_OPEN,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Tugas berhasil diposting.',
            'data' => $job->load(['category:id,name', 'location:id,name,code,latitude,longitude']),
        ], 201);
    }

    public function show(Request $request, ServiceJob $job): JsonResponse
    {
        $this->authorizeJobAccess($request, $job);

        return response()->json([
            'status' => 'success',
            'data' => $job->load([
                'category:id,name,slug',
                'location:id,name,code,latitude,longitude',
                'customer:id,name,nim',
                'offers.worker:id,name,nim,rating_avg,rating_count',
                'offers.messages.sender:id,name',
            ]),
        ]);
    }

    /**
     * The customer's own jobs, grouped into the five "My Jobs" tabs.
     */
    public function myJobs(Request $request): JsonResponse
    {
        $jobs = ServiceJob::with([
            'category:id,name,slug',
            'location:id,name,code,latitude,longitude',
            'offers.worker:id,name,nim,rating_avg,rating_count',
            'payment:id,service_job_id,status,amount,method',
        ])
            ->where('customer_id', $request->user()->id)
            ->latest()
            ->get();

        $tabs = [
            'finding_helper' => [],
            'choosing_helper' => [],
            'active' => [],
            'completed' => [],
            'cancelled' => [],
        ];

        foreach ($jobs as $job) {
            $tabs[$job->customerTab()][] = $job;
        }

        return response()->json([
            'status' => 'success',
            'data' => [
                'tabs' => $tabs,
                'counts' => array_map('count', $tabs),
            ],
        ]);
    }

    /**
     * The offers a customer received for one of their jobs, ready for comparison.
     */
    public function compareOffers(Request $request, ServiceJob $job): JsonResponse
    {
        if ($job->customer_id !== $request->user()->id && $request->user()->role !== 'admin') {
            return response()->json([
                'status' => 'error',
                'message' => 'Anda tidak memiliki tugas ini.',
            ], 403);
        }

        $offers = $job->offers()
            ->with([
                'worker:id,name,nim,rating_avg,rating_count,verification_status',
                'worker.receivedReviews:id,worker_id,rating,comment,created_at',
            ])
            ->orderByRaw("CASE WHEN status = 'accepted' THEN 0 WHEN status = 'pending' THEN 1 WHEN status = 'countered' THEN 2 ELSE 3 END")
            ->get();

        return response()->json([
            'status' => 'success',
            'data' => [
                'job' => $job->load(['category:id,name', 'location:id,name,code,latitude,longitude']),
                'offers' => $offers,
            ],
        ]);
    }

    public function cancel(Request $request, ServiceJob $job): JsonResponse
    {
        if ($job->customer_id !== $request->user()->id && $request->user()->role !== 'admin') {
            return response()->json([
                'status' => 'error',
                'message' => 'Anda tidak memiliki tugas ini.',
            ], 403);
        }

        if (! in_array($job->status, [ServiceJob::STATUS_OPEN, ServiceJob::STATUS_NEGOTIATING], true)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tugas yang sudah berjalan tidak dapat dibatalkan.',
            ], 422);
        }

        $job->update(['status' => ServiceJob::STATUS_CANCELLED]);
        $job->offers()->whereIn('status', ['pending', 'countered'])->update(['status' => 'rejected']);

        return response()->json([
            'status' => 'success',
            'message' => 'Tugas berhasil dibatalkan.',
            'data' => $job->fresh(),
        ]);
    }

    /**
     * The recommended budget range for a category and difficulty.
     */
    public function suggestedPrice(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'category_id' => ['required', 'exists:categories,id'],
            'difficulty' => ['required', Rule::in(['easy', 'medium', 'hard'])],
        ]);

        $category = Category::findOrFail($validated['category_id']);
        [$min, $max] = $category->suggestedRange($validated['difficulty']);

        return response()->json([
            'status' => 'success',
            'data' => [
                'min_price' => $min,
                'max_price' => $max,
                'limit_min' => $category->min_price,
                'limit_max' => $category->max_price,
            ],
        ]);
    }

    public function activeForWorker(Request $request): JsonResponse
    {
        $jobs = ServiceJob::query()
            ->whereIn('status', [ServiceJob::STATUS_ACCEPTED, ServiceJob::STATUS_IN_PROGRESS])
            ->whereHas('offers', fn ($query) => $query
                ->where('worker_id', $request->user()->id)
                ->where('status', 'accepted'))
            ->with([
                'category:id,name,slug',
                'location:id,name,code,latitude,longitude',
                'customer:id,name',
                'offers' => fn ($query) => $query
                    ->where('worker_id', $request->user()->id)
                    ->where('status', 'accepted')
                    ->with('worker:id,name,rating_avg'),
                'payment:id,service_job_id,status,amount,method',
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

            if (! $lockedJob->isAssignedTo($request->user()->id)) {
                return ['error' => 'Tugas ini bukan tugas aktif Anda.', 'code' => 403];
            }

            $allowedTransition = ($lockedJob->status === ServiceJob::STATUS_ACCEPTED && $validated['status'] === 'in_progress')
                || ($lockedJob->status === ServiceJob::STATUS_IN_PROGRESS && $validated['status'] === 'completed');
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

        // A finished job puts the helper's earnings in their wallet.
        if ($result['job']->status === ServiceJob::STATUS_COMPLETED) {
            WalletService::creditForCompletedJob($result['job']);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Status tugas berhasil diperbarui.',
            'data' => $result['job'],
        ]);
    }

    /**
     * A helper may fine-tune the meeting point: while the job is still up for
     * grabs any helper can propose a spot, and once it is taken only the
     * assigned helper keeps control of it.
     */
    public function updatePoints(Request $request, ServiceJob $job): JsonResponse
    {
        $validated = $request->validate([
            'pickup_latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'pickup_longitude' => ['nullable', 'numeric', 'between:-180,180', 'required_with:pickup_latitude'],
            'destination_latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'destination_longitude' => ['nullable', 'numeric', 'between:-180,180', 'required_with:destination_latitude'],
        ]);

        $result = DB::transaction(function () use ($request, $job, $validated): array {
            $lockedJob = ServiceJob::query()->lockForUpdate()->findOrFail($job->id);
            $isOpenForHelpers = $lockedJob->isOpenForOffers();

            if (! $isOpenForHelpers && ! $lockedJob->isAssignedTo($request->user()->id)) {
                return ['error' => 'Tugas ini bukan tugas aktif Anda.', 'code' => 403];
            }

            if (! $isOpenForHelpers && ! in_array($lockedJob->status, [ServiceJob::STATUS_ACCEPTED, ServiceJob::STATUS_IN_PROGRESS], true)) {
                return ['error' => 'Titik pertemuan hanya bisa diubah saat tugas berjalan.', 'code' => 422];
            }

            $changes = [];
            foreach (['pickup_latitude', 'pickup_longitude', 'destination_latitude', 'destination_longitude'] as $key) {
                if (array_key_exists($key, $validated)) {
                    $changes[$key] = $validated[$key];
                }
            }

            $changes['points_adjusted_at'] = now();
            $changes['points_adjusted_by'] = $request->user()->id;

            $lockedJob->update($changes);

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
            'message' => 'Titik pertemuan berhasil diperbarui.',
            'data' => $result['job'],
        ]);
    }

    /**
     * A customer may read their own job, a worker may read an open job or the
     * job they were assigned, an admin may read anything.
     */
    private function authorizeJobAccess(Request $request, ServiceJob $job): void
    {
        $user = $request->user();

        if ($user->role === 'admin') {
            return;
        }

        if ($user->role === 'customer' && $job->customer_id === $user->id) {
            return;
        }

        if ($user->role === 'worker' && ($job->isOpenForOffers() || $job->isAssignedTo($user->id))) {
            return;
        }

        abort(403, 'Anda tidak memiliki akses ke tugas ini.');
    }
}
