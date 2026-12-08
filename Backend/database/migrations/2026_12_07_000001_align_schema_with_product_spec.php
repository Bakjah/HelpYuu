<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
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
            $table->string('schedule')->nullable()->after('description');
            $table->string('route')->nullable()->after('schedule');
            $table->string('estimated_duration')->nullable()->after('route');
            $table->text('customer_note')->nullable()->after('estimated_duration');
            $table->string('address_detail')->nullable()->after('customer_note');
        });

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
            $table->string('phone', 32)->nullable()->after('email');
            $table->json('services')->nullable()->after('phone');
            $table->text('bio')->nullable()->after('services');
        });

        Schema::table('payments', function (Blueprint $table) {
            $table->enum('method', ['bank_transfer', 'ewallet', 'qris', 'cash'])->default('ewallet')->after('amount');
        });

        Schema::table('reviews', function (Blueprint $table) {
            $table->unique(['service_job_id', 'reviewer_id'], 'reviews_job_reviewer_unique');
        });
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
