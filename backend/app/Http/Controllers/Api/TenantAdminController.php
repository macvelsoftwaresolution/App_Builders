<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Company;
use App\Models\AppMapping;
use App\Models\TenantUser;

class TenantAdminController extends Controller
{
    private function resolveTenant(Request $request)
    {
        $tenantKey = $request->header('X-Tenant-Key') ?: $request->query('tenant') ?: $request->input('tenant');

        // 1. Check SQLite
        try {
            if ($tenantKey) {
                $c = Company::where('key', $tenantKey)->orWhere('id', $tenantKey)->orWhere('email', $tenantKey)->first();
                if ($c) return $c;
            }
            $c = Company::first();
            if ($c) return $c;
        } catch (\Throwable $e) {}

        // 2. Check companies.json
        $path = storage_path('app/companies.json');
        if (file_exists($path)) {
            $list = json_decode(@file_get_contents($path) ?: '[]', true) ?: [];
            if (!empty($list)) {
                if ($tenantKey) {
                    foreach ($list as $item) {
                        if (($item['key'] ?? '') === $tenantKey || ($item['id'] ?? '') === $tenantKey || ($item['email'] ?? '') === $tenantKey) {
                            return (object)$item;
                        }
                    }
                }
                return (object)$list[0];
            }
        }

        return null;
    }

    private function getTenantApps($companyKey)
    {
        $apps = collect([]);

        // Try DB
        try {
            $dbApps = AppMapping::where('company_key', $companyKey)->get();
            if ($dbApps->isNotEmpty()) {
                $apps = $dbApps;
            }
        } catch (\Throwable $e) {}

        // Try mappings.json
        $path = storage_path('app/mappings.json');
        if (file_exists($path)) {
            $list = json_decode(@file_get_contents($path) ?: '[]', true) ?: [];
            $filtered = array_values(array_filter($list, fn($m) => ($m['company_key'] ?? '') === $companyKey));
            if (!empty($filtered) && $apps->isEmpty()) {
                $apps = collect($filtered);
            }
        }

        // If company has assigned apps in company record, ensure they are mapped
        if ($apps->isEmpty()) {
            // Find company
            try {
                $c = Company::where('key', $companyKey)->first();
                if ($c && $c->apps) {
                    $appNames = is_array($c->apps) ? $c->apps : array_map('trim', explode(',', (string)$c->apps));
                    $idx = 1;
                    $fallback = [];
                    foreach ($appNames as $aName) {
                        $nameStr = is_array($aName) ? ($aName['name'] ?? 'App') : $aName;
                        if (!$nameStr) continue;
                        $fallback[] = [
                            'id' => $idx,
                            'company_key' => $companyKey,
                            'num' => sprintf('%02d', $idx),
                            'name' => $nameStr,
                            'users_count' => 1,
                            'status' => 'Published',
                            'desc' => "{$nameStr} for {$companyKey}",
                            'app_link' => 'https://' . strtolower(preg_replace('/[^a-zA-Z0-9]/', '', $nameStr)) . '.macvelsoftware.com',
                            'admin_link' => 'https://' . strtolower(preg_replace('/[^a-zA-Z0-9]/', '', $nameStr)) . '.macvelsoftware.com/admin',
                            'btn_label' => 'Open Application',
                            'content_editable' => true,
                            'purchase_status' => 'Active',
                            'scratch_code' => strtoupper($companyKey) . '-APP' . $idx,
                            'scratch_codes' => [strtoupper($companyKey) . '-APP' . $idx],
                            'qr_enabled' => true,
                            'language' => 'Tamil / English'
                        ];
                        $idx++;
                    }
                    if (!empty($fallback)) {
                        $apps = collect($fallback);
                    }
                }
            } catch (\Throwable $e) {}
        }

        return $apps;
    }

    private function getTenantUsersList($companyKey)
    {
        $users = collect([]);

        // Try DB
        try {
            $dbUsers = TenantUser::where('company_key', $companyKey)->get();
            if ($dbUsers->isNotEmpty()) {
                $users = $dbUsers;
            }
        } catch (\Throwable $e) {}

        // Try tenant_users.json
        $path = storage_path('app/tenant_users.json');
        if (file_exists($path)) {
            $list = json_decode(@file_get_contents($path) ?: '[]', true) ?: [];
            $filtered = array_values(array_filter($list, fn($u) => ($u['company_key'] ?? '') === $companyKey));
            if (!empty($filtered) && $users->isEmpty()) {
                $users = collect($filtered);
            }
        }

        // If no users exist, auto-create the company's admin as the first user!
        if ($users->isEmpty()) {
            try {
                $comp = Company::where('key', $companyKey)->first();
                if ($comp) {
                    $firstUser = [
                        'id' => 'USR-001',
                        'company_key' => $companyKey,
                        'name' => $comp->admin ?: $comp->name,
                        'email' => $comp->email ?: 'admin@' . ($comp->domain ?: 'company.com'),
                        'app_access' => is_string($comp->apps) ? $comp->apps : 'Eluthukkal app',
                        'status' => 'Active'
                    ];
                    $users = collect([$firstUser]);
                    try {
                        TenantUser::create($firstUser);
                    } catch (\Throwable $e) {}
                }
            } catch (\Throwable $e) {}
        }

        return $users;
    }

