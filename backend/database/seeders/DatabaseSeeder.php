<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\PlatformProfile;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        PlatformProfile::firstOrCreate(
            ['email' => 'superadmin@nexora.app'],
            [
                'full_name' => 'Platform Administrator',
                'phone' => '+91 44 5550 0100',
                'role' => 'Super Admin · Full Access',
                'display_language' => 'English',
                'time_zone' => 'India Standard Time (UTC+05:30)'
            ]
        );
    }
}
