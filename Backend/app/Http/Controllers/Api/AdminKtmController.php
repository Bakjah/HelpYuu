<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class AdminKtmController extends Controller
{
    public function index(): JsonResponse
    {
        $pendingUsers = User::where('role', '!=', 'admin')
            ->orderByRaw("CASE WHEN verification_status = 'pending' THEN 0 ELSE 1 END")
            ->latest()
            ->get(['id', 'name', 'email', 'nim', 'role', 'ktm_path', 'verification_status', 'created_at']);

        return response()->json([
            'status' => 'success',
            'data' => $pendingUsers,
        ]);
    }

    public function updateStatus(Request $request, User $user): JsonResponse
    {
        $validated = $request->validate([
            'verification_status' => ['required', Rule::in(['approved', 'rejected', 'pending'])],
        ]);

        $user->update([
            'verification_status' => $validated['verification_status'],
        ]);

        return response()->json([
            'status' => 'success',
            'message' => 'Status verifikasi KTM berhasil diperbarui.',
            'data' => [
                'id' => $user->id,
                'verification_status' => $user->verification_status,
            ],
        ]);
    }

    public function photo(User $user): BinaryFileResponse
    {
        abort_if(! $user->ktm_path || ! Storage::disk('public')->exists($user->ktm_path), 404);

        return response()->file(Storage::disk('public')->path($user->ktm_path));
    }
}
