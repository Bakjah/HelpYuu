<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $token = $request->bearerToken();
        if (! $token) {
            return response()->json([
                'status' => 'error',
                'message' => 'Unauthorized: Token tidak ditemukan. Silakan login terlebih dahulu.',
            ], 401);
        }

        $userId = Cache::get("auth_token_{$token}");
        $user = $userId ? User::find($userId) : null;

        if (! $user) {
            return response()->json([
                'status' => 'error',
                'message' => 'Unauthorized: Sesi tidak valid atau sudah berakhir.',
            ], 401);
        }

        if (! empty($roles) && ! in_array($user->role, $roles, true)) {
            return response()->json([
                'status' => 'error',
                'message' => "Forbidden: Akses ditolak untuk role {$user->role}.",
            ], 403);
        }

        $request->setUserResolver(fn () => $user);

        return $next($request);
    }
}
