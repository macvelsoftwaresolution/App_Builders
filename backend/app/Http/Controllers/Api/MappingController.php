<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\AppMapping;
use App\Models\Company;

class MappingController extends Controller
{
    private static $DEFAULT_APPS = [
        [
            'id' => 1,
            'company_key' => 'selvacompany',
            'num' => '01',
            'name' => 'Eluthukkal app',
            'users_count' => 0,
            'status' => 'Published',
            'desc' => 'Eluthukkal Tamil learning and writing platform.',
            'app_link' => 'https://eluthukkal.macvelsoftware.com',
            'admin_link' => 'https://eluthukkal.macvelsoftware.com/admin',
            'btn_label' => 'Open Application',
            'content_editable' => true,
            'purchase_status' => 'Active',
            'scratch_code' => 'ELUTHUKKAL-2026',
            'scratch_codes' => ['ELUTHUKKAL-2026'],
            'qr_enabled' => true,
            'qr_destination' => 'Application link',
            'language' => 'Tamil / English'
        ],
        [
            'id' => 2,
            'company_key' => 'selvacompany',
            'num' => '02',
            'name' => 'Alphabets app',
            'users_count' => 0,
            'status' => 'Published',
            'desc' => 'English alphabets and phonics interactive workspace.',
            'app_link' => 'https://alphabets.macvelsoftware.com',
            'admin_link' => 'https://alphabets.macvelsoftware.com/admin',
            'btn_label' => 'Open Application',
            'content_editable' => true,
            'purchase_status' => 'Active',
            'scratch_code' => 'ALPHABETS-2026',
            'scratch_codes' => ['ALPHABETS-2026'],
            'qr_enabled' => true,
            'qr_destination' => 'Application link',
            'language' => 'English'
        ],
        [
            'id' => 3,
            'company_key' => 'selvacompany',
            'num' => '03',
            'name' => '3d image',
            'users_count' => 0,
            'status' => 'Pending',
            'desc' => '3D interactive image visualizer workspace.',
            'app_link' => '',
            'admin_link' => '',
            'btn_label' => 'Open Application',
            'content_editable' => true,
            'purchase_status' => 'Active',
            'scratch_code' => '3DIMAGE-2026',
            'scratch_codes' => ['3DIMAGE-2026'],
            'qr_enabled' => true,
            'qr_destination' => 'Application link',
            'language' => 'English'
        ]
    ];

    private function getJsonDb()
    {
        $path = storage_path('app/mappings.json');
        if (!file_exists($path)) {
            @mkdir(dirname($path), 0777, true);
            file_put_contents($path, json_encode(self::$DEFAULT_APPS, JSON_PRETTY_PRINT));
            return self::$DEFAULT_APPS;
        }
        $data = json_decode(@file_get_contents($path) ?: '[]', true) ?: [];
        if (empty($data)) {
            $data = self::$DEFAULT_APPS;
            file_put_contents($path, json_encode($data, JSON_PRETTY_PRINT));
        }
        return $data;
    }

    private function saveJsonDb(array $data)
    {
        $path = storage_path('app/mappings.json');
        @mkdir(dirname($path), 0777, true);
        file_put_contents($path, json_encode(array_values($data), JSON_PRETTY_PRINT));
    }

    public function index(Request $request)
    {
        $tenantKey = $request->header('X-Tenant-Key') ?: $request->query('tenant');

        try {
            $query = AppMapping::query();
            if ($tenantKey) {
                $query->where('company_key', $tenantKey);
            }

            $apps = $query->get();
            if ($apps->isNotEmpty() || $tenantKey) {
                return response()->json([
                    'success' => true,
                    'data' => $apps
                ]);
            }
        } catch (\Throwable $e) {
            // Fallback to json storage
        }

        $list = $this->getJsonDb();
        if ($tenantKey) {
            $list = array_values(array_filter($list, function ($item) use ($tenantKey) {
                return ($item['company_key'] ?? '') === $tenantKey;
            }));
        }

        return response()->json([
            'success' => true,
            'data' => $list
        ]);
    }

