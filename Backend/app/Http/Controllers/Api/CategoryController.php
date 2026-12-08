<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CampusLocation;
use App\Models\Category;
use Illuminate\Http\JsonResponse;

class CategoryController extends Controller
{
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
