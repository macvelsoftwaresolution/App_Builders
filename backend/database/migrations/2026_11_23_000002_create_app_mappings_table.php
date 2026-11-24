<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('app_mappings', function (Blueprint $table) {
            $table->id();
            $table->string('company_key')->nullable()->index();
            $table->string('num')->default('01');
            $table->string('name');
            $table->integer('users_count')->default(0);
            $table->string('status')->default('Published');
            $table->text('desc')->nullable();
            $table->text('app_link')->nullable();
            $table->text('admin_link')->nullable();
            $table->string('btn_label')->default('Open Application');
            $table->boolean('content_editable')->default(true);
            $table->string('purchase_status')->default('Active');
            $table->string('owner')->nullable();
            $table->string('scratch_code')->nullable();
            $table->json('scratch_codes')->nullable();
            $table->boolean('qr_enabled')->default(true);
            $table->string('qr_destination')->default('Application link');
            $table->string('language')->default('English');
            $table->text('custom_qr_image')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('app_mappings');
    }
};
