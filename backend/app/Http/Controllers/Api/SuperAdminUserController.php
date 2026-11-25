<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\AppMapping;
use App\Models\Company;
use App\Models\TenantUser;
use Illuminate\Support\Facades\DB;

/**
 * Platform-wide user directory for the Super Admin.
 * Lists and manages tenant users across every company.
 */
class SuperAdminUserController extends Controller
{
    public function index(Request $request)
    {
        $query = TenantUser::query()->with('company:key,name');

        if ($companyKey = $request->query('company')) {
            if ($companyKey !== 'all') {
                $query->where('company_key', $companyKey);
            }
        }

        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%")
                  ->orWhere('id', 'like', "%{$search}%");
            });
        }

        if ($status = $request->query('status')) {
            if ($status !== 'all') {
                $query->where('status', $status);
            }
        }

        // ?app=<mapping id>: only the users of that one app.
        $app = null;
        if ($appId = $request->query('app')) {
            $app = AppMapping::find($appId);
            if (!$app) {
                return response()->json(['success' => true, 'data' => [], 'total' => 0, 'summary' => ['total' => 0, 'active' => 0, 'invited' => 0, 'companies' => 0]]);
            }
            $this->onlyUsersOfApp($query, $app);
        }

        $users = $query->orderBy('created_at', 'desc')->get();
        $perApp = $app ? $this->perAppDetails($app, $users->pluck('id')->all()) : [];

        $rows = $users->map(function ($u) use ($perApp) {
            $row = $u->toArray();
            $row['company_name'] = $u->company->name ?? $u->company_key;
            unset($row['company']);
            if ($perApp !== []) {
                $row += $perApp[$u->id] ?? ['app_code' => null, 'app_login_count' => 0, 'app_last_login' => null];
            }
            return $row;
        });

        return response()->json([
            'success' => true,
            'data' => $rows,
            'total' => $rows->count(),
            'summary' => $this->summary($request->query('company'), $app),
        ]);
    }

    /**
     * A user belongs to an app when they signed in to it, used one of its scratch codes,
     * or were given access to it (its name is in their "app access" list).
     */
    private function onlyUsersOfApp($query, AppMapping $app): void
    {
        $query->where('company_key', $app->company_key)->where(function ($w) use ($app) {
            $w->whereIn('id', DB::table('app_logins')->where('mapping_id', $app->id)->select('tenant_user_id'))
              ->orWhereIn('id', DB::table('code_redemptions')->where('mapping_id', $app->id)->select('tenant_user_id'))
              ->orWhereRaw("FIND_IN_SET(?, REPLACE(COALESCE(app_access, ''), ', ', ',')) > 0", [$app->name]);
        });
    }

    /** Scratch code used, number of logins and last login for one app, keyed by user id. */
    private function perAppDetails(AppMapping $app, array $userIds): array
    {
        $out = [];
        foreach ($userIds as $id) {
            $out[$id] = ['app_code' => null, 'app_login_count' => 0, 'app_last_login' => null];
        }
        if (!$userIds) {
            return $out;
        }

        $logins = DB::table('app_logins')->where('mapping_id', $app->id)->whereIn('tenant_user_id', $userIds)
            ->groupBy('tenant_user_id')
            ->select('tenant_user_id', DB::raw('count(*) as n'), DB::raw('max(created_at) as last_at'))
            ->get();
        foreach ($logins as $l) {
            $out[$l->tenant_user_id]['app_login_count'] = (int) $l->n;
            $out[$l->tenant_user_id]['app_last_login'] = $l->last_at;
        }

        $codes = DB::table('code_redemptions')->where('mapping_id', $app->id)->whereIn('tenant_user_id', $userIds)
            ->pluck('code', 'tenant_user_id');
        foreach ($codes as $userId => $code) {
            $out[$userId]['app_code'] = $code;
        }

        return $out;
    }

    /** Per-app user and login counts, for the Dashboard app cards and the App filter. */
    public function appStats(Request $request)
    {
        $companyKey = $request->query('company');
        $apps = AppMapping::query()
            ->when($companyKey && $companyKey !== 'all', fn ($q) => $q->where('company_key', $companyKey))
            ->orderBy('company_key')->orderBy('id')
            ->get(['id', 'name', 'company_key', 'api_url', 'api_key']);

        $companyNames = Company::whereIn('key', $apps->pluck('company_key')->unique())->pluck('name', 'key');
        $logins = DB::table('app_logins')->whereIn('mapping_id', $apps->pluck('id'))
            ->groupBy('mapping_id')
            ->select('mapping_id', DB::raw('count(*) as n'), DB::raw('max(created_at) as last_at'))
            ->get()->keyBy('mapping_id');

        $data = $apps->map(function ($app) use ($companyNames, $logins) {
            $users = TenantUser::query();
            $this->onlyUsersOfApp($users, $app);
            return [
                'id' => $app->id,
                'name' => $app->name,
                'company_key' => $app->company_key,
                'company_name' => $companyNames[$app->company_key] ?? $app->company_key,
                'users' => $users->count(),
                'logins' => (int) ($logins[$app->id]->n ?? 0),
                'last_login' => $logins[$app->id]->last_at ?? null,
                // Has an API URL + integration key, so its own users can be synced in (AppUserSync).
                'connected' => (bool) $app->api_url && $app->has_api_key,
                'last_synced_at' => $app->last_synced_at,
            ];
        });

        return response()->json(['success' => true, 'data' => $data]);
    }

    /** Cards at the top of the Users page; limited to one company (and one app) when selected. */
    private function summary(?string $companyKey, ?AppMapping $app = null): array
    {
        $scoped = function () use ($companyKey, $app) {
            $q = TenantUser::query()->when($companyKey && $companyKey !== 'all', fn ($q) => $q->where('company_key', $companyKey));
            if ($app) {
                $this->onlyUsersOfApp($q, $app);
            }
            return $q;
        };

        return [
            'total' => $scoped()->count(),
            'active' => $scoped()->where('status', 'Active')->count(),
            'invited' => $scoped()->where('status', 'Invited')->count(),
            'companies' => $scoped()->distinct('company_key')->count('company_key'),
        ];
    }

    public function show($id)
    {
        $user = TenantUser::with('company:key,name')->find($id);
        if (!$user) {
            return response()->json(['success' => false, 'error' => 'User not found'], 404);
        }

        $row = $user->toArray();
        $row['company_name'] = $user->company->name ?? $user->company_key;
        unset($row['company']);

        return response()->json(['success' => true, 'data' => $row]);
    }

    private function rules(bool $creating): array
    {
        $req = $creating ? 'required' : 'sometimes|required';

        return [
            'name' => "$req|string|max:255",
            'email' => "$req|email|max:255",
            'phone' => 'nullable|string|max:30',
            'role' => 'nullable|string|max:100',
            'department' => 'nullable|string|max:100',
            'app_access' => 'nullable|string|max:255',
            'status' => 'nullable|string|in:Active,Invited,Suspended',
            'notes' => 'nullable|string|max:2000',
        ];
    }

    public function store(Request $request)
    {
        $data = $request->validate(['company_key' => 'required|string'] + $this->rules(true));

        $company = Company::where('key', $data['company_key'])->first();
        if (!$company) {
            return response()->json(['success' => false, 'error' => 'Company not found'], 404);
        }

        // Submitted values win over defaults; id and company are always set here.
        $user = TenantUser::create(array_merge(
            ['app_access' => '', 'status' => 'Active'],
            array_filter($data, fn ($v) => $v !== null),
            ['id' => TenantUser::nextId(), 'company_key' => $company->key]
        ));

        $this->syncCompanyStats($company->key);

        return response()->json(['success' => true, 'data' => $user], 201);
    }

    public function update(Request $request, $id)
    {
        $user = TenantUser::find($id);
        if (!$user) {
            return response()->json(['success' => false, 'error' => 'User not found'], 404);
        }

        $data = $request->validate($this->rules(false));
        if (array_key_exists('app_access', $data) && $data['app_access'] === null) {
            $data['app_access'] = '';
        }
        if (array_key_exists('status', $data) && $data['status'] === null) {
            unset($data['status']);
        }

        $user->update($data);
        $this->syncCompanyStats($user->company_key);

        return response()->json(['success' => true, 'data' => $user]);
    }

    public function destroy($id)
    {
        $user = TenantUser::find($id);
        if (!$user) {
            return response()->json(['success' => false, 'error' => 'User not found'], 404);
        }

        $companyKey = $user->company_key;
        // Free the user's scratch codes and drop their login history along with the user.
        \Illuminate\Support\Facades\DB::table('code_redemptions')->where('tenant_user_id', $user->id)->delete();
        \Illuminate\Support\Facades\DB::table('app_logins')->where('tenant_user_id', $user->id)->delete();
        $user->delete();
        $this->syncCompanyStats($companyKey);

        return response()->json(['success' => true, 'message' => 'User removed']);
    }

    private function syncCompanyStats(string $companyKey): void
    {
        $company = Company::where('key', $companyKey)->first();
        if (!$company) {
            return;
        }

        $stats = $company->stats ?: [];
        $stats['totalUsers'] = TenantUser::where('company_key', $companyKey)->count();
        $stats['activeUsers'] = TenantUser::where('company_key', $companyKey)->where('status', 'Active')->count();
        $company->stats = $stats;
        $company->save();
    }
}
