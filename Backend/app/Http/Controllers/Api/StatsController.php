<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Offer;
use App\Models\Payment;
use App\Models\Review;
use App\Models\ServiceJob;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StatsController extends Controller
{
    /**
     * The numbers behind the customer dashboard.
     */
    public function customer(Request $request): JsonResponse
    {
        $user = $request->user();

        $jobs = ServiceJob::where('customer_id', $user->id)->get();
        $jobIds = $jobs->pluck('id');

        $activeJobs = $jobs->whereIn('status', [
            ServiceJob::STATUS_ACCEPTED,
            ServiceJob::STATUS_IN_PROGRESS,
        ])->count();

        $offersReceived = Offer::whereIn('service_job_id', $jobIds)->count();

        $completedJobs = $jobs->where('status', ServiceJob::STATUS_COMPLETED)->count();

        $totalSpent = Payment::whereIn('service_job_id', $jobIds)->where('status', 'paid')->sum('amount');

        $averageRating = Review::where('reviewer_id', $user->id)->avg('rating');

        return response()->json([
            'status' => 'success',
            'data' => [
                'active_jobs' => $activeJobs,
                'offers_received' => $offersReceived,
                'completed_jobs' => $completedJobs,
                'total_spent' => $totalSpent,
                'average_rating' => round((float) $averageRating, 1),
                'unreviewed_jobs' => $jobs->where('status', ServiceJob::STATUS_COMPLETED)
                    ->reject(fn ($job) => Review::where('service_job_id', $job->id)
                        ->where('reviewer_id', $user->id)
                        ->exists())
                    ->count(),
            ],
        ]);
    }

    /**
     * The numbers behind the worker dashboard.
     */
    public function worker(Request $request): JsonResponse
    {
        $user = $request->user();

        $acceptedOffers = Offer::where('worker_id', $user->id)->where('status', 'accepted')->get();
        $jobIds = $acceptedOffers->pluck('service_job_id');

        $activeTasks = ServiceJob::whereIn('id', $jobIds)
            ->whereIn('status', [ServiceJob::STATUS_ACCEPTED, ServiceJob::STATUS_IN_PROGRESS])
            ->count();

        $completedJobs = ServiceJob::whereIn('id', $jobIds)
            ->where('status', ServiceJob::STATUS_COMPLETED)
            ->count();

        $cancelledJobs = Offer::where('worker_id', $user->id)->where('status', 'rejected')->count();

        $totalEarnings = Payment::whereIn('offer_id', $acceptedOffers->pluck('id'))
            ->where('status', 'paid')
            ->sum('amount');

        $availableJobs = ServiceJob::whereIn('status', [ServiceJob::STATUS_OPEN, ServiceJob::STATUS_NEGOTIATING])->count();

        return response()->json([
            'status' => 'success',
            'data' => [
                'available_jobs' => $availableJobs,
                'active_tasks' => $activeTasks,
                'completed_jobs' => $completedJobs,
                'cancelled_jobs' => $cancelledJobs,
                'total_earnings' => $totalEarnings,
                'rating' => $user->rating_avg,
                'rating_count' => $user->rating_count,
            ],
        ]);
    }

    /**
     * The platform overview for admins.
     */
    public function admin(Request $request): JsonResponse
    {
        $statusCounts = ServiceJob::selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $revenue = Payment::where('status', 'paid')->sum('amount');

        return response()->json([
            'status' => 'success',
            'data' => [
                'total_students' => User::where('role', '!=', 'admin')->count(),
                'pending_ktm' => User::where('verification_status', 'pending')->count(),
                'approved_ktm' => User::where('verification_status', 'approved')->count(),
                'rejected_ktm' => User::where('verification_status', 'rejected')->count(),
                'customers' => User::where('role', 'customer')->count(),
                'workers' => User::where('role', 'worker')->count(),
                'open_jobs' => ServiceJob::whereIn('status', [ServiceJob::STATUS_OPEN, ServiceJob::STATUS_NEGOTIATING])->count(),
                'completed_jobs' => ServiceJob::where('status', ServiceJob::STATUS_COMPLETED)->count(),
                'cancelled_jobs' => ServiceJob::where('status', ServiceJob::STATUS_CANCELLED)->count(),
                'total_offers' => Offer::count(),
                'accepted_offers' => Offer::where('status', 'accepted')->count(),
                'total_reviews' => Review::count(),
                'average_rating' => round((float) Review::avg('rating'), 2),
                'revenue' => $revenue,
                'pending_payments' => Payment::where('status', 'pending')->count(),
                'paid_payments' => Payment::where('status', 'paid')->count(),
                'categories' => Category::count(),
            ],
        ]);
    }

    /**
     * Activity over the last seven days, for the admin reports screen.
     */
    public function report(Request $request): JsonResponse
    {
        $since = now()->subDays(6)->startOfDay();

        $jobsPerDay = ServiceJob::where('created_at', '>=', $since)
            ->selectRaw('date(created_at) as day, count(*) as total')
            ->groupBy('day')
            ->pluck('total', 'day');

        $offersPerDay = Offer::where('created_at', '>=', $since)
            ->selectRaw('date(created_at) as day, count(*) as total')
            ->groupBy('day')
            ->pluck('total', 'day');

        $revenuePerDay = Payment::where('status', 'paid')
            ->where('paid_at', '>=', $since)
            ->selectRaw('date(paid_at) as day, sum(amount) as total')
            ->groupBy('day')
            ->pluck('total', 'day');

        $days = collect(range(0, 6))->map(function ($offset) use ($since, $jobsPerDay, $offersPerDay, $revenuePerDay) {
            $date = $since->copy()->addDays($offset);

            return [
                'date' => $date->toDateString(),
                'label' => $date->format('d M'),
                'jobs' => (int) ($jobsPerDay[$date->toDateString()] ?? 0),
                'offers' => (int) ($offersPerDay[$date->toDateString()] ?? 0),
                'revenue' => (int) ($revenuePerDay[$date->toDateString()] ?? 0),
            ];
        });

        $topWorkers = User::where('role', 'worker')
            ->orderByDesc('rating_avg')
            ->orderByDesc('rating_count')
            ->limit(5)
            ->get(['id', 'name', 'rating_avg', 'rating_count']);

        $categoryBreakdown = Category::withCount('jobs')->get(['id', 'name', 'jobs_count']);

        return response()->json([
            'status' => 'success',
            'data' => [
                'days' => $days,
                'top_workers' => $topWorkers,
                'category_breakdown' => $categoryBreakdown,
                'totals' => [
                    'jobs' => ServiceJob::count(),
                    'offers' => Offer::count(),
                    'revenue' => Payment::where('status', 'paid')->sum('amount'),
                    'reviews' => Review::count(),
                ],
            ],
        ]);
    }
}
