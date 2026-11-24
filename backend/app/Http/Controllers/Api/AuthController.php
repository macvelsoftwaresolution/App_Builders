<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Company;
use App\Models\PlatformProfile;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $email = $request->input('email', '');
        $password = $request->input('password', '');
        $role = $request->input('role', '');

        if ($role === 'superadmin' || $email === 'superadmin@nexora.app') {
            if ($password && $password !== 'admin123') {
                return response()->json([
                    'success' => false,
                    'error' => 'Invalid Super Admin credentials'
                ], 401);
            }

            $profileData = [
                'full_name' => 'Platform Administrator',
                'email' => 'superadmin@nexora.app',
                'phone' => '+91 44 5550 0100',
                'role' => 'Super Admin · Full Access',
                'display_language' => 'English',
                'time_zone' => 'India Standard Time (UTC+05:30)'
            ];

            try {
                $profile = PlatformProfile::first();
                if (!$profile) {
                    $profile = PlatformProfile::create($profileData);
                }
            } catch (\Throwable $e) {
                $profile = (object)$profileData;
            }

            return response()->json([
                'success' => true,
                'role' => 'superadmin',
                'token' => 'superadmin-token-' . bin2hex(random_bytes(16)),
                'user' => $profile
            ]);
        }

        // Tenant Admin Login
        try {
            $tenantKey = $request->header('X-Tenant-Key') ?: $request->query('tenant');
            $company = $tenantKey ? Company::where('key', $tenantKey)->orWhere('id', $tenantKey)->first() : Company::first();
        } catch (\Throwable $e) {
            $company = null;
        }

        return response()->json([
            'success' => true,
            'role' => 'admin',
            'tenant' => $company ? $company->key : 'acme',
            'token' => 'tenant-token-' . bin2hex(random_bytes(16)),
            'user' => [
                'displayName' => $company ? $company->admin : 'Organization Admin',
                'email' => $company ? $company->email : $email,
                'organization' => $company ? $company->name : 'Workspace'
            ]
        ]);
    }
}
