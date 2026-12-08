<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Platform pricing lives on the category, so the "Create a Job" screen can suggest a
 * budget range and the admin settings screen can tune it.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('categories', function (Blueprint $table) {
            $table->unsignedInteger('base_price')->default(20000)->after('description');
            $table->unsignedInteger('min_price')->default(10000)->after('base_price');
            $table->unsignedInteger('max_price')->default(50000)->after('min_price');
        });

        Schema::create('platform_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->string('value');
            $table->string('label');
            $table->string('group', 40)->default('general');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_settings');

        Schema::table('categories', function (Blueprint $table) {
            $table->dropColumn(['base_price', 'min_price', 'max_price']);
        });
    }
};
