<?php

use App\Http\Controllers\Api\AdminKtmController;
use App\Http\Controllers\Api\AuthController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::post('/auth/register', [AuthController::class, 'register']);
    Route::post('/auth/login', [AuthController::class, 'login']);

    Route::get('/admin/ktm-verifications', [AdminKtmController::class, 'index']);
    Route::patch('/admin/ktm-verifications/{user}', [AdminKtmController::class, 'updateStatus']);
});
