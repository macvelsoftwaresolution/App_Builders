<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('app_mappings', 'custom_qr_image')) {
            Schema::table('app_mappings', function (Blueprint $table) {
                // Uploaded QR image as a data URL; until now this was only kept in mappings.json.
                $table->longText('custom_qr_image')->nullable()->after('language');
            });
        }
    }

    public function down(): void
    {
        Schema::table('app_mappings', function (Blueprint $table) {
            $table->dropColumn('custom_qr_image');
        });
    }
};
