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
<<<<<<< HEAD
        $apps = AppMapping::query()
            ->when($this->tenantKey($request), fn ($q, $key) => $q->where('company_key', $key))
            ->orderBy('id')
            ->get();

        return response()->json(['success' => true, 'data' => $apps]);
=======
        $tenantKey = $request->query('tenant');

        try {
            $query = AppMapping::query();
            if ($tenantKey && $tenantKey !== 'all') {
                $query->where('company_key', $tenantKey);
            }

            $apps = $query->get();
            return response()->json([
                'success' => true,
                'data' => $apps
            ]);
        } catch (\Throwable $e) {
            // Fallback to json storage
        }

        $list = $this->getJsonDb();
        if ($tenantKey && $tenantKey !== 'all') {
            $list = array_values(array_filter($list, function ($item) use ($tenantKey) {
                return ($item['company_key'] ?? '') === $tenantKey;
            }));
        }

        return response()->json([
            'success' => true,
            'data' => $list
        ]);
>>>>>>> 993b2d663b9231f05ec726a4efe6e51e4d61d35f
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

<<<<<<< HEAD
        return response()->json(['success' => true, 'data' => $app->fresh()], 201);
=======
        // Try saving to DB first
        try {
            $created = AppMapping::create($newApp);
            if ($created && $created->id) {
                $newApp['id'] = $created->id;
            }
        } catch (\Throwable $e) {}

        // Save to file
        $list[] = $newApp;
        $this->saveJsonDb($list);

        return response()->json(['success' => true, 'data' => $newApp], 201);
>>>>>>> 993b2d663b9231f05ec726a4efe6e51e4d61d35f
    }

    public function update(Request $request, $id)
    {
<<<<<<< HEAD
        $app = AppMapping::find($id);
        if (!$app) {
=======
        $fields = $request->only([
            'name', 'app_link', 'admin_link', 'btn_label', 'content_editable',
            'purchase_status', 'language', 'qr_enabled', 'qr_destination', 'custom_qr_image',
            'company_key', 'desc', 'status'
        ]);

        $list = $this->getJsonDb();
        $updatedItem = null;

        foreach ($list as &$item) {
            if ($item['id'] == $id) {
                foreach ($fields as $k => $v) {
                    if ($v !== null) $item[$k] = $v;
                }
                if (!empty($item['app_link']) && ($item['status'] ?? '') === 'Pending') {
                    $item['status'] = 'Published';
                }
                $updatedItem = $item;
                break;
            }
        }
        unset($item);

        if ($updatedItem) {
            $this->saveJsonDb($list);
        }

        // Try DB update
        try {
            $app = AppMapping::find($id);
            if ($app) {
                $app->update($fields);
                if ($app->app_link && $app->status === 'Pending') {
                    $app->status = 'Published';
                    $app->save();
                }
                $updatedItem = $app->toArray();
            }
        } catch (\Throwable $e) {}

        if (!$updatedItem) {
>>>>>>> 993b2d663b9231f05ec726a4efe6e51e4d61d35f
            return response()->json(['success' => false, 'error' => 'App mapping not found'], 404);
        }

        $fields = array_filter($request->only([
            'name', 'app_link', 'admin_link', 'btn_label', 'content_editable',
            'purchase_status', 'language', 'qr_enabled', 'qr_destination', 'custom_qr_image'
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
        $list = $this->getJsonDb();
        $filtered = array_values(array_filter($list, fn($item) => $item['id'] != $id));
        $this->saveJsonDb($filtered);

        try {
            $app = AppMapping::find($id);
            if ($app) {
                $app->delete();
            }
        } catch (\Throwable $e) {}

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
