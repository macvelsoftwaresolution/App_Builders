<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\PlatformProfile;
use App\Models\Company;

/**
 * Super Admin profile (platform_profiles table) and Company Admin profile (companies table).
 */
class ProfileController extends Controller
{
    private const DEFAULT_SUPERADMIN = [
        'full_name' => 'Platform Administrator',
        'email' => 'superadmin@nexora.app',
        'phone' => '+91 44 5550 0100',
        'role' => 'Super Admin · Full Access',
        'display_language' => 'English',
        'time_zone' => 'India Standard Time (UTC+05:30)',
    ];

    private function superadminProfile(): PlatformProfile
    {
        return PlatformProfile::first() ?? PlatformProfile::create(self::DEFAULT_SUPERADMIN);
    }

    public function getSuperadminProfile()
    {
        return response()->json(['success' => true, 'data' => $this->superadminProfile()]);
    }

    public function updateSuperadminProfile(Request $request)
    {
        $fields = array_filter($request->only([
            'full_name', 'email', 'phone', 'role', 'display_language', 'time_zone'
        ]), fn ($val) => $val !== null);

        $profile = $this->superadminProfile();
        $profile->update($fields);

        return response()->json(['success' => true, 'data' => $profile]);
    }

    private function company(Request $request): ?Company
    {
        $tenantKey = $request->header('X-Tenant-Key') ?: $request->query('tenant');
        return $tenantKey ? Company::where('key', $tenantKey)->orWhere('id', $tenantKey)->first() : null;
    }

    private function adminProfileData(Company $company): array
    {
        return [
            'displayName' => $company->admin,
            'email' => $company->email,
            'organization' => $company->name,
        ];
    }

    public function getAdminProfile(Request $request)
    {
        $company = $this->company($request);
        if (!$company) {
            return response()->json(['success' => false, 'error' => 'Company not found'], 404);
        }

        return response()->json(['success' => true, 'data' => $this->adminProfileData($company)]);
    }

    public function updateAdminProfile(Request $request)
    {
        $company = $this->company($request);
        if (!$company) {
            return response()->json(['success' => false, 'error' => 'Company not found'], 404);
        }

        if ($name = $request->input('displayName')) $company->admin = $name;
        if ($email = $request->input('email')) $company->email = $email;
        if ($org = $request->input('organization')) $company->name = $org;
        $company->save();

        return response()->json(['success' => true, 'data' => $this->adminProfileData($company)]);
    }
}
