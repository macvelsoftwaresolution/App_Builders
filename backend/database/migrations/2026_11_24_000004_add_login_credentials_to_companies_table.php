<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            // Company Admin login, set on the Tenant registration form. Password is stored hashed.
            $table->string('username')->nullable()->unique()->after('phone');
            $table->string('password')->nullable()->after('username');
        });
    }

    public function down(): void
    {
        Schema::table('companies', function (Blueprint $table) {
            $table->dropUnique(['username']);
            $table->dropColumn(['username', 'password']);
        });
    }
};
