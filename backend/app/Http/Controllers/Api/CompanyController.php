<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Company;
use App\Models\AppMapping;
use App\Models\TenantUser;

class CompanyController extends Controller
{
    private static $DEFAULT_PLATFORM_APPS = [
        [
            'id' => 1,
            'num' => '01',
            'name' => 'Eluthukkal app',
            'status' => 'Published',
            'desc' => 'Eluthukkal Tamil learning and writing platform.',
            'app_link' => 'https://eluthukkal.macvelsoftware.com',
            'admin_link' => 'https://eluthukkal.macvelsoftware.com/admin',
            'btn_label' => 'Open Application',
            'content_editable' => true,
            'purchase_status' => 'Active',
            'language' => 'Tamil / English',
            'qr_enabled' => true,
            'qr_destination' => 'Application link'
        ],
        [
            'id' => 2,
            'num' => '02',
            'name' => 'Alphabets app',
            'status' => 'Published',
            'desc' => 'English alphabets and phonics interactive workspace.',
            'app_link' => 'https://alphabets.macvelsoftware.com',
            'admin_link' => 'https://alphabets.macvelsoftware.com/admin',
            'btn_label' => 'Open Application',
            'content_editable' => true,
            'purchase_status' => 'Active',
            'language' => 'English',
            'qr_enabled' => true,
            'qr_destination' => 'Application link'
        ],
        [
            'id' => 3,
            'num' => '03',
            'name' => '3d image',
            'status' => 'Pending',
            'desc' => '3D interactive image visualizer workspace.',
            'app_link' => '',
            'admin_link' => '',
            'btn_label' => 'Open Application',
            'content_editable' => true,
            'purchase_status' => 'Active',
            'language' => 'English',
            'qr_enabled' => true,
            'qr_destination' => 'Application link'
        ]
    ];

    private function getJsonDb()
    {
        $path = storage_path('app/companies.json');
        if (!file_exists($path)) {
            @mkdir(dirname($path), 0777, true);
            file_put_contents($path, json_encode([]));
        }
        return json_decode(@file_get_contents($path) ?: '[]', true) ?: [];
    }

    private function saveJsonDb($data)
    {
        $path = storage_path('app/companies.json');
        @mkdir(dirname($path), 0777, true);
        file_put_contents($path, json_encode(array_values($data), JSON_PRETTY_PRINT));
    }

    public function index()
    {
        try {
            $companies = Company::with(['apps', 'users'])->get();
            $list = $companies->map(function ($c) {
                return [
                    'id' => $c->id,
                    'key' => $c->key,
                    'name' => $c->name,
                    'domain' => $c->domain,
                    'email' => $c->email,
                    'phone' => $c->phone,
                    'username' => $c->username ?: $c->email ?: $c->key,
                    'password' => $c->password ?: 'admin123',
                    'location' => $c->location,
                    'admin' => $c->admin,
                    'approval' => $c->approval,
                    'policy' => $c->policy,
                    'apps' => $c->apps->pluck('name')->join(', ') ?: '3 applications',
                    'ticketsCount' => 0,
                    'stats' => $c->stats
                ];
            });

            return response()->json([
                'success' => true,
                'data' => $list
            ]);
        } catch (\Throwable $e) {
            // Fallback to json storage
            $jsonList = $this->getJsonDb();
            $summary = array_map(function ($c) {
                return [
                    'id' => $c['id'],
                    'key' => $c['key'],
                    'name' => $c['name'],
                    'domain' => $c['domain'] ?? '',
                    'email' => $c['email'] ?? '',
                    'phone' => $c['phone'] ?? '',
                    'location' => $c['location'] ?? '',
                    'admin' => $c['admin'] ?? '',
                    'approval' => $c['approval'] ?? 'Approved',
                    'policy' => $c['policy'] ?? 'Updated',
                    'apps' => isset($c['apps']) && is_array($c['apps']) ? implode(', ', array_column($c['apps'], 'name')) : '3 applications',
                    'ticketsCount' => 0,
                    'stats' => $c['stats'] ?? null
                ];
            }, $jsonList);

            return response()->json([
                'success' => true,
                'data' => $summary
            ]);
        }
    }

    public function show($key)
    {
        try {
            $company = Company::with(['apps', 'users'])->where('key', $key)->orWhere('id', $key)->first();
            if ($company) {
                return response()->json(['success' => true, 'data' => $company]);
            }
        } catch (\Throwable $e) {
            // Fallback
        }

        $list = $this->getJsonDb();
        foreach ($list as $c) {
            if ($c['key'] === $key || $c['id'] === $key) {
                return response()->json(['success' => true, 'data' => $c]);
            }
        }

        return response()->json(['success' => false, 'error' => 'Company not found'], 404);
    }

