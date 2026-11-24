<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Users who sign in to an app (Eluthukkal app, Alphabets app, ...) with their book's scratch code.
        Schema::table('tenant_users', function (Blueprint $table) {
            $table->string('source')->default('Admin')->after('status');   // Admin = added in the portal, App = signed in to an app
            $table->timestamp('last_login_at')->nullable()->after('source');
            $table->string('last_app')->nullable()->after('last_login_at');
            $table->unsignedInteger('login_count')->default(0)->after('last_app');
        });

        // A scratch code belongs to the first person who uses it.
        Schema::create('code_redemptions', function (Blueprint $table) {
            $table->id();
            $table->string('code')->unique();
            $table->unsignedBigInteger('mapping_id')->index();
            $table->string('company_key')->index();
            $table->string('tenant_user_id')->index();
            $table->timestamps();
        });

        // Every app sign-in, for history.
        Schema::create('app_logins', function (Blueprint $table) {
            $table->id();
            $table->string('tenant_user_id')->index();
            $table->string('company_key')->index();
            $table->unsignedBigInteger('mapping_id')->index();
            $table->string('app_name');
            $table->string('ip', 45)->nullable();
            $table->string('user_agent', 255)->nullable();
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('app_logins');
        Schema::dropIfExists('code_redemptions');
        Schema::table('tenant_users', function (Blueprint $table) {
            $table->dropColumn(['source', 'last_login_at', 'last_app', 'login_count']);
        });
    }
};
