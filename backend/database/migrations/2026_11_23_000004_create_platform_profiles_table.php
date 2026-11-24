<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('platform_profiles', function (Blueprint $table) {
            $table->id();
            $table->string('full_name')->default('Platform Administrator');
            $table->string('email')->default('superadmin@nexora.app');
            $table->string('phone')->default('+91 44 5550 0100');
            $table->string('role')->default('Super Admin · Full Access');
            $table->string('display_language')->default('English');
            $table->string('time_zone')->default('India Standard Time (UTC+05:30)');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('platform_profiles');
    }
};
