<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Where to read an app's own users from (e.g. https://eluthukkal-api.example.com/api/v1).
        Schema::table('app_mappings', function (Blueprint $table) {
            $table->text('api_url')->nullable()->after('admin_link');
            $table->text('api_key')->nullable()->after('api_url');          // stored encrypted
            $table->timestamp('last_synced_at')->nullable()->after('api_key');
            $table->string('last_sync_error', 500)->nullable()->after('last_synced_at');
        });

        // Which app user (id in the app's own database) is which company user.
        Schema::create('app_user_links', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('mapping_id');
            $table->string('external_id', 128);
            $table->string('company_key')->index();
            $table->string('tenant_user_id')->index();
            $table->timestamps();
            $table->unique(['mapping_id', 'external_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('app_user_links');
        Schema::table('app_mappings', function (Blueprint $table) {
            $table->dropColumn(['api_url', 'api_key', 'last_synced_at', 'last_sync_error']);
        });
    }
};
