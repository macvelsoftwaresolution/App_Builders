<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use App\Models\Company;
use App\Models\PlatformProfile;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $email = trim((string) ($request->input('email') ?? $request->input('username') ?? ''));
        $password = trim((string) $request->input('password', ''));
        $role = $request->input('role', '');

        // 1. Super Admin Authentication
        if ($role === 'superadmin' || strcasecmp($email, 'superadmin@nexora.app') === 0) {
            if ($password !== 'admin123') {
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

        // 2. Company Admin Authentication.
        // Only the Company Username + Company Password set on the Tenant registration form are accepted.
        $username = trim((string) ($request->input('username') ?? $request->input('email') ?? ''));
        $plainPassword = (string) $request->input('password', '');

        if ($username === '' || $plainPassword === '') {
            return response()->json(['success' => false, 'error' => 'Enter your company username and password.'], 422);
        }

        $company = Company::findByUsername($username);

        // Same message for unknown username and wrong password, so usernames can't be guessed.
        if (!$company || empty($company->password) || !Hash::check($plainPassword, $company->password)) {
            return response()->json(['success' => false, 'error' => 'Incorrect company username or password.'], 401);
        }

        if (($company->approval ?? 'Approved') !== 'Approved') {
            return response()->json(['success' => false, 'error' => 'This company is not approved to access the platform yet.'], 403);
        }

        return response()->json([
            'success' => true,
            'role' => 'admin',
            'tenant' => $company->key,
            'tenantName' => $company->name,
            'token' => 'tenant-token-' . bin2hex(random_bytes(16)),
            'user' => [
                'id' => $company->id,
                'displayName' => $company->admin ?: $company->name,
                'username' => $company->username,
                'email' => $company->email ?: '',
                'organization' => $company->name,
                'key' => $company->key,
                'domain' => $company->domain ?? '',
                'phone' => $company->phone ?? '',
                'location' => $company->location ?? ''
            ]
        ]);
    }
}
