<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Company;
use App\Models\AppMapping;

class MappingController extends Controller
{
    private static $DEFAULT_APPS = [
        [
            'id' => 1,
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

    public function index(Request $request)
    {
        try {
            $tenantKey = $request->header('X-Tenant-Key') ?: $request->query('tenant');
            $query = AppMapping::query();
            if ($tenantKey) {
                $query->where('company_key', $tenantKey);
            }

            $apps = $query->get();
            if ($apps->isNotEmpty()) {
                return response()->json([
                    'success' => true,
                    'data' => $apps
                ]);
            }
        } catch (\Throwable $e) {
            // Fallback to defaults
        }

        return response()->json([
            'success' => true,
            'data' => self::$DEFAULT_APPS
        ]);
    }

    public function show($id)
    {
        $app = AppMapping::find($id);
        if (!$app) {
            $match = null;
            foreach (self::$DEFAULT_APPS as $d) {
                if ($d['id'] == $id) { $match = $d; break; }
            }
            if ($match) {
                return response()->json(['success' => true, 'data' => $match, 'codes' => $match['scratch_codes']]);
            }
            return response()->json(['success' => false, 'error' => 'App not found'], 404);
        }

        return response()->json([
            'success' => true,
            'data' => $app,
            'codes' => $app->scratch_codes ?: [$app->scratch_code ?: 'APP-2026']
        ]);
    }

    public function store(Request $request)
    {
        $tenantKey = $request->header('X-Tenant-Key') ?: $request->input('company_key');
        $company = $tenantKey ? Company::where('key', $tenantKey)->first() : Company::first();

        $name = $request->input('name', 'New App');
        $num = sprintf('%02d', AppMapping::count() + 1);

        $app = AppMapping::create([
            'company_key' => $company ? $company->key : 'default',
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
            'owner' => $company ? $company->name : 'Platform',
            'scratch_code' => $request->input('scratch_code', 'APP-' . rand(1000, 9999)),
            'scratch_codes' => [$request->input('scratch_code', 'APP-' . rand(1000, 9999))],
            'qr_enabled' => $request->boolean('qr_enabled', true),
            'qr_destination' => $request->input('qr_destination', 'Application link'),
            'language' => $request->input('language', 'English')
        ]);

        return response()->json(['success' => true, 'data' => $app], 201);
    }

    public function update(Request $request, $id)
    {
        $app = AppMapping::find($id);
        if (!$app) {
            return response()->json(['success' => false, 'error' => 'App mapping not found'], 404);
        }

        $app->update($request->only([
            'name', 'app_link', 'admin_link', 'btn_label', 'content_editable',
            'purchase_status', 'language', 'qr_enabled', 'qr_destination'
        ]));

        if ($app->app_link && $app->status === 'Pending') {
            $app->status = 'Published';
            $app->save();
        }

        return response()->json(['success' => true, 'data' => $app]);
    }

    public function generateCodes(Request $request, $id)
    {
        $app = AppMapping::find($id);
        if (!$app) {
            return response()->json(['success' => false, 'error' => 'App mapping not found'], 404);
        }

        $count = max(1, min(500, intval($request->input('count', 10))));
        $prefix = $request->input('prefix') ?: (strtoupper($app->company_key ?: 'APP') . '-APP' . $app->id);

        $newCodes = [];
        for ($i = 0; $i < $count; $i++) {
            $hex = strtoupper(substr(bin2hex(random_bytes(2)), 0, 4));
            $num = rand(1000, 9999);
            $newCodes[] = "{$prefix}-{$hex}{$num}";
        }

        $existing = is_array($app->scratch_codes) ? $app->scratch_codes : [];
        $merged = array_merge($newCodes, $existing);

        $app->scratch_codes = $merged;
        $app->scratch_code = $newCodes[0];
        $app->save();

        return response()->json([
            'success' => true,
            'count' => count($newCodes),
            'newCodes' => $newCodes,
            'allCodes' => $merged,
            'app' => $app
        ]);
    }
}
