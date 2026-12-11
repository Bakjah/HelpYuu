<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CampusLocation;
use App\Models\Category;
use Illuminate\Http\JsonResponse;

class CategoryController extends Controller
{
    /**
     * A cheap ping so the frontend can tell "the server is down" apart from
     * "this request was rejected".
     */
    public function health(): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => ['up' => true],
        ]);
    }

    public function index(): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => [
                'categories' => Category::orderBy('id')->get([
                    'id', 'name', 'slug', 'description', 'base_price', 'min_price', 'max_price',
                ]),
                'locations' => CampusLocation::orderBy('id')->get(['id', 'name', 'code', 'latitude', 'longitude']),
            ],
        ]);
    }
}
