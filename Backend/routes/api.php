<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AdminKtmController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\ChatController;
use App\Http\Controllers\Api\CustomerServiceController;
use App\Http\Controllers\Api\JobController;
use App\Http\Controllers\Api\OfferController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\ReviewController;
use App\Http\Controllers\Api\StatsController;
use App\Http\Controllers\Api\WalletController;
use App\Http\Middleware\EnsureRole;
use App\Http\Middleware\EnsureVerified;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
    Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:5,1');
    Route::get('/categories', [CategoryController::class, 'index']);
    Route::get('/health', [CategoryController::class, 'health']);
    Route::post('/payments/midtrans/notifications', [PaymentController::class, 'notification']);

    Route::middleware(EnsureRole::class)->group(function () {
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::post('/auth/logout', [AuthController::class, 'logout']);
        Route::patch('/profile', [ProfileController::class, 'update']);
    });

    Route::middleware([EnsureRole::class, EnsureVerified::class])->group(function () {
        Route::get('/jobs', [JobController::class, 'index']);
        Route::get('/jobs/{job}', [JobController::class, 'show']);
        Route::get('/jobs/{job}/offers', [JobController::class, 'compareOffers']);
        Route::get('/pricing/suggestion', [JobController::class, 'suggestedPrice']);
        Route::get('/offers/{offer}', [OfferController::class, 'thread']);
        Route::get('/chat/conversations', [ChatController::class, 'index']);
        Route::get('/chat/contacts', [ChatController::class, 'contacts']);
        Route::post('/chat/conversations', [ChatController::class, 'store']);
        Route::get('/chat/conversations/{conversation}', [ChatController::class, 'show']);
        Route::post('/chat/conversations/{conversation}/messages', [ChatController::class, 'send']);
        Route::post('/chat/conversations/{conversation}/read', [ChatController::class, 'markRead']);
        Route::get('/ai/customer-service', [CustomerServiceController::class, 'index']);
        Route::post('/ai/customer-service', [CustomerServiceController::class, 'reply'])
            ->middleware('throttle:20,1');
    });

    Route::middleware([EnsureRole::class.':customer', EnsureVerified::class])->group(function () {
        Route::post('/jobs', [JobController::class, 'store']);
        Route::post('/jobs/{job}/cancel', [JobController::class, 'cancel']);
        Route::get('/customer/jobs', [JobController::class, 'myJobs']);
        Route::get('/customer/stats', [StatsController::class, 'customer']);
        Route::post('/offers/{offer}/accept', [OfferController::class, 'accept']);
        Route::post('/offers/{offer}/reject', [OfferController::class, 'reject']);
        Route::post('/offers/{offer}/counter', [OfferController::class, 'counter']);
        Route::post('/jobs/{job}/reviews', [ReviewController::class, 'store']);
        Route::get('/customer/reviews', [ReviewController::class, 'myReviews']);
        Route::get('/payments', [PaymentController::class, 'index']);
        Route::get('/payments/methods', [PaymentController::class, 'methods']);
        Route::post('/payments/{payment}/checkout', [PaymentController::class, 'checkout']);
        Route::post('/payments/{payment}/sync', [PaymentController::class, 'sync']);
        Route::post('/payments/{payment}/confirm-cash', [PaymentController::class, 'confirmCash']);
    });

    Route::middleware([EnsureRole::class.':worker', EnsureVerified::class])->group(function () {
        Route::post('/jobs/{job}/offers', [OfferController::class, 'store']);
        Route::get('/worker/offers', [OfferController::class, 'myOffers']);
        Route::post('/offers/{offer}/respond', [OfferController::class, 'respond']);
        Route::get('/worker/active-jobs', [JobController::class, 'activeForWorker']);
        Route::get('/worker/stats', [StatsController::class, 'worker']);
        Route::patch('/worker/jobs/{job}/status', [JobController::class, 'updateWorkerStatus']);
        Route::patch('/worker/jobs/{job}/points', [JobController::class, 'updatePoints']);
        Route::post('/worker/payments/{payment}/confirm-cash', [PaymentController::class, 'confirmCash']);
        Route::get('/worker/wallet', [WalletController::class, 'index']);
        Route::post('/worker/wallet/withdraw', [WalletController::class, 'withdraw']);
    });

    Route::middleware(EnsureRole::class.':admin')->group(function () {
        Route::get('/admin/ktm-verifications', [AdminKtmController::class, 'index']);
        Route::get('/admin/ktm-verifications/{user}/photo', [AdminKtmController::class, 'photo']);
        Route::patch('/admin/ktm-verifications/{user}', [AdminKtmController::class, 'updateStatus']);
        Route::get('/admin/users', [AdminController::class, 'users']);
        Route::patch('/admin/users/{user}', [AdminController::class, 'updateUserStatus']);
        Route::get('/admin/jobs', [AdminController::class, 'jobs']);
        Route::patch('/admin/jobs/{job}', [AdminController::class, 'updateJobStatus']);
        Route::get('/admin/payments', [AdminController::class, 'payments']);
        Route::get('/admin/withdrawals', [WalletController::class, 'withdrawals']);
        Route::patch('/admin/withdrawals/{withdrawal}', [WalletController::class, 'reviewWithdrawal']);
        Route::get('/admin/categories', [AdminController::class, 'categories']);
        Route::patch('/admin/categories/{category}', [AdminController::class, 'updateCategory']);
        Route::get('/admin/settings', [AdminController::class, 'settings']);
        Route::patch('/admin/settings/{key}', [AdminController::class, 'updateSetting']);
        Route::get('/admin/stats', [StatsController::class, 'admin']);
        Route::get('/admin/reports', [StatsController::class, 'report']);
    });
});
