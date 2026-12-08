<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Aligns the schema with the product spec:
 * - job statuses match the documented lifecycle (open, negotiating, accepted, in_progress, completed, cancelled)
 * - jobs carry the fields the screens need (schedule, route, duration, customer note, address)
 * - users carry the profile fields the profile screens show (phone, services, bio)
 * - a customer can only review a given job once
 * - payments record which method was chosen
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('service_jobs', function (Blueprint $table) {
            if (! Schema::hasColumn('service_jobs', 'schedule')) {
                $table->string('schedule')->nullable()->after('description');
            }
            if (! Schema::hasColumn('service_jobs', 'route')) {
                $table->string('route')->nullable()->after('schedule');
            }
            if (! Schema::hasColumn('service_jobs', 'estimated_duration')) {
                $table->string('estimated_duration')->nullable()->after('route');
            }
            if (! Schema::hasColumn('service_jobs', 'customer_note')) {
                $table->text('customer_note')->nullable()->after('estimated_duration');
            }
            if (! Schema::hasColumn('service_jobs', 'address_detail')) {
                $table->string('address_detail')->nullable()->after('customer_note');
            }
        });

        if (DB::table('service_jobs')->whereIn('status', ['assigned', 'paid'])->exists()) {
            Schema::table('service_jobs', function (Blueprint $table) {
                $table->enum('status', [
                    'open',
                    'assigned',
                    'paid',
                    'negotiating',
                    'accepted',
                    'in_progress',
                    'completed',
                    'cancelled',
                ])->default('open')->change();
            });

            DB::table('service_jobs')
                ->whereIn('status', ['assigned', 'paid'])
                ->update(['status' => 'accepted']);
        }

        Schema::table('service_jobs', function (Blueprint $table) {
            $table->enum('status', [
                'open',
                'negotiating',
                'accepted',
                'in_progress',
                'completed',
                'cancelled',
            ])->default('open')->change();
        });

        Schema::table('offers', function (Blueprint $table) {
            $table->enum('status', ['pending', 'countered', 'accepted', 'rejected'])->default('pending')->change();
        });

        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'phone')) {
                $table->string('phone', 32)->nullable()->after('email');
            }
            if (! Schema::hasColumn('users', 'services')) {
                $table->json('services')->nullable()->after('phone');
            }
            if (! Schema::hasColumn('users', 'bio')) {
                $table->text('bio')->nullable()->after('services');
            }
        });

        if (! Schema::hasColumn('payments', 'method')) {
            Schema::table('payments', function (Blueprint $table) {
                $table->enum('method', ['bank_transfer', 'ewallet', 'qris', 'cash'])->default('ewallet')->after('amount');
            });
        }

        if (! Schema::hasIndex('reviews', 'reviews_job_reviewer_unique')) {
            Schema::table('reviews', function (Blueprint $table) {
                $table->unique(['service_job_id', 'reviewer_id'], 'reviews_job_reviewer_unique');
            });
        }
    }

    public function down(): void
    {
        Schema::table('reviews', function (Blueprint $table) {
            $table->dropUnique('reviews_job_reviewer_unique');
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->dropColumn('method');
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['phone', 'services', 'bio']);
        });

        Schema::table('offers', function (Blueprint $table) {
            $table->enum('status', ['pending', 'accepted', 'rejected'])->default('pending')->change();
        });

        Schema::table('service_jobs', function (Blueprint $table) {
            $table->enum('status', ['open', 'assigned', 'paid', 'in_progress', 'completed', 'cancelled'])->default('open')->change();
            $table->dropColumn(['schedule', 'route', 'estimated_duration', 'customer_note', 'address_detail']);
        });
    }
};
