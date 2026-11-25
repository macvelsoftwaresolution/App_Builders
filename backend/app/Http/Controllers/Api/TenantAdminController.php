<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Company;
use App\Models\AppMapping;
use App\Models\TenantUser;

/**
 * Company Admin portal: dashboard, apps and users of ONE company (the X-Tenant-Key header).
 * All data lives in MySQL; every record is checked to belong to that company.
 */
class TenantAdminController extends Controller
{
    private function resolveTenant(Request $request): ?Company
    {
        $tenantKey = $request->header('X-Tenant-Key') ?: $request->query('tenant') ?: $request->input('tenant');
        if (!$tenantKey) {
            return null;
        }

        return Company::where('key', $tenantKey)->orWhere('id', $tenantKey)->first();
    }

    private function noTenant()
    {
        return response()->json(['success' => false, 'error' => 'No active company tenant found.'], 404);
    }

    public function dashboard(Request $request)
    {
        $company = $this->resolveTenant($request);
        if (!$company) {
            return $this->noTenant();
        }

        $apps = AppMapping::where('company_key', $company->key)->orderBy('id')->get();
        $users = TenantUser::where('company_key', $company->key)->orderBy('id')->get();

        $totalUsers = $users->count();
        $activeUsers = $users->where('status', 'Active')->count();
        $activePct = $totalUsers > 0 ? round(($activeUsers / $totalUsers) * 100) : 0;

        return response()->json([
            'success' => true,
            'tenant' => $company->key,
            'tenantName' => $company->name,
            'company' => [
                'id' => $company->id,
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
                'stats' => [
                    'purchasedApps' => $apps->count(),
                    'totalUsers' => $totalUsers,
                    'activeUsers' => $activeUsers,
                    'userMonthChange' => "+{$totalUsers} this month",
                    'activeTeamPercentage' => "{$activePct}% of your team"
                ],
                'apps' => $apps->values(),
                'recentUsers' => $users->values()
            ]
        ]);
    }

    public function apps(Request $request)
    {
        $company = $this->resolveTenant($request);
        if (!$company) {
            return $this->noTenant();
        }

        return response()->json([
            'success' => true,
            'tenant' => $company->key,
            'tenantName' => $company->name,
            'data' => AppMapping::where('company_key', $company->key)->orderBy('id')->get()
        ]);
    }

    private function companyApp(Request $request, $id): ?AppMapping
    {
        $company = $this->resolveTenant($request);
        return $company ? AppMapping::where('company_key', $company->key)->find($id) : null;
    }

    public function updateApp(Request $request, $id)
    {
        $app = $this->companyApp($request, $id);
        if (!$app) {
            return response()->json(['success' => false, 'error' => 'App not found'], 404);
        }

        $fields = $request->only([
            'content_editable', 'status', 'btn_label', 'app_link', 'admin_link',
            'custom_qr_image', 'qr_enabled', 'qr_destination'
        ]);
        // Keep existing values for fields that were not sent; an empty QR image clears it.
        $fields = array_filter($fields, fn ($v, $k) => $v !== null || $k === 'custom_qr_image', ARRAY_FILTER_USE_BOTH);
        $app->update($fields);

        return response()->json(['success' => true, 'data' => $app]);
    }

    /** "Sync users" on the company admin: pull this app's users into the company now. */
    public function syncAppUsers(Request $request, $id, \App\Services\AppUserSync $sync)
    {
        $app = $this->companyApp($request, $id);
        if (!$app) {
            return response()->json(['success' => false, 'error' => 'App not found'], 404);
        }

        return MappingController::runSync($app, $sync);
    }

    public function generateCodes(Request $request, $id)
    {
        $app = $this->companyApp($request, $id);
        if (!$app) {
            return response()->json(['success' => false, 'error' => 'App not found'], 404);
        }

        $count = max(1, min(500, (int) $request->input('count', 10)));
        $prefix = $request->input('prefix') ?: strtoupper($app->company_key) . '-APP' . $app->id;

        $existing = is_array($app->scratch_codes) ? $app->scratch_codes : [];
        $taken = array_flip($existing);
        $newCodes = [];
        while (count($newCodes) < $count) {
            $code = "{$prefix}-" . strtoupper(bin2hex(random_bytes(4)));
            if (!isset($taken[$code])) {
                $taken[$code] = true;
                $newCodes[] = $code;
            }
        }

        $app->scratch_codes = array_merge($newCodes, $existing);
        $app->scratch_code = $newCodes[0];
        $app->save();

        return response()->json([
            'success' => true,
            'count' => count($newCodes),
            'newCodes' => $newCodes,
            'allCodes' => $app->scratch_codes
        ]);
    }

    public function users(Request $request)
    {
        $company = $this->resolveTenant($request);
        if (!$company) {
            return $this->noTenant();
        }

        $query = TenantUser::where('company_key', $company->key);

        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")->orWhere('email', 'like', "%{$search}%");
            });
        }
        if (($status = $request->query('status')) && $status !== 'all') {
            $query->where('status', $status);
        }

        $users = $query->orderBy('id')->get();

        return response()->json([
            'success' => true,
            'tenant' => $company->key,
            'tenantName' => $company->name,
            'data' => $users,
            'total' => $users->count()
        ]);
    }

    private function companyUser(Request $request, $id): ?TenantUser
    {
        $company = $this->resolveTenant($request);
        return $company ? TenantUser::where('company_key', $company->key)->find($id) : null;
    }

    public function storeUser(Request $request)
    {
        $company = $this->resolveTenant($request);
        if (!$company) {
            return $this->noTenant();
        }

        $data = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255',
            'phone' => 'nullable|string|max:30',
            'role' => 'nullable|string|max:100',
            'department' => 'nullable|string|max:100',
            'app_access' => 'nullable|string|max:255',
            'status' => 'nullable|string|in:Active,Invited,Suspended',
            'notes' => 'nullable|string|max:2000',
        ]);

        $user = TenantUser::create(array_merge(
            ['app_access' => '', 'status' => 'Active'],
            array_filter($data, fn ($v) => $v !== null),
            ['id' => TenantUser::nextId(), 'company_key' => $company->key]
        ));

        return response()->json(['success' => true, 'data' => $user], 201);
    }

    public function showUser(Request $request, $id)
    {
        $user = $this->companyUser($request, $id);
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'User not found'], 404);
        }

        return response()->json(['success' => true, 'data' => $user]);
    }

    public function updateUser(Request $request, $id)
    {
        $user = $this->companyUser($request, $id);
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'User not found'], 404);
        }

        $fields = array_filter(
            $request->only(['name', 'email', 'phone', 'role', 'department', 'app_access', 'status', 'notes']),
            fn ($v) => $v !== null
        );
        $user->update($fields);

        return response()->json(['success' => true, 'data' => $user]);
    }

    public function destroyUser(Request $request, $id)
    {
        $user = $this->companyUser($request, $id);
        if (!$user) {
            return response()->json(['success' => false, 'message' => 'User not found'], 404);
        }

        // Free the user's scratch codes and drop their login history along with the user.
        \Illuminate\Support\Facades\DB::table('code_redemptions')->where('tenant_user_id', $user->id)->delete();
        \Illuminate\Support\Facades\DB::table('app_logins')->where('tenant_user_id', $user->id)->delete();
        $user->delete();
        return response()->json(['success' => true, 'message' => 'User deleted successfully']);
    }
}
