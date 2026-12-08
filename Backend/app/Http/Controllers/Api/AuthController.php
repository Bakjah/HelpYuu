<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:150', 'unique:users,email'],
            'nim' => ['required', 'string', 'max:32', 'unique:users,nim'],
            'phone' => ['nullable', 'string', 'max:32'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'role' => ['required', Rule::in(['customer', 'worker'])],
            'ktm_photo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        $ktmPath = $request->file('ktm_photo')->store('ktm', 'public');

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'nim' => $validated['nim'],
            'phone' => $validated['phone'] ?? null,
            'password' => Hash::make($validated['password']),
            'role' => $validated['role'],
            'ktm_path' => $ktmPath,
            'verification_status' => 'pending',
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Registrasi berhasil. Akun menunggu verifikasi KTM oleh Admin.',
            'data' => $this->profile($user),
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', $validated['email'])->first();

        if (! $user || ! Hash::check($validated['password'], $user->password)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Email atau password tidak sesuai.',
            ], 401);
        }

        $token = Str::random(48);
        Cache::put("auth_token_{$token}", $user->id, now()->addHours(12));

        return response()->json([
            'status' => 'success',
            'message' => 'Login berhasil.',
            'token' => $token,
            'data' => $this->profile($user),
        ]);
    }

    /**
     * Lets the frontend re-hydrate a session after a reload without logging in again.
     */
    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => $this->profile($request->user()),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $token = $request->bearerToken();

        if ($token) {
            Cache::forget("auth_token_{$token}");
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Berhasil keluar.',
        ]);
    }

    private function profile(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'nim' => $user->nim,
            'phone' => $user->phone,
            'role' => $user->role,
            'ktm_path' => $user->ktm_path,
            'verification_status' => $user->verification_status,
            'rating_avg' => $user->rating_avg,
            'rating_count' => $user->rating_count,
            'services' => $user->services ?? [],
            'bio' => $user->bio,
            'completed_jobs' => $user->role === 'worker'
                ? $user->offers()->where('status', 'accepted')->count()
                : 0,
        ];
    }
}
