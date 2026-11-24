<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Spare scratch codes kept aside per book, used to replace codes on damaged books.
        Schema::create('reserve_codes', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('mapping_id')->index();
            $table->string('company_key')->nullable()->index();
            $table->string('code')->unique();
            $table->string('status')->default('Available'); // Available | Issued
            $table->string('help_ticket_id')->nullable()->index();
            $table->timestamp('issued_at')->nullable();
            $table->timestamps();
        });

        // Help requests from customers (damaged book, unreadable code, etc.).
        Schema::create('help_tickets', function (Blueprint $table) {
            $table->string('id')->primary(); // TKT-0001
            $table->unsignedBigInteger('mapping_id')->index();
            $table->string('book_name');
            $table->string('company_key')->nullable()->index();
            $table->string('customer_name');
            $table->string('phone')->nullable();
            $table->string('email')->nullable();
            $table->string('issue_type');
            $table->string('damaged_code')->nullable();
            $table->text('description')->nullable();
            $table->string('status')->default('Open'); // Open | Resolved | Closed
            $table->string('replacement_code')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('help_tickets');
        Schema::dropIfExists('reserve_codes');
    }
};
