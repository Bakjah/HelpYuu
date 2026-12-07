<?php

use App\Http\Controllers\Api\AdminKtmController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\JobController;
use App\Http\Controllers\Api\OfferController;
use App\Http\Controllers\Api\PaymentController;
use App\Http\Middleware\EnsureRole;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::post('/auth/register', [AuthController::class, 'register']);
    Route::post('/auth/login', [AuthController::class, 'login']);
    Route::get('/categories', [CategoryController::class, 'index']);
    Route::post('/payments/midtrans/notifications', [PaymentController::class, 'notification']);

    Route::middleware(EnsureRole::class)->group(function () {
        Route::get('/jobs', [JobController::class, 'index']);
        Route::get('/jobs/{job}', [JobController::class, 'show']);
    });

    Route::middleware(EnsureRole::class.':customer')->group(function () {
        Route::post('/jobs', [JobController::class, 'store']);
        Route::post('/offers/{offer}/accept', [OfferController::class, 'accept']);
        Route::get('/payments', [PaymentController::class, 'index']);
        Route::post('/payments/{payment}/checkout', [PaymentController::class, 'checkout']);
        Route::post('/payments/{payment}/sync', [PaymentController::class, 'sync']);
    });

    Route::middleware(EnsureRole::class.':worker')->group(function () {
        Route::post('/jobs/{job}/offers', [OfferController::class, 'store']);
        Route::get('/worker/active-jobs', [JobController::class, 'activeForWorker']);
        Route::patch('/worker/jobs/{job}/status', [JobController::class, 'updateWorkerStatus']);
    });

    Route::middleware(EnsureRole::class.':admin')->group(function () {
        Route::get('/admin/ktm-verifications', [AdminKtmController::class, 'index']);
        Route::get('/admin/ktm-verifications/{user}/photo', [AdminKtmController::class, 'photo']);
        Route::patch('/admin/ktm-verifications/{user}', [AdminKtmController::class, 'updateStatus']);
    });
});