    public function dashboard(Request $request)
    {
        $company = $this->resolveTenant($request);
        if (!$company) {
            return response()->json([
                'success' => false,
                'error' => 'No active company tenant found.'
            ], 404);
        }

        $apps = $this->getTenantApps($company->key);
        $users = $this->getTenantUsersList($company->key);

        $totalUsers = $users->count();
        $activeUsers = $users->filter(fn($u) => ($u['status'] ?? ($u->status ?? '')) === 'Active')->count();
        $activePct = $totalUsers > 0 ? round(($activeUsers / $totalUsers) * 100) : 0;

        $stats = [
            'purchasedApps' => $apps->count(),
            'totalUsers' => $totalUsers,
            'activeUsers' => $activeUsers,
            'userMonthChange' => "+{$totalUsers} this month",
            'activeTeamPercentage' => "{$activePct}% of your team"
        ];

        return response()->json([
            'success' => true,
            'tenant' => $company->key,
            'tenantName' => $company->name,
            'company' => [
                'id' => $company->id ?? 'CMP-001',
                'name' => $company->name,
                'key' => $company->key,
                'domain' => $company->domain ?? '',
                'email' => $company->email ?? '',
                'phone' => $company->phone ?? '',
                'location' => $company->location ?? '',
                'admin' => $company->admin ?? '',
                'approval' => $company->approval ?? 'Approved',
                'policy' => $company->policy ?? 'Updated'
            ],
            'data' => [
                'stats' => $stats,
                'apps' => $apps->values(),
                'recentUsers' => $users->values()
            ]
        ]);
    }

    public function apps(Request $request)
    {
        $company = $this->resolveTenant($request);
        if (!$company) {
            return response()->json(['success' => true, 'data' => []]);
        }

        $apps = $this->getTenantApps($company->key);
        return response()->json([
            'success' => true,
            'tenant' => $company->key,
            'tenantName' => $company->name,
            'data' => $apps->values()
        ]);
    }

    public function updateApp(Request $request, $id)
    {
        $fields = $request->only([
            'content_editable', 'status', 'btn_label', 'app_link', 'admin_link',
            'custom_qr_image', 'qr_enabled', 'qr_destination'
        ]);

        $updated = null;

        // Try DB
        try {
            $app = AppMapping::find($id);
            if ($app) {
                $app->update($fields);
                $updated = $app;
            }
        } catch (\Throwable $e) {}

        // Try mappings.json
        $path = storage_path('app/mappings.json');
        if (file_exists($path)) {
            $list = json_decode(@file_get_contents($path) ?: '[]', true) ?: [];
            foreach ($list as &$item) {
                if ($item['id'] == $id) {
                    foreach ($fields as $k => $v) {
                        if ($v !== null) $item[$k] = $v;
                    }
                    $updated = $item;
                    break;
                }
            }
            unset($item);
            file_put_contents($path, json_encode(array_values($list), JSON_PRETTY_PRINT));
        }

        return response()->json(['success' => true, 'data' => $updated ?: $fields]);
    }

    public function generateCodes(Request $request, $id)
    {
        $company = $this->resolveTenant($request);
        $count = max(1, min(500, intval($request->input('count', 10))));
        $prefix = $request->input('prefix');
        if (!$prefix && $company) {
            $prefix = strtoupper($company->key) . '-APP' . $id;
        }

        $newCodes = [];
        for ($i = 0; $i < $count; $i++) {
            $hex = strtoupper(substr(bin2hex(random_bytes(2)), 0, 4));
            $num = rand(1000, 9999);
            $newCodes[] = "{$prefix}-{$hex}{$num}";
        }

        $allCodes = $newCodes;

        // Try DB
        try {
            $app = AppMapping::find($id);
            if ($app) {
                $existing = is_array($app->scratch_codes) ? $app->scratch_codes : [];
                $allCodes = array_merge($newCodes, $existing);
                $app->scratch_codes = $allCodes;
                $app->scratch_code = $newCodes[0];
                $app->save();
            }
        } catch (\Throwable $e) {}

        // Try mappings.json
        $path = storage_path('app/mappings.json');
        if (file_exists($path)) {
            $list = json_decode(@file_get_contents($path) ?: '[]', true) ?: [];
            foreach ($list as &$item) {
                if ($item['id'] == $id) {
                    $existing = isset($item['scratch_codes']) && is_array($item['scratch_codes']) ? $item['scratch_codes'] : [];
                    $allCodes = array_merge($newCodes, $existing);
                    $item['scratch_codes'] = $allCodes;
                    $item['scratch_code'] = $newCodes[0];
                    break;
                }
            }
            unset($item);
            file_put_contents($path, json_encode(array_values($list), JSON_PRETTY_PRINT));
        }

        return response()->json([
            'success' => true,
            'count' => count($newCodes),
            'newCodes' => $newCodes,
            'allCodes' => $allCodes
        ]);
    }