    public function store(Request $request)
    {
        $name = trim($request->input('name', ''));
        if (!$name) {
            return response()->json(['success' => false, 'error' => 'Company Name is required'], 400);
        }

        $count = 0;
        try {
            $count = Company::count();
        } catch (\Throwable $e) {
            $count = count($this->getJsonDb());
        }

        $newId = sprintf('CMP-%03d', $count + 1);
        $newKey = strtolower(preg_replace('/[^a-zA-Z0-9]/', '', $name)) ?: ('tenant' . ($count + 1));

        $domain = $request->input('domain', '');
        $email = $request->input('email', '');
        $phone = $request->input('phone', '');
        $username = trim($request->input('username', '')) ?: ($email ?: $newKey);
        $password = trim($request->input('password', '')) ?: 'admin123';
        $location = $request->input('location', '');
        $admin = $request->input('admin', '');
        $assignedAppsStr = $request->input('apps', '');

        $appNames = array_filter(array_map('trim', explode(',', $assignedAppsStr)));
        if (empty($appNames)) {
            $appNames = array_column(self::$DEFAULT_PLATFORM_APPS, 'name');
        }

        $generatedApps = [];
        foreach ($appNames as $index => $appName) {
            $tpl = null;
            foreach (self::$DEFAULT_PLATFORM_APPS as $item) {
                if (strtolower($item['name']) === strtolower($appName)) {
                    $tpl = $item;
                    break;
                }
            }

            $numStr = sprintf('%02d', $index + 1);
            $appLink = $tpl ? $tpl['app_link'] : '';
            $adminLink = $tpl ? $tpl['admin_link'] : '';
            $status = !empty($appLink) ? 'Published' : 'Pending';
            $scratch = strtoupper($newKey) . '-' . substr(preg_replace('/[^A-Z0-9]/', '', strtoupper($appName)), 0, 8) . '-2026';

            $appObj = [
                'id' => $index + 1,
                'company_key' => $newKey,
                'num' => $numStr,
                'name' => $appName,
                'users_count' => 0,
                'status' => $status,
                'desc' => "{$name} {$appName} workspace.",
                'app_link' => $appLink,
                'admin_link' => $adminLink,
                'btn_label' => 'Open Application',
                'content_editable' => true,
                'purchase_status' => 'Active',
                'owner' => $name,
                'scratch_code' => $scratch,
                'scratch_codes' => [$scratch],
                'qr_enabled' => true,
                'qr_destination' => 'Application link',
                'language' => $tpl ? $tpl['language'] : 'English'
            ];
            $generatedApps[] = $appObj;
        }

        $newUser = [
            'id' => 'USR-001',
            'company_key' => $newKey,
            'name' => $admin ?: ($name . ' Admin'),
            'email' => $email ?: "admin@{$newKey}.com",
            'app_access' => implode(', ', array_slice($appNames, 0, 2)),
            'status' => 'Active'
        ];

        $companyData = [
            'id' => $newId,
            'key' => $newKey,
            'name' => $name,
            'domain' => $domain,
            'email' => $email,
            'phone' => $phone,
            'username' => $username,
            'password' => $password,
            'location' => $location,
            'admin' => $admin,
            'approval' => $request->input('approval', 'Approved'),
            'policy' => $request->input('policy', 'Updated'),
            'stats' => [
                'purchasedApps' => count($appNames),
                'totalUsers' => 1,
                'activeUsers' => 1,
                'userMonthChange' => '+1 this month',
                'activeTeamPercentage' => '100% of your team'
            ],
            'apps' => $generatedApps,
            'users' => [$newUser]
        ];

        // Save to Database if driver available
        try {
            $company = Company::create([
                'id' => $newId,
                'key' => $newKey,
                'name' => $name,
                'domain' => $domain,
                'email' => $email,
                'phone' => $phone,
                'username' => $username,
                'password' => $password,
                'location' => $location,
                'admin' => $admin,
                'approval' => $companyData['approval'],
                'policy' => $companyData['policy'],
                'stats' => $companyData['stats']
            ]);

            foreach ($generatedApps as $a) {
                AppMapping::create($a);
            }
            TenantUser::create($newUser);

            $company->load(['apps', 'users']);
            return response()->json(['success' => true, 'data' => $company], 201);
        } catch (\Throwable $e) {
            // Fallback to JSON file storage
            $list = $this->getJsonDb();
            $list[] = $companyData;
            $this->saveJsonDb($list);

            return response()->json(['success' => true, 'data' => $companyData], 201);
        }
    }

    public function update(Request $request, $key)
    {
        try {
            $company = Company::where('key', $key)->orWhere('id', $key)->first();
            if ($company) {
                $company->update($request->only([
                    'name', 'domain', 'email', 'phone', 'username', 'password', 'location', 'admin', 'approval', 'policy', 'stats'
                ]));
                $company->load(['apps', 'users']);
                return response()->json(['success' => true, 'data' => $company]);
            }
        } catch (\Throwable $e) {
            // Fallback
        }

        $list = $this->getJsonDb();
        foreach ($list as &$c) {
            if ($c['key'] === $key || $c['id'] === $key) {
                foreach ($request->all() as $k => $v) {
                    $c[$k] = $v;
                }
                $this->saveJsonDb($list);
                return response()->json(['success' => true, 'data' => $c]);
            }
        }

        return response()->json(['success' => false, 'error' => 'Company not found'], 404);
    }

    public function destroy($key)
    {
        try {
            $company = Company::where('key', $key)->orWhere('id', $key)->first();
            if ($company) {
                AppMapping::where('company_key', $company->key)->delete();
                TenantUser::where('company_key', $company->key)->delete();
                $company->delete();
            }
        } catch (\Throwable $e) {
            // Fallback
        }

        $list = $this->getJsonDb();
        $filtered = array_filter($list, fn($c) => $c['key'] !== $key && $c['id'] !== $key);
        $this->saveJsonDb($filtered);

        return response()->json(['success' => true, 'message' => 'Company deleted']);
    }
}
