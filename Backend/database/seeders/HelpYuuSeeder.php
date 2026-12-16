<?php

namespace Database\Seeders;

use App\Models\CampusLocation;
use App\Models\Category;
use App\Models\ChatMessage;
use App\Models\Conversation;
use App\Models\Offer;
use App\Models\OfferMessage;
use App\Models\Payment;
use App\Models\Review;
use App\Models\ServiceJob;
use App\Models\User;
use App\Services\WalletService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class HelpYuuSeeder extends Seeder
{
    public function run(): void
    {
        $categories = [
            ['name' => 'Antar Jemput', 'slug' => 'antar-jemput', 'description' => 'People, food, and item pick-up', 'base_price' => 20000, 'min_price' => 10000, 'max_price' => 50000],
            ['name' => 'Pengiriman', 'slug' => 'pengiriman', 'description' => 'Packages and documents', 'base_price' => 18000, 'min_price' => 10000, 'max_price' => 45000],
            ['name' => 'Cleaning', 'slug' => 'cleaning', 'description' => 'Kost and room cleaning', 'base_price' => 45000, 'min_price' => 25000, 'max_price' => 90000],
            ['name' => 'Pekerjaan Lainnya', 'slug' => 'pekerjaan-lainnya', 'description' => 'Custom campus requests', 'base_price' => 30000, 'min_price' => 15000, 'max_price' => 75000],
        ];

        foreach ($categories as $cat) {
            Category::updateOrCreate(['slug' => $cat['slug']], $cat);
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

        $admin = User::firstOrCreate(
            ['email' => 'admin@helpyuu.telkomuniversity.ac.id'],
            [
                'name' => 'Admin HelpYuu',
                'nim' => '1000000001',
                'password' => Hash::make('password123'),
                'role' => 'admin',
                'verification_status' => 'approved',
            ]
        );

        $customer = User::firstOrCreate(
            ['email' => 'bagja@student.telkomuniversity.ac.id'],
            [
                'name' => 'Bagja Fadillah',
                'nim' => '1301220001',
                'phone' => '081234567890',
                'password' => Hash::make('password123'),
                'role' => 'customer',
                'verification_status' => 'approved',
            ]
        );

        $worker = User::firstOrCreate(
            ['email' => 'dimas@student.telkomuniversity.ac.id'],
            [
                'name' => 'Dimas Pratama',
                'nim' => '1301220002',
                'phone' => '081298765432',
                'password' => Hash::make('password123'),
                'role' => 'worker',
                'verification_status' => 'approved',
                'services' => ['antar-jemput', 'cleaning'],
                'bio' => 'Friendly, always on time, and a fan of a clean room.',
            ]
        );

        $secondWorker = User::firstOrCreate(
            ['email' => 'nadia@student.telkomuniversity.ac.id'],
            [
                'name' => 'Nadia Putri',
                'nim' => '1301220003',
                'phone' => '08111222333',
                'password' => Hash::make('password123'),
                'role' => 'worker',
                'verification_status' => 'approved',
                'services' => ['pengiriman'],
                'bio' => 'Fast delivery around the campus area.',
            ]
        );

        $category = fn (string $slug) => Category::where('slug', $slug)->firstOrFail();
        $location = fn (string $code) => CampusLocation::where('code', $code)->firstOrFail();

        $jobs = [
            [
                'title' => 'Pick up lunch from GKU',
                'description' => 'Pick up two lunch boxes from the GKU canteen and deliver them to the dormitory before 13:00.',
                'category_id' => $category('antar-jemput')->id,
                'location_id' => $location('GKU')->id,
                'difficulty' => 'easy',
                'budget_min' => 25000,
                'budget_max' => 30000,
                'schedule' => 'Today, 12:30',
                'route' => 'GKU → Asrama',
                'estimated_duration' => '30 minutes',
                'status' => ServiceJob::STATUS_NEGOTIATING,
            ],
            [
                'title' => 'Clean a kost room',
                'description' => 'I need help cleaning a 3 × 4 meter kost room: sweeping, mopping, wiping surfaces, and tidying the desk.',
                'category_id' => $category('cleaning')->id,
                'location_id' => $location('ASRAMA')->id,
                'difficulty' => 'medium',
                'budget_min' => 40000,
                'budget_max' => 50000,
                'schedule' => 'Today, 15:00',
                'route' => null,
                'estimated_duration' => '2 hours',
                'customer_note' => 'Please bring basic cleaning tools if possible.',
                'status' => ServiceJob::STATUS_OPEN,
            ],
            [
                'title' => 'Deliver documents to TULT',
                'description' => 'Deliver a sealed document folder from GKU to the Telkom University Landmark Tower office before 14:00.',
                'category_id' => $category('pengiriman')->id,
                'location_id' => $location('TULT')->id,
                'difficulty' => 'easy',
                'budget_min' => 20000,
                'budget_max' => 25000,
                'schedule' => 'Today, 14:00',
                'route' => 'GKU → TULT',
                'estimated_duration' => '30 minutes',
                'status' => ServiceJob::STATUS_OPEN,
            ],
            [
                'title' => 'Help move a small desk',
                'description' => 'Help me move a small study desk from the second floor of GKU to the dormitory. One person is enough.',
                'category_id' => $category('pekerjaan-lainnya')->id,
                'location_id' => $location('GKU')->id,
                'difficulty' => 'hard',
                'budget_min' => 50000,
                'budget_max' => 60000,
                'schedule' => 'Tomorrow, 09:00',
                'route' => 'GKU → Asrama',
                'estimated_duration' => '2 hours',
                'status' => ServiceJob::STATUS_OPEN,
            ],
        ];

        foreach ($jobs as $attributes) {
            ServiceJob::updateOrCreate(
                ['customer_id' => $customer->id, 'title' => $attributes['title']],
                $attributes + ['customer_id' => $customer->id],
            );
        }

        $lunchJob = ServiceJob::where('title', 'Pick up lunch from GKU')->firstOrFail();

        $offer = Offer::firstOrCreate(
            ['service_job_id' => $lunchJob->id, 'worker_id' => $worker->id],
            [
                'proposed_price' => 28000,
                'message' => 'I can pick it up right after my 12:00 class.',
                'status' => Offer::STATUS_PENDING,
            ]
        );

        if ($offer->messages()->count() === 0) {
            OfferMessage::create([
                'offer_id' => $offer->id,
                'sender_id' => $worker->id,
                'price' => 28000,
                'body' => 'I can pick it up right after my 12:00 class.',
                'kind' => 'offer',
            ]);
        }

        $completedJob = ServiceJob::updateOrCreate(
            ['customer_id' => $customer->id, 'title' => 'Deliver a parcel to the dormitory'],
            [
                'description' => 'Deliver a small parcel from TULT to the dormitory reception.',
                'category_id' => $category('pengiriman')->id,
                'location_id' => $location('ASRAMA')->id,
                'difficulty' => 'easy',
                'budget_min' => 20000,
                'budget_max' => 25000,
                'schedule' => 'Yesterday, 11:00',
                'route' => 'TULT → Asrama',
                'estimated_duration' => '30 minutes',
                'status' => ServiceJob::STATUS_COMPLETED,
            ]
        );

        $completedOffer = Offer::firstOrCreate(
            ['service_job_id' => $completedJob->id, 'worker_id' => $secondWorker->id],
            [
                'proposed_price' => 22000,
                'message' => 'Same day delivery available.',
                'status' => Offer::STATUS_ACCEPTED,
            ]
        );

        Payment::firstOrCreate(
            ['offer_id' => $completedOffer->id],
            [
                'service_job_id' => $completedJob->id,
                'midtrans_order_id' => 'HY-SEED-COMPLETED-0001',
                'amount' => 22000,
                'method' => 'ewallet',
                'status' => 'paid',
                'paid_at' => now()->subDay(),
            ]
        );

        // The finished job puts the helper's earnings in their wallet.
        WalletService::creditForCompletedJob($completedJob);

        if (! Review::where('service_job_id', $completedJob->id)->exists()) {
            Review::create([
                'service_job_id' => $completedJob->id,
                'reviewer_id' => $customer->id,
                'worker_id' => $secondWorker->id,
                'rating' => 5,
                'comment' => 'Fast and reliable delivery, highly recommended.',
            ]);
        }

        $secondWorker->refreshReputation();
        $worker->refreshReputation();

        $this->seedChats($customer, $worker, $secondWorker, $lunchJob, $completedJob);
    }

    /**
     * Two chats: one still inside its 24-hour window, one that already closed.
     */
    private function seedChats(
        User $customer,
        User $worker,
        User $secondWorker,
        ServiceJob $lunchJob,
        ServiceJob $completedJob,
    ): void {
        $live = Conversation::firstOrCreate(
            [
                'service_job_id' => $lunchJob->id,
                'customer_id' => $customer->id,
                'worker_id' => $worker->id,
            ],
            [
                'last_message_at' => now()->subHours(2),
                'expires_at' => now()->addHours(22),
            ],
        );

        if ($live->messages()->count() === 0) {
            ChatMessage::create([
                'conversation_id' => $live->id,
                'sender_id' => $worker->id,
                'body' => 'I can pick it up right after my 12:00 class. Meet at the GKU canteen?',
                'created_at' => now()->subHours(3),
                'updated_at' => now()->subHours(3),
            ]);

            ChatMessage::create([
                'conversation_id' => $live->id,
                'sender_id' => $customer->id,
                'body' => 'Meet at the main gate instead, I will be there at 12:30.',
                'read_at' => now()->subHours(2),
                'created_at' => now()->subHours(2)->subMinutes(10),
                'updated_at' => now()->subHours(2)->subMinutes(10),
            ]);

            ChatMessage::create([
                'conversation_id' => $live->id,
                'sender_id' => $worker->id,
                'body' => 'Sure, I will wait at the gate. Should I bring a receipt for the lunch?',
                'created_at' => now()->subHours(2),
                'updated_at' => now()->subHours(2),
            ]);
        }

        $closed = Conversation::firstOrCreate(
            [
                'service_job_id' => $completedJob->id,
                'customer_id' => $customer->id,
                'worker_id' => $secondWorker->id,
            ],
            [
                'last_message_at' => now()->subHours(50),
                'expires_at' => now()->subHours(26),
                'locked_at' => now()->subHours(26),
            ],
        );

        if ($closed->messages()->count() === 0) {
            ChatMessage::create([
                'conversation_id' => $closed->id,
                'sender_id' => $customer->id,
                'body' => 'Is the parcel ready at TULT?',
                'read_at' => now()->subHours(50)->subMinutes(4),
                'created_at' => now()->subHours(50)->subMinutes(6),
                'updated_at' => now()->subHours(50)->subMinutes(6),
            ]);

            ChatMessage::create([
                'conversation_id' => $closed->id,
                'sender_id' => $secondWorker->id,
                'body' => 'Yes, it is at the front desk. I delivered it the same day.',
                'read_at' => now()->subHours(50),
                'created_at' => now()->subHours(50)->subMinutes(4),
                'updated_at' => now()->subHours(50)->subMinutes(4),
            ]);
        }
    }
}
