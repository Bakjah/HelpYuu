<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Negotiation needs more than a status flag: every price proposal is a separate
 * message with an author, and the offer keeps the currently proposed amount.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('offers', function (Blueprint $table) {
            $table->unsignedInteger('counter_price')->nullable()->after('proposed_price');
            $table->timestamp('countered_at')->nullable()->after('counter_price');
        });

        Schema::create('offer_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('offer_id')->constrained('offers')->cascadeOnDelete();
            $table->foreignId('sender_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedInteger('price')->nullable();
            $table->text('body')->nullable();
            $table->enum('kind', ['offer', 'counter', 'message', 'accept', 'reject'])->default('message');
            $table->timestamps();
        });

        Schema::table('reviews', function (Blueprint $table) {
            $table->unsignedTinyInteger('rating')->change();
        });
    }

    public function down(): void
    {
        Schema::table('reviews', function (Blueprint $table) {
            $table->unsignedInteger('rating')->change();
        });

        Schema::dropIfExists('offer_messages');

        Schema::table('offers', function (Blueprint $table) {
            $table->dropColumn(['counter_price', 'countered_at']);
        });
    }
};
