<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('reserve_codes', function (Blueprint $table) {
            // Who a code was handed to when it is marked as given by hand (not via a help request).
            $table->string('issued_to')->nullable()->after('help_ticket_id');
        });
    }

    public function down(): void
    {
        Schema::table('reserve_codes', function (Blueprint $table) {
            $table->dropColumn('issued_to');
        });
    }
};
