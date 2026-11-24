<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Company;
use App\Models\TenantUser;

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

        $users = $query->orderBy('created_at', 'desc')->get()->map(function ($u) {
            $row = $u->toArray();
            $row['company_name'] = $u->company->name ?? $u->company_key;
            unset($row['company']);
            return $row;
        });

        return response()->json([
            'success' => true,
            'data' => $users,
            'total' => $users->count(),
            'summary' => $this->summary($request->query('company')),
        ]);
    }

    /** Cards at the top of the Users page; limited to one company when one is selected. */
    private function summary(?string $companyKey): array
    {
        $scoped = fn () => TenantUser::query()->when($companyKey && $companyKey !== 'all', fn ($q) => $q->where('company_key', $companyKey));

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
