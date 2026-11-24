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
            'summary' => [
                'total' => TenantUser::count(),
                'active' => TenantUser::where('status', 'Active')->count(),
                'invited' => TenantUser::where('status', 'Invited')->count(),
                'companies' => TenantUser::distinct('company_key')->count('company_key'),
            ],
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'company_key' => 'required|string',
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255',
            'app_access' => 'nullable|string|max:255',
            'status' => 'nullable|string|in:Active,Invited,Suspended',
        ]);

        $company = Company::where('key', $data['company_key'])->first();
        if (!$company) {
            return response()->json(['success' => false, 'error' => 'Company not found'], 404);
        }

        $user = TenantUser::create([
            'id' => $this->nextUserId(),
            'company_key' => $company->key,
            'name' => $data['name'],
            'email' => $data['email'],
            'app_access' => $data['app_access'] ?? '',
            'status' => $data['status'] ?? 'Active',
        ]);

        $this->syncCompanyStats($company->key);

        return response()->json(['success' => true, 'data' => $user], 201);
    }

    public function update(Request $request, $id)
    {
        $user = TenantUser::find($id);
        if (!$user) {
            return response()->json(['success' => false, 'error' => 'User not found'], 404);
        }

        $data = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'email' => 'sometimes|required|email|max:255',
            'app_access' => 'nullable|string|max:255',
            'status' => 'sometimes|string|in:Active,Invited,Suspended',
        ]);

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
        $user->delete();
        $this->syncCompanyStats($companyKey);

        return response()->json(['success' => true, 'message' => 'User removed']);
    }

    /** IDs are a global primary key, so number them across all companies. */
    private function nextUserId(): string
    {
        $max = TenantUser::where('id', 'like', 'USR-%')->pluck('id')
            ->map(fn ($id) => (int) substr($id, 4))
            ->max() ?? 0;

        return sprintf('USR-%03d', $max + 1);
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
