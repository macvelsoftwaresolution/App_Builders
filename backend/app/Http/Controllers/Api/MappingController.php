<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\AppMapping;

/**
 * Super Admin: Property & Mapping (apps/books mapped to companies).
 * All data lives in the MySQL `app_mappings` table.
 */
class MappingController extends Controller
{
    private function tenantKey(Request $request): ?string
    {
        return $request->header('X-Tenant-Key') ?: $request->query('tenant');
    }

    public function index(Request $request)
    {
        // Only ?tenant= filters (the Property page passes "all" or a company key); the header is ignored here.
        $tenantKey = $request->query('tenant');
        $apps = AppMapping::query()
            ->when($tenantKey && $tenantKey !== 'all', fn ($q) => $q->where('company_key', $tenantKey))
            ->orderBy('id')
            ->get();

        return response()->json(['success' => true, 'data' => $apps]);
    }

    public function show($id)
    {
        $app = AppMapping::find($id);
        if (!$app) {
            return response()->json(['success' => false, 'error' => 'App not found'], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $app,
            'codes' => $app->scratch_codes ?: array_filter([$app->scratch_code]),
        ]);
    }

    public function store(Request $request)
    {
        // The company chosen in the form wins over the active-tenant header.
        $companyKey = $request->input('company_key') ?: $this->tenantKey($request);
        if (!$companyKey) {
            return response()->json(['success' => false, 'error' => 'Select the company this app belongs to.'], 422);
        }

        $name = trim((string) $request->input('name', '')) ?: 'New App';
        $scratch = $request->input('scratch_code') ?: 'APP-' . random_int(1000, 9999);
        $count = AppMapping::where('company_key', $companyKey)->count();

        $app = AppMapping::create([
            'company_key' => $companyKey,
            'num' => sprintf('%02d', $count + 1),
            'name' => $name,
            'users_count' => 0,
            'status' => $request->input('app_link') ? 'Published' : 'Pending',
            'desc' => $request->input('desc', "{$name} workspace"),
            'app_link' => $request->input('app_link', ''),
            'admin_link' => $request->input('admin_link', ''),
            'btn_label' => $request->input('btn_label') ?: 'Open Application',
            'content_editable' => $request->boolean('content_editable', true),
            'purchase_status' => 'Active',
            'owner' => 'Platform',
            'scratch_code' => $scratch,
            'scratch_codes' => [$scratch],
            'qr_enabled' => $request->boolean('qr_enabled', true),
            'qr_destination' => $request->input('qr_destination') ?: 'Application link',
            'language' => $request->input('language') ?: 'English',
            'custom_qr_image' => $request->input('custom_qr_image') ?: null,
        ]);

        return response()->json(['success' => true, 'data' => $app->fresh()], 201);
    }

    public function update(Request $request, $id)
    {
        $app = AppMapping::find($id);
        if (!$app) {
            return response()->json(['success' => false, 'error' => 'App mapping not found'], 404);
        }

        $fields = array_filter($request->only([
            'name', 'app_link', 'admin_link', 'btn_label', 'content_editable',
            'purchase_status', 'language', 'qr_enabled', 'qr_destination', 'custom_qr_image',
            'company_key', 'desc', 'status'
        ]), fn ($v) => $v !== null);

        // Clearing the uploaded QR sends an empty string (turned into null by Laravel).
        if ($request->exists('custom_qr_image') && !$request->filled('custom_qr_image')) {
            $fields['custom_qr_image'] = null;
        }

        $app->fill($fields);
        if ($app->app_link && $app->status === 'Pending') {
            $app->status = 'Published';
        }
        $app->save();

        return response()->json(['success' => true, 'data' => $app]);
    }

    public function destroy($id)
    {
        $app = AppMapping::find($id);
        if (!$app) {
            return response()->json(['success' => false, 'error' => 'App mapping not found'], 404);
        }

        // Unused spare codes go with the app; help requests stay as history.
        AppModelsReserveCode::where('mapping_id', $app->id)->where('status', 'Available')->delete();
        $app->delete();

        return response()->json(['success' => true]);
    }

    public function generateCodes(Request $request, $id)
    {
        $app = AppMapping::find($id);
        if (!$app) {
            return response()->json(['success' => false, 'error' => 'App mapping not found'], 404);
        }

        $count = max(1, min(500, (int) $request->input('count', 10)));
        $prefix = $request->input('prefix') ?: strtoupper($app->company_key ?: 'APP') . '-APP' . $app->id;

        $existing = $app->scratch_codes ?: [];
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
            'allCodes' => $app->scratch_codes,
            'app' => $app,
        ]);
    }
}
