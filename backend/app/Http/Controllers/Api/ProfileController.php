<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\PlatformProfile;
use App\Models\Company;

class ProfileController extends Controller
{
    public function getSuperadminProfile()
    {
        try {
            $profile = PlatformProfile::first();
            if ($profile) {
                return response()->json(['success' => true, 'data' => $profile]);
            }
        } catch (\Throwable $e) {
            // Fallback
        }

        return response()->json([
            'success' => true,
            'data' => [
                'full_name' => 'Platform Administrator',
                'email' => 'superadmin@nexora.app',
                'phone' => '+91 44 5550 0100',
                'role' => 'Super Admin · Full Access',
                'display_language' => 'English',
                'time_zone' => 'India Standard Time (UTC+05:30)'
            ]
        ]);
    }

    public function updateSuperadminProfile(Request $request)
    {
        $profile = PlatformProfile::first();
        if (!$profile) {
            $profile = new PlatformProfile();
        }

        $profile->fill($request->only([
            'full_name', 'email', 'phone', 'role', 'display_language', 'time_zone'
        ]));
        $profile->save();

        return response()->json(['success' => true, 'data' => $profile]);
    }

    public function getAdminProfile(Request $request)
    {
        $tenantKey = $request->header('X-Tenant-Key') ?: $request->query('tenant');
        $company = $tenantKey ? Company::where('key', $tenantKey)->orWhere('id', $tenantKey)->first() : Company::first();

        return response()->json([
            'success' => true,
            'data' => [
                'displayName' => $company ? $company->admin : 'Admin',
                'email' => $company ? $company->email : 'admin@acme.com',
                'organization' => $company ? $company->name : 'Acme Technologies'
            ]
        ]);
    }

    public function updateAdminProfile(Request $request)
    {
        $tenantKey = $request->header('X-Tenant-Key') ?: $request->query('tenant');
        $company = $tenantKey ? Company::where('key', $tenantKey)->orWhere('id', $tenantKey)->first() : Company::first();

        if ($company) {
            if ($name = $request->input('displayName')) $company->admin = $name;
            if ($email = $request->input('email')) $company->email = $email;
            if ($org = $request->input('organization')) $company->name = $org;
            $company->save();
        }

        return response()->json(['success' => true, 'data' => [
            'displayName' => $company ? $company->admin : $request->input('displayName'),
            'email' => $company ? $company->email : $request->input('email'),
            'organization' => $company ? $company->name : $request->input('organization')
        ]]);
    }
}
