<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\PlatformProfile;
use App\Models\Company;

class ProfileController extends Controller
{
    private function getProfileJsonPath()
    {
        return storage_path('app/superadmin_profile.json');
    }

    private function getProfileFromFile()
    {
        $path = $this->getProfileJsonPath();
        if (file_exists($path)) {
            $json = @json_decode(file_get_contents($path), true);
            if (!empty($json)) {
                return $json;
            }
        }

        return [
            'full_name' => 'Platform Administrator',
            'email' => 'superadmin@nexora.app',
            'phone' => '+91 44 5550 0100',
            'role' => 'Super Admin · Full Access',
            'display_language' => 'English',
            'time_zone' => 'India Standard Time (UTC+05:30)'
        ];
    }

    private function saveProfileToFile(array $data)
    {
        $path = $this->getProfileJsonPath();
        @mkdir(dirname($path), 0777, true);
        file_put_contents($path, json_encode($data, JSON_PRETTY_PRINT));
    }

    public function getSuperadminProfile()
    {
        // 1. Check file first for latest persisted data
        $fileData = $this->getProfileFromFile();

        // 2. Also sync with database if available
        try {
            $profile = PlatformProfile::first();
            if ($profile) {
                // If file has newer updates, merge
                $data = array_merge($profile->toArray(), $fileData);
                return response()->json(['success' => true, 'data' => $data]);
            }
        } catch (\Throwable $e) {
            // Database offline/driver missing - use file
        }

        return response()->json([
            'success' => true,
            'data' => $fileData
        ]);
    }

    public function updateSuperadminProfile(Request $request)
    {
        $fields = $request->only([
            'full_name', 'email', 'phone', 'role', 'display_language', 'time_zone'
        ]);

        $current = $this->getProfileFromFile();
        $updated = array_merge($current, array_filter($fields, fn($val) => $val !== null));

        // Save to persistent file
        $this->saveProfileToFile($updated);

        // Save to database if available
        try {
            $profile = PlatformProfile::first();
            if (!$profile) {
                $profile = new PlatformProfile();
            }
            $profile->fill($updated);
            $profile->save();
        } catch (\Throwable $e) {
            // DB fallback handled by file persistence
        }

        return response()->json([
            'success' => true,
            'data' => $updated
        ]);
    }

    public function getAdminProfile(Request $request)
    {
        $tenantKey = $request->header('X-Tenant-Key') ?: $request->query('tenant');
        $company = null;
        try {
            $company = $tenantKey ? Company::where('key', $tenantKey)->orWhere('id', $tenantKey)->first() : Company::first();
        } catch (\Throwable $e) {}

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
        $company = null;
        try {
            $company = $tenantKey ? Company::where('key', $tenantKey)->orWhere('id', $tenantKey)->first() : Company::first();
            if ($company) {
                if ($name = $request->input('displayName')) $company->admin = $name;
                if ($email = $request->input('email')) $company->email = $email;
                if ($org = $request->input('organization')) $company->name = $org;
                $company->save();
            }
        } catch (\Throwable $e) {}

        return response()->json(['success' => true, 'data' => [
            'displayName' => $company ? $company->admin : $request->input('displayName'),
            'email' => $company ? $company->email : $request->input('email'),
            'organization' => $company ? $company->name : $request->input('organization')
        ]]);
    }
}
