<?php

namespace App\Services;

use App\Models\AppMapping;
use App\Models\TenantUser;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Brings the users of an app (Eluthukkal app, Alphabets app, ...) into the company that owns it.
 *
 * Each app has its own backend and database. The app mapping stores that backend's API url and
 * integration key; we read GET {api_url}/integration/users and add every learner to the company's
 * tenant_users (source = App), so they show on the company admin's Users page.
 *
 * - A person who uses two apps with the same email is one company user with both apps in app_access.
 * - app_user_links remembers which app user is which company user, so a sync can run any number of times.
 * - A user the company admin deleted is not brought back.
 */
class AppUserSync
{
    private const PAGE_SIZE = 500;
    private const MAX_PAGES = 200; // 100,000 users per app, a guard against a broken API looping forever

    /** @return array{total:int, created:int, linked:int, updated:int, skipped:int} */
    public function sync(AppMapping $app): array
    {
        if (!$app->api_url || !$app->api_key) {
            throw new RuntimeException('Set the app API URL and integration key first.');
        }

        $lock = Cache::lock("app-user-sync:{$app->id}", 600);
        if (!$lock->get()) {
            throw new RuntimeException('A sync for this app is already running.');
        }

        try {
            $stats = $this->run($app);
            $app->forceFill([
                'last_synced_at' => now(),
                'last_sync_error' => null,
                'users_count' => DB::table('app_user_links')->where('mapping_id', $app->id)->count(),
            ])->save();

            return $stats;
        } catch (\Throwable $e) {
            $app->forceFill(['last_sync_error' => mb_substr($e->getMessage(), 0, 500)])->save();
            throw $e;
        } finally {
            $lock->release();
        }
    }

    private function run(AppMapping $app): array
    {
        $stats = ['total' => 0, 'created' => 0, 'linked' => 0, 'updated' => 0, 'skipped' => 0];
        $base = rtrim($app->api_url, '/');

        for ($page = 0, $offset = 0; $page < self::MAX_PAGES; $page++) {
            $response = Http::acceptJson()
                ->withHeaders(['X-Integration-Key' => $app->api_key])
                ->timeout(20)
                ->retry(2, 500, throw: false)
                ->get("{$base}/integration/users", ['limit' => self::PAGE_SIZE, 'offset' => $offset]);

            if (!$response->successful()) {
                $msg = $response->json('message') ?: "HTTP {$response->status()}";
                throw new RuntimeException("{$app->name} API: {$msg}");
            }

            $users = $response->json('data.users');
            if (!is_array($users)) {
                throw new RuntimeException("{$app->name} API: unexpected response (no data.users).");
            }

            foreach ($users as $external) {
                if (!is_array($external) || empty($external['id'])) {
                    continue;
                }
                $stats['total']++;
                $stats[$this->syncOne($app, $external)]++;
            }

            if (count($users) < self::PAGE_SIZE) {
                break;
            }
            $offset += count($users);
        }

        return $stats;
    }

    /** @return string which counter to bump: created | linked | updated | skipped */
    private function syncOne(AppMapping $app, array $external): string
    {
        return DB::transaction(function () use ($app, $external) {
            $externalId = mb_substr((string) $external['id'], 0, 128);
            $email = isset($external['email']) && $external['email'] !== null
                ? mb_strtolower(trim((string) $external['email']))
                : '';

            $link = DB::table('app_user_links')
                ->where('mapping_id', $app->id)
                ->where('external_id', $externalId)
                ->lockForUpdate()
                ->first();

            if ($link) {
                $user = TenantUser::where('company_key', $app->company_key)->find($link->tenant_user_id);
                if (!$user) {
                    return 'skipped'; // deleted by the company admin; keep it deleted
                }

                return $this->addApp($user, $app->name) ? 'updated' : 'skipped';
            }

            // Same person already known to the company (from another app or added by the admin)?
            $user = $email !== ''
                ? TenantUser::where('company_key', $app->company_key)
                    ->whereRaw('lower(email) = ?', [$email])
                    ->lockForUpdate()
                    ->first()
                : null;

            $result = 'linked';
            if ($user) {
                $this->addApp($user, $app->name);
            } else {
                $name = trim((string) ($external['name'] ?? '')) ?: ($email ?: 'App user');
                $user = TenantUser::create([
                    'id' => TenantUser::nextId(),
                    'company_key' => $app->company_key,
                    'name' => mb_substr($name, 0, 255),
                    'email' => $email,
                    'role' => 'App user',
                    'app_access' => $app->name,
                    'status' => ($external['is_active'] ?? true) ? 'Active' : 'Suspended',
                    'source' => 'App',
                    'notes' => "Joined {$app->name}" . (!empty($external['created_at'])
                        ? ' on ' . substr((string) $external['created_at'], 0, 10) : ''),
                ]);
                $result = 'created';
            }

            DB::table('app_user_links')->insert([
                'mapping_id' => $app->id,
                'external_id' => $externalId,
                'company_key' => $app->company_key,
                'tenant_user_id' => $user->id,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return $result;
        });
    }

    /** Adds the app to the user's comma-separated app_access. Returns true if it changed. */
    private function addApp(TenantUser $user, string $appName): bool
    {
        $apps = array_values(array_filter(array_map('trim', explode(',', (string) $user->app_access))));
        if (in_array($appName, $apps, true)) {
            return false;
        }
        $apps[] = $appName;
        $user->app_access = implode(', ', $apps);
        $user->save();

        return true;
    }
}