    public function show($id)
    {
        try {
            $app = AppMapping::find($id);
            if ($app) {
                return response()->json([
                    'success' => true,
                    'data' => $app,
                    'codes' => $app->scratch_codes ?: [$app->scratch_code ?: 'APP-2026']
                ]);
            }
        } catch (\Throwable $e) {}

        $list = $this->getJsonDb();
        foreach ($list as $d) {
            if ($d['id'] == $id) {
                return response()->json([
                    'success' => true,
                    'data' => $d,
                    'codes' => $d['scratch_codes'] ?? [$d['scratch_code'] ?? 'APP-2026']
                ]);
            }
        }

        return response()->json(['success' => false, 'error' => 'App not found'], 404);
    }

    public function store(Request $request)
    {
        $tenantKey = $request->header('X-Tenant-Key') ?: $request->input('company_key');
        $name = $request->input('name', 'New App');
        $list = $this->getJsonDb();

        $maxId = 0;
        foreach ($list as $item) {
            if (isset($item['id']) && $item['id'] > $maxId) {
                $maxId = $item['id'];
            }
        }
        $newId = $maxId + 1;
        $num = sprintf('%02d', $newId);
        $scratch = $request->input('scratch_code', 'APP-' . rand(1000, 9999));

        $newApp = [
            'id' => $newId,
            'company_key' => $tenantKey ?: 'selvacompany',
            'num' => $num,
            'name' => $name,
            'users_count' => 0,
            'status' => $request->input('app_link') ? 'Published' : 'Pending',
            'desc' => $request->input('desc', "{$name} workspace"),
            'app_link' => $request->input('app_link', ''),
            'admin_link' => $request->input('admin_link', ''),
            'btn_label' => $request->input('btn_label', 'Open Application'),
            'content_editable' => $request->boolean('content_editable', true),
            'purchase_status' => 'Active',
            'owner' => 'Platform',
            'scratch_code' => $scratch,
            'scratch_codes' => [$scratch],
            'qr_enabled' => $request->boolean('qr_enabled', true),
            'qr_destination' => $request->input('qr_destination', 'Application link'),
            'language' => $request->input('language', 'English'),
            'custom_qr_image' => $request->input('custom_qr_image', '')
        ];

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
    }

    public function update(Request $request, $id)
    {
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
            return response()->json(['success' => false, 'error' => 'App mapping not found'], 404);
        }

        return response()->json(['success' => true, 'data' => $updatedItem]);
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
        $count = max(1, min(500, intval($request->input('count', 10))));
        $list = $this->getJsonDb();
        $target = null;
        $prefix = $request->input('prefix');

        foreach ($list as &$item) {
            if ($item['id'] == $id) {
                $target = &$item;
                break;
            }
        }

        if (!$target) {
            return response()->json(['success' => false, 'error' => 'App mapping not found'], 404);
        }

        if (!$prefix) {
            $prefix = strtoupper($target['company_key'] ?? 'APP') . '-APP' . $target['id'];
        }

        $newCodes = [];
        for ($i = 0; $i < $count; $i++) {
            $hex = strtoupper(substr(bin2hex(random_bytes(2)), 0, 4));
            $num = rand(1000, 9999);
            $newCodes[] = "{$prefix}-{$hex}{$num}";
        }

        $existing = isset($target['scratch_codes']) && is_array($target['scratch_codes']) ? $target['scratch_codes'] : [];
        $merged = array_merge($newCodes, $existing);

        $target['scratch_codes'] = $merged;
        $target['scratch_code'] = $newCodes[0];
        $this->saveJsonDb($list);

        // Also try saving to DB
        try {
            $app = AppMapping::find($id);
            if ($app) {
                $app->scratch_codes = $merged;
                $app->scratch_code = $newCodes[0];
                $app->save();
            }
        } catch (\Throwable $e) {}

        return response()->json([
            'success' => true,
            'count' => count($newCodes),
            'newCodes' => $newCodes,
            'allCodes' => $merged,
            'app' => $target
        ]);
    }
}