    public function users(Request $request)
    {
        $company = $this->resolveTenant($request);
        if (!$company) {
            return response()->json(['success' => true, 'data' => [], 'total' => 0]);
        }

        $users = $this->getTenantUsersList($company->key);

        if ($search = $request->query('search')) {
            $s = strtolower($search);
            $users = $users->filter(function ($u) use ($s) {
                $name = strtolower(is_array($u) ? $u['name'] : $u->name);
                $email = strtolower(is_array($u) ? $u['email'] : $u->email);
                return str_contains($name, $s) || str_contains($email, $s);
            });
        }

        if ($status = $request->query('status')) {
            if ($status !== 'all') {
                $users = $users->filter(function ($u) use ($status) {
                    $st = is_array($u) ? ($u['status'] ?? '') : ($u->status ?? '');
                    return strcasecmp($st, $status) === 0;
                });
            }
        }

        return response()->json([
            'success' => true,
            'tenant' => $company->key,
            'tenantName' => $company->name,
            'data' => $users->values(),
            'total' => $users->count()
        ]);
    }

    public function storeUser(Request $request)
    {
        $company = $this->resolveTenant($request);
        if (!$company) {
            return response()->json(['success' => false, 'error' => 'Company tenant not found'], 404);
        }

        $name = trim($request->input('name', ''));
        $email = trim($request->input('email', ''));
        if (!$name || !$email) {
            return response()->json(['success' => false, 'error' => 'Name and email are required'], 400);
        }

        $users = $this->getTenantUsersList($company->key);
        $newId = sprintf('USR-%03d', $users->count() + 1);

        $newUser = [
            'id' => $newId,
            'company_key' => $company->key,
            'name' => $name,
            'email' => $email,
            'app_access' => $request->input('app_access', 'Eluthukkal app'),
            'status' => $request->input('status', 'Active')
        ];

        // Save DB
        try {
            TenantUser::create($newUser);
        } catch (\Throwable $e) {}

        // Save JSON
        $path = storage_path('app/tenant_users.json');
        $all = file_exists($path) ? (json_decode(file_get_contents($path), true) ?: []) : [];
        $all[] = $newUser;
        file_put_contents($path, json_encode(array_values($all), JSON_PRETTY_PRINT));

        return response()->json(['success' => true, 'data' => $newUser], 201);
    }

    public function showUser($id)
    {
        try {
            $user = TenantUser::find($id);
            if ($user) {
                return response()->json(['success' => true, 'data' => $user]);
            }
        } catch (\Throwable $e) {}

        $path = storage_path('app/tenant_users.json');
        if (file_exists($path)) {
            $list = json_decode(@file_get_contents($path) ?: '[]', true) ?: [];
            foreach ($list as $u) {
                if (($u['id'] ?? '') === $id) {
                    return response()->json(['success' => true, 'data' => $u]);
                }
            }
        }

        return response()->json(['success' => false, 'message' => 'User not found'], 404);
    }

    public function updateUser(Request $request, $id)
    {
        $fields = $request->only(['name', 'email', 'app_access', 'status']);
        $updated = null;

        // DB
        try {
            $user = TenantUser::find($id);
            if ($user) {
                $user->update($fields);
                $updated = $user;
            }
        } catch (\Throwable $e) {}

        // JSON
        $path = storage_path('app/tenant_users.json');
        if (file_exists($path)) {
            $all = json_decode(@file_get_contents($path) ?: '[]', true) ?: [];
            foreach ($all as &$u) {
                if (($u['id'] ?? '') === $id) {
                    foreach ($fields as $k => $v) {
                        if ($v !== null) $u[$k] = $v;
                    }
                    $updated = $u;
                    break;
                }
            }
            unset($u);
            file_put_contents($path, json_encode(array_values($all), JSON_PRETTY_PRINT));
        }

        return response()->json(['success' => true, 'data' => $updated ?: $fields]);
    }

    public function destroyUser($id)
    {
        // DB
        try {
            $user = TenantUser::find($id);
            if ($user) {
                $user->delete();
            }
        } catch (\Throwable $e) {}

        // JSON
        $path = storage_path('app/tenant_users.json');
        if (file_exists($path)) {
            $all = json_decode(@file_get_contents($path) ?: '[]', true) ?: [];
            $all = array_values(array_filter($all, fn($u) => ($u['id'] ?? '') !== $id));
            file_put_contents($path, json_encode($all, JSON_PRETTY_PRINT));
        }

        return response()->json(['success' => true, 'message' => 'User deleted successfully']);
    }
}
