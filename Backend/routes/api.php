<?php

use App\Http\Controllers\Api\AdminKtmController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CategoryController;
use App\Http\Controllers\Api\JobController;
use App\Http\Controllers\Api\OfferController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::post('/auth/register', [AuthController::class, 'register']);
    Route::post('/auth/login', [AuthController::class, 'login']);

    Route::get('/categories', [CategoryController::class, 'index']);
    Route::get('/jobs', [JobController::class, 'index']);
    Route::post('/jobs', [JobController::class, 'store']);
    Route::get('/jobs/{job}', [JobController::class, 'show']);

    Route::post('/jobs/{job}/offers', [OfferController::class, 'store']);
    Route::post('/offers/{offer}/accept', [OfferController::class, 'accept']);

    Route::get('/admin/ktm-verifications', [AdminKtmController::class, 'index']);
    Route::patch('/admin/ktm-verifications/{user}', [AdminKtmController::class, 'updateStatus']);
});
