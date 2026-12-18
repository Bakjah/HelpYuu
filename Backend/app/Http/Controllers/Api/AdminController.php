<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Payment;
use App\Models\PlatformSetting;
use App\Models\ServiceJob;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminController extends Controller
{
    /**
     * Every student on the platform, with the filters the users screen offers.
     */
    public function users(Request $request): JsonResponse
    {
        $query = User::where('role', '!=', 'admin')->latest();

        if ($request->filled('role')) {
            $query->where('role', $request->string('role'));
        }
        if ($request->filled('verification_status')) {
            $query->where('verification_status', $request->string('verification_status'));
        }
        if ($request->filled('search')) {
            $search = '%'.str_replace('%', '\%', $request->string('search')).'%';
            $query->where(function ($inner) use ($search) {
                $inner->where('name', 'like', $search)
                    ->orWhere('email', 'like', $search)
                    ->orWhere('nim', 'like', $search);
            });
        }

        return response()->json([
            'status' => 'success',
            'data' => $query->get(['id', 'name', 'email', 'nim', 'role', 'verification_status', 'rating_avg', 'rating_count', 'created_at']),
        ]);
    }

    /**
     * Suspends or reinstates a student account.
     */
    public function updateUserStatus(Request $request, User $user): JsonResponse
    {
        if ($user->role === 'admin') {
            return response()->json([
                'status' => 'error',
                'message' => 'Akun Admin tidak dapat diubah.',
            ], 422);
        }

        $validated = $request->validate([
            'verification_status' => ['required', Rule::in(['approved', 'rejected', 'pending'])],
        ]);

        $user->update(['verification_status' => $validated['verification_status']]);

        return response()->json([
            'status' => 'success',
            'message' => 'Status akun berhasil diperbarui.',
            'data' => [
                'id' => $user->id,
                'verification_status' => $user->verification_status,
            ],
        ]);
    }

    /**
     * Every job on the platform, for the job management screen.
     */
    public function jobs(Request $request): JsonResponse
    {
        $query = ServiceJob::with([
            'category:id,name',
            'location:id,name,code,latitude,longitude',
            'customer:id,name,nim',
        ])->withCount('offers')->latest();

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }
        if ($request->filled('search')) {
            $search = '%'.str_replace('%', '\%', $request->string('search')).'%';
            $query->where('title', 'like', $search);
        }

        return response()->json([
            'status' => 'success',
            'data' => $query->get(),
        ]);
    }

    /**
     * An admin can move a job to any lifecycle stage or cancel it.
     */
    public function updateJobStatus(Request $request, ServiceJob $job): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in([
                ServiceJob::STATUS_OPEN,
                ServiceJob::STATUS_NEGOTIATING,
                ServiceJob::STATUS_ACCEPTED,
                ServiceJob::STATUS_IN_PROGRESS,
                ServiceJob::STATUS_COMPLETED,
                ServiceJob::STATUS_CANCELLED,
            ])],
        ]);

        $job->update(['status' => $validated['status']]);

        return response()->json([
            'status' => 'success',
            'message' => 'Status tugas berhasil diperbarui.',
            'data' => $job->fresh(),
        ]);
    }

    /**
     * Every transaction on the platform.
     */
    public function payments(Request $request): JsonResponse
    {
        $query = Payment::with([
            'job:id,title,status',
            'offer.worker:id,name',
        ])->withExists('walletTransaction')->latest();

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }

        return response()->json([
            'status' => 'success',
            'data' => $query->get(),
        ]);
    }

    /**
     * The service categories and the platform pricing attached to them.
     */
    public function categories(): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => Category::withCount('jobs')->get(),
        ]);
    }

    public function updateCategory(Request $request, Category $category): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:80'],
            'description' => ['sometimes', 'nullable', 'string', 'max:200'],
            'base_price' => ['sometimes', 'integer', 'min:5000'],
            'min_price' => ['sometimes', 'integer', 'min:5000'],
            'max_price' => ['sometimes', 'integer', 'min:5000'],
        ]);

        if (isset($validated['min_price'], $validated['max_price'])
            && $validated['max_price'] < $validated['min_price']) {
            return response()->json([
                'status' => 'error',
                'message' => 'Harga maksimum tidak boleh lebih kecil dari harga minimum.',
            ], 422);
        }

        $category->fill($validated)->save();

        return response()->json([
            'status' => 'success',
            'message' => 'Kategori berhasil diperbarui.',
            'data' => $category->fresh(),
        ]);
    }

    /**
     * Platform-wide settings, with sensible defaults for anything not yet stored.
     */
    public function settings(): JsonResponse
    {
        $stored = PlatformSetting::all()->keyBy('key');

        $settings = collect(PlatformSetting::defaults())->map(function (array $default) use ($stored) {
            $setting = $stored->get($default['key']);

            return [
                'key' => $default['key'],
                'label' => $default['label'],
                'group' => $default['group'],
                'value' => $setting?->value ?? $default['value'],
            ];
        })->values();

        return response()->json([
            'status' => 'success',
            'data' => $settings,
        ]);
    }

    public function updateSetting(Request $request, string $key): JsonResponse
    {
        $defaults = collect(PlatformSetting::defaults())->keyBy('key');

        if (! $defaults->has($key)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Pengaturan tidak dikenal.',
            ], 404);
        }

        $validated = $request->validate([
            'value' => ['required', 'string', 'max:120'],
        ]);

        $setting = PlatformSetting::updateOrCreate(
            ['key' => $key],
            [
                'value' => $validated['value'],
                'label' => $defaults[$key]['label'],
                'group' => $defaults[$key]['group'],
            ],
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Pengaturan berhasil disimpan.',
            'data' => $setting,
        ]);
    }
}
