<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Students may sign in before their KTM is checked, but they may not act on the
 * marketplace until an admin approves them.
 */
class EnsureVerified
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'status' => 'error',
                'message' => 'Unauthorized: Token tidak ditemukan. Silakan login terlebih dahulu.',
            ], 401);
        }

        if ($user->role === 'admin') {
            return $next($request);
        }

        if ($user->verification_status !== 'approved') {
            return response()->json([
                'status' => 'error',
                'message' => 'Akun Anda belum terverifikasi. Tunggu persetujuan KTM oleh Admin.',
                'verification_status' => $user->verification_status,
            ], 403);
        }

        return $next($request);
    }
}
