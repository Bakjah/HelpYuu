<?php

namespace Database\Seeders;

use App\Models\CampusLocation;
use App\Models\Category;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class HelpYuuSeeder extends Seeder
{
    public function run(): void
    {
        $categories = [
            ['name' => 'Antar Jemput', 'slug' => 'antar-jemput', 'description' => 'People, food, and item pick-up'],
            ['name' => 'Pengiriman', 'slug' => 'pengiriman', 'description' => 'Packages and documents'],
            ['name' => 'Cleaning', 'slug' => 'cleaning', 'description' => 'Kost and room cleaning'],
            ['name' => 'Pekerjaan Lainnya', 'slug' => 'pekerjaan-lainnya', 'description' => 'Custom campus requests'],
        ];

        foreach ($categories as $cat) {
            Category::firstOrCreate(['slug' => $cat['slug']], $cat);
        }

        $locations = [
            ['name' => 'Gedung Kuliah Umum (GKU)', 'code' => 'GKU', 'latitude' => -6.9730070, 'longitude' => 107.6303390],
            ['name' => 'Telkom University Landmark Tower (TULT)', 'code' => 'TULT', 'latitude' => -6.9693480, 'longitude' => 107.6281410],
            ['name' => 'Asrama Putra & Putri', 'code' => 'ASRAMA', 'latitude' => -6.9746120, 'longitude' => 107.6327450],
            ['name' => 'Gedung Bangkit', 'code' => 'BANGKIT', 'latitude' => -6.9741520, 'longitude' => 107.6305120],
            ['name' => 'Open Library', 'code' => 'OPLIB', 'latitude' => -6.9718250, 'longitude' => 107.6321890],
        ];

        foreach ($locations as $loc) {
            CampusLocation::firstOrCreate(['code' => $loc['code']], $loc);
        }

        User::firstOrCreate(
            ['email' => 'admin@helpyuu.telkomuniversity.ac.id'],
            [
                'name' => 'Admin HelpYuu',
                'nim' => '1000000001',
                'password' => Hash::make('password123'),
                'role' => 'admin',
                'verification_status' => 'approved',
            ]
        );

        User::firstOrCreate(
            ['email' => 'bagja@student.telkomuniversity.ac.id'],
            [
                'name' => 'Bagja Fadillah',
                'nim' => '1301220001',
                'password' => Hash::make('password123'),
                'role' => 'customer',
                'verification_status' => 'approved',
            ]
        );

        User::firstOrCreate(
            ['email' => 'dimas@student.telkomuniversity.ac.id'],
            [
                'name' => 'Dimas Pratama',
                'nim' => '1301220002',
                'password' => Hash::make('password123'),
                'role' => 'worker',
                'verification_status' => 'approved',
                'rating_avg' => 4.80,
                'rating_count' => 36,
            ]
        );
    }
}
