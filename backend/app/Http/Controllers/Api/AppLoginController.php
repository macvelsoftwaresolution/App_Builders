<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppMapping;
use App\Models\Company;
use App\Models\TenantUser;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Sign-in for the people who use the apps (Eluthukkal app, Alphabets app, ...).
 *
 * The reader types the scratch code from their book plus their name and email.
 * The code tells us the app and the company, so the reader is added to THAT company's
 * users (source = App) and shows up on the company's Users page with their last login.
 * A code belongs to the first person who uses it.
 */
class AppLoginController extends Controller
{
    public function login(Request $request)
    {
        $data = $request->validate([
            'scratch_code' => 'required|string|max:100',
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255',
            'phone' => 'nullable|string|max:30',
        ]);

        $code = strtoupper(trim($data['scratch_code']));
        $email = mb_strtolower(trim($data['email']));

        $app = AppMapping::whereJsonContains('scratch_codes', $code)->first()
            ?? AppMapping::where('scratch_code', $code)->first();
        if (!$app) {
            return $this->fail('This scratch code is not valid. Please check the code printed in your book.', 404);
        }

        $company = Company::where('key', $app->company_key)->first();
        if (!$company || ($company->approval ?? 'Approved') !== 'Approved') {
            return $this->fail('This app is not available right now. Please contact the publisher.', 403);
        }

        $result = DB::transaction(function () use ($app, $company, $code, $email, $data, $request) {
            $user = TenantUser::where('company_key', $company->key)
                ->whereRaw('lower(email) = ?', [$email])
                ->lockForUpdate()
                ->first();

            $redemption = DB::table('code_redemptions')->where('code', $code)->lockForUpdate()->first();
            if ($redemption && (!$user || $redemption->tenant_user_id !== $user->id)) {
                return [409, 'This scratch code was already used by another person. If your book is damaged or the code does not work, use Contact Help.'];
            }

            if ($user && $user->status === 'Suspended') {
                return [403, 'Your account is suspended. Please contact the publisher.'];
            }

            if (!$user) {
                $user = TenantUser::create([
                    'id' => TenantUser::nextId(),
                    'company_key' => $company->key,
                    'name' => trim($data['name']),
                    'email' => $email,
                    'phone' => $data['phone'] ?? null,
                    'role' => 'App user',
                    'app_access' => $app->name,
                    'status' => 'Active',
                    'source' => 'App',
                ]);
            } else {
                // Add this app to the user's access list if it is new for them.
                $apps = array_filter(array_map('trim', explode(',', (string) $user->app_access)));
                if (!in_array($app->name, $apps, true)) {
                    $apps[] = $app->name;
                    $user->app_access = implode(', ', $apps);
                }
                if ($user->status === 'Invited') {
                    $user->status = 'Active'; // first sign-in accepts the invite
                }
                if (!$user->phone && !empty($data['phone'])) {
                    $user->phone = $data['phone'];
                }
            }

            if (!$redemption) {
                DB::table('code_redemptions')->insert([
                    'code' => $code,
                    'mapping_id' => $app->id,
                    'company_key' => $company->key,
                    'tenant_user_id' => $user->id,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            $user->last_login_at = now();
            $user->last_app = $app->name;
            $user->login_count = ($user->login_count ?? 0) + 1;
            $user->save();

            DB::table('app_logins')->insert([
                'tenant_user_id' => $user->id,
                'company_key' => $company->key,
                'mapping_id' => $app->id,
                'app_name' => $app->name,
                'ip' => $request->ip(),
                'user_agent' => substr((string) $request->userAgent(), 0, 255),
                'created_at' => now(),
            ]);

            return [200, $user];
        });

        [$status, $payload] = $result;
        if ($status !== 200) {
            return $this->fail($payload, $status);
        }

        return response()->json([
            'success' => true,
            'user' => $payload->only(['id', 'name', 'email']),
            'company' => ['key' => $company->key, 'name' => $company->name],
            'app' => ['id' => $app->id, 'name' => $app->name, 'app_link' => $app->app_link],
        ]);
    }

    private function fail(string $message, int $status)
    {
        return response()->json(['success' => false, 'error' => $message], $status);
    }
}
