<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Category;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ProfileController extends Controller
{
    public function update(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:32'],
            'bio' => ['sometimes', 'nullable', 'string', 'max:500'],
            'services' => ['sometimes', 'nullable', 'array', 'max:10'],
            'services.*' => ['string', 'max:60'],
        ]);

        if ($user->role === 'worker' && ! empty($validated['services'])) {
            $validCategoryIds = Category::whereIn('slug', $validated['services'])->pluck('slug')->all();
            $unknown = array_diff($validated['services'], $validCategoryIds);

            if ($unknown) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Layanan tidak dikenal: '.implode(', ', $unknown),
                ], 422);
            }
        }

        $user->fill($validated)->save();

        return response()->json([
            'status' => 'success',
            'message' => 'Profil berhasil diperbarui.',
            'data' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'nim' => $user->nim,
                'phone' => $user->phone,
                'role' => $user->role,
                'services' => $user->services ?? [],
                'bio' => $user->bio,
                'rating_avg' => $user->rating_avg,
                'rating_count' => $user->rating_count,
            ],
        ]);
    }
}
