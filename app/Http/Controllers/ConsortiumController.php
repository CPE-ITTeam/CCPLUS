<?php

namespace App\Http\Controllers;

use App\Models\Consortium;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;

class ConsortiumController extends BaseController
{
    protected string $modelClass = Consortium::class;
    protected string $modelLabel = 'Instance';

    public const THEMES = [
        'light'      => 'Classic Blue (Default)',
        'crimson'    => 'Crimson',
        'emerald'    => 'Forest Teal',
        'indigo'     => 'Academic Indigo',
        'plum'       => 'Burgundy Plum',
        'slate'      => 'Warm Charcoal',
        'teal'       => 'Ocean Teal',
        'terracotta' => 'Terracotta',
    ];

    public static function themeRule(): string
    {
        return 'nullable|string|in:' . implode(',', array_keys(self::THEMES));
    }

    public static function themeOptions(): array
    {
        return collect(self::THEMES)
            ->map(fn($name, $id) => ['id' => $id, 'name' => $name])
            ->values()
            ->all();
    }

    private function serverTimeZone(): string
    {
        return \App\Models\GlobalSetting::where('name', 'time_zone')->value('value')
            ?? config('app.timezone', 'UTC');
    }

    private function normalizeFiscalYr($value): ?string
    {
        if (is_null($value) || $value === '') {
            return null;
        }
        if (is_numeric($value) && (int) $value >= 1 && (int) $value <= 12) {
            $value = \Carbon\Carbon::create(null, (int) $value, 1)->format('F');
        }
        $parsed = date_parse((string) $value);
        if ($parsed['error_count'] > 0 || empty($parsed['month'])) {
            return null;
        }
        $monthName = \Carbon\Carbon::create(null, (int) $parsed['month'], 1)->format('F');
        return ($monthName === config('ccplus.fiscalYr')) ? null : $monthName;
    }

    private function hydrateConsortium(
        Consortium $consortium,
        bool $canEdit = false,
        ?string $adminName = null,
        ?string $adminEmail = null
    ): Consortium {
        $defaultLanguage = \App\Models\GlobalSetting::where('name', 'default_locale')->value('value')
            ?? config('ccplus.language', config('app.locale', 'en'));
        $defaultTimeZone = $this->serverTimeZone();
        $globalTimeout   = (int) (\App\Models\GlobalSetting::where('name', 'session_timeout')->value('value') ?: config('session.lifetime', 120));

        if ($adminName !== null) {
            $consortium->admin_name = $adminName;
        }
        if ($adminEmail !== null) {
            $consortium->admin_email = $adminEmail;
        }

        $consortium->fiscalYr          = $consortium->effectiveFiscalYr();
        $consortium->language          = $consortium->language ?: $defaultLanguage;
        $consortium->theme             = $consortium->theme ?: 'light';
        $consortium->time_zone         = $consortium->time_zone ?: $defaultTimeZone;
        $consortium->effective_timeout = $consortium->session_timeout ?: $globalTimeout;
        $consortium->status            = $consortium->is_active ? 'Active' : 'Inactive';
        $consortium->can_edit          = $canEdit;
        $consortium->can_delete        = false;

        return $consortium;
    }

    private function dropTenantDatabase(string $consoDb): void
    {
        try {
            DB::statement("DROP DATABASE IF EXISTS `{$consoDb}`");
        } catch (\Exception $e) {
            Log::warning("Could not drop tenant database [{$consoDb}]: " . $e->getMessage());
        }
    }

    private function cloneTemplateSchema(string $consoDb): ?array
    {
        $tableNames = [];
        foreach (glob(base_path('database/migrations/con_template/*.*')) as $file) {
            $nameBeg = strpos($file, '_create_') + 8;
            if ($nameBeg > 8) {
                $nameEnd = strpos($file, '_table.') - 1;
                $tableNames[] = substr($file, $nameBeg, $nameEnd - $nameBeg + 1);
            }
        }

        $emptyTables = [
            'institutiongroups',
            'sushisettings',
            'harvestlogs',
            'savedreports',
            'failedharvests',
            'alerts',
        ];

        DB::connection('consodb')->statement('SET FOREIGN_KEY_CHECKS=0');

        try {
            foreach ($tableNames as $table) {
                $result = DB::select("SHOW CREATE TABLE ccplus_con_template.{$table}");
                $rawCommand = $result[0]->{'Create Table'} ?? '';
                if (strpos($rawCommand, '`') === false) {
                    return ['msg' => __('users.conso_clone_failed', ['table' => $table]), 'status' => 422];
                }

                $command = preg_replace('/ AUTO_INCREMENT=(\d+)/', '', $rawCommand);
                $dataQuery = "INSERT INTO {$table} SELECT * FROM ccplus_con_template.{$table}";

                if ($table === 'users' || $table === 'institutions') {
                    $dataQuery .= ' WHERE id=1';
                } elseif (in_array($table, $emptyTables, true)) {
                    $dataQuery .= ' WHERE 1=0';
                }

                DB::connection('consodb')->statement($command);
                DB::connection('consodb')->statement($dataQuery);
            }
        } catch (\Exception $e) {
            return [
                'msg'    => __('users.conso_schema_failed', ['table' => $table ?? 'unknown', 'error' => $e->getMessage()]),
                'status' => 422,
            ];
        } finally {
            DB::connection('consodb')->statement('SET FOREIGN_KEY_CHECKS=1');
        }

        return null;
    }

    public function index(Request $request)
    {
        $isServerAdmin = auth()->check() && auth()->user()->isServerAdmin();
        $consortia = Consortium::orderBy('name', 'asc')->get();

        $defaultName  = 'Server Administrator';
        $defaultEmail = config('ccplus.server_admin');

        foreach ($consortia as $consortium) {
            $adminName  = $defaultName;
            $adminEmail = $defaultEmail;
            $tenantDb   = 'ccplus_' . $consortium->ccp_key;

            try {
                $adminUser = DB::table("{$tenantDb}.users as UU")
                    ->join("{$tenantDb}.user_roles as UR", 'UU.id', '=', 'UR.user_id')
                    ->where('UU.inst_id', 1)
                    ->where('UR.role_id', 9)
                    ->orderBy('UU.id', 'asc')
                    ->select('UU.name', 'UU.email')
                    ->first();

                if ($adminUser) {
                    try {
                        $adminName = Crypt::decryptString($adminUser->name);
                    } catch (\Throwable $e) {
                        $adminName = $adminUser->name;
                    }
                    $adminEmail = $adminUser->email;
                }
            } catch (\Exception $e) {
                Log::warning("Could not fetch admin details for tenant database [{$tenantDb}]: " . $e->getMessage());
            }

            $this->hydrateConsortium($consortium, $isServerAdmin, $adminName, $adminEmail);
        }

        $months = collect(range(1, 12))->map(function ($m) {
            $name = \Carbon\Carbon::create(2024, $m, 1)->format('F');
            return ['id' => $name, 'name' => $name];
        })->values()->all();

        $languages = collect(['en', 'de', 'es', 'fi', 'fr', 'hu'])->map(fn($code) => [
            'id'   => $code,
            'name' => strtoupper($code),
        ])->values()->all();

        return response()->json([
            'records' => $consortia,
            'options' => [
                'defaultFiscalYr' => config('ccplus.fiscalYr'),
                'defaultTimeZone' => $this->serverTimeZone(),
                'fiscalYr'        => $months,
                'language'        => $languages,
                'theme'           => self::themeOptions(),
            ],
            'result'  => true,
        ], 200);
    }

    public function store(Request $request)
    {
        $this->validate($request, [
            'ccp_key'            => 'required|max:10|unique:globaldb.consortia,ccp_key',
            'name'               => 'required',
            'email'              => 'required|email',
            'admin_pass'         => 'required',
            'admin_confirm_pass' => 'required|same:admin_pass',
            'language'           => 'nullable|string|max:10',
            'theme'              => self::themeRule(),
            'time_zone'          => 'nullable|timezone',
        ], [
            'ccp_key.unique' => __('validation.duplicate_ccp_key', ['value' => $request->input('ccp_key')]),
        ]);

        $input = $request->all();
        $consoDb = 'ccplus_' . $input['ccp_key'];

        $count = DB::table('information_schema.tables')->where('TABLE_SCHEMA', '=', $consoDb)->count();
        if ($count > 0) {
            return response()->json([
                'errors' => ['ccp_key' => [__('validation.duplicate_ccp_key', ['value' => $input['ccp_key']])]],
            ], 422);
        }

        $serverAdmin = (string) config('ccplus.server_admin');
        $serverAdminPass = (string) config('ccplus.server_admin_pass');
        if ($serverAdmin === '' || $serverAdminPass === '') {
            return $this->respondError(__('users.conso_admin_undefined'));
        }

        $_host = config('database.connections.con_template.host');
        $dbAdminUser = config('database.connections.globaldb.username');
        $dbConsoUser = config('database.connections.consodb.username');

        try {
            DB::statement("CREATE DATABASE `{$consoDb}`");
        } catch (\Exception $dbError) {
            return $this->respondError(__('users.conso_db_create_failed', ['error' => $dbError->getMessage()]), 500);
        }
        DB::purge('consodb');
        config(['database.connections.consodb.database' => $consoDb]);
        session(['ccp_key' => $input['ccp_key']]);
        DB::reconnect('consodb');

        if ($schemaError = $this->cloneTemplateSchema($consoDb)) {
            $this->dropTenantDatabase($consoDb);
            return $this->respondError($schemaError['msg'], $schemaError['status']);
        }

        $exitCode = Artisan::call('db:seed');
        if ($exitCode !== 0) {
            $this->dropTenantDatabase($consoDb);
            return $this->respondError(__('users.conso_seed_failed', ['code' => $exitCode]));
        }

        try {
            DB::statement("GRANT ALL PRIVILEGES ON `{$consoDb}`.* TO '{$dbAdminUser}'@'{$_host}'");
            DB::statement("GRANT SELECT ON `{$consoDb}`.* TO '{$dbConsoUser}'@'{$_host}'");
            DB::statement("GRANT UPDATE ON `{$consoDb}`.users TO '{$dbConsoUser}'@'{$_host}'");
            DB::statement('FLUSH PRIVILEGES');
        } catch (\Exception $grantError) {
            $this->dropTenantDatabase($consoDb);
            return $this->respondError(__('users.conso_grant_failed', ['error' => $grantError->getMessage()]), 500);
        }

        $defaultLanguage = \App\Models\GlobalSetting::where('name', 'default_locale')->value('value')
            ?? config('ccplus.language', config('app.locale', 'en'));
        $defaultTimeZone = $this->serverTimeZone();
        $adminDisplayName = trim((string) ($input['admin_name'] ?? '')) ?: 'CC-Plus Administrator';

        $consortiumData = $request->only('ccp_key', 'name', 'email');
        $consortiumData['admin_name'] = $adminDisplayName;
        $consortiumData['fiscalYr']   = $this->normalizeFiscalYr($input['fiscalYr'] ?? null);
        $consortiumData['language']   = trim((string) ($input['language'] ?? '')) ?: $defaultLanguage;
        $consortiumData['theme']      = trim((string) ($input['theme'] ?? '')) ?: 'light';
        $rawTz = trim((string) ($input['time_zone'] ?? ''));
        $consortiumData['time_zone']  = (strlen($rawTz) > 0 && $rawTz !== $defaultTimeZone) ? $rawTz : null;
        $consortiumData['is_active']  = 1;

        $consortium = Consortium::create($consortiumData);

        DB::table("{$consoDb}.users")->insert([
            [
                'id'        => 2,
                'name'      => Crypt::encryptString($adminDisplayName),
                'password'  => Hash::make($input['admin_pass']),
                'email'     => trim((string) $input['email']),
                'inst_id'   => 1,
                'is_active' => 1,
            ],
        ]);

        DB::table("{$consoDb}.user_roles")->insert(['role_id' => 9, 'user_id' => 2]);

        $this->hydrateConsortium($consortium, true, $adminDisplayName, trim((string) $input['email']));

        return response()->json([
            'result'     => true,
            'record'     => $consortium,
            'consortium' => $consortium,
            'msg'        => __('users.conso_created', ['name' => $consortium->name]),
        ]);
    }

    public function show($id)
    {
        $consortium = Consortium::findOrFail($id);
        return response()->json(['consortium' => $consortium], 200);
    }

    public function update(Request $request, $id)
    {
        $thisUser = auth()->user();
        if (!$thisUser || !$thisUser->isServerAdmin()) {
            return $this->respondError(__('connections.forbidden_request'), 403);
        }

        $this->validate($request, [
            'email'           => 'nullable|email',
            'language'        => 'nullable|string|max:10',
            'theme'           => self::themeRule(),
            'time_zone'       => 'nullable|timezone',
            'session_timeout' => 'nullable|integer|min:15|max:1440',
        ]);

        $consortium = Consortium::findOrFail($id);

        if ($request->has('status') || $request->has('is_active')) {
            $nextActive = $request->has('status')
                ? ($request->input('status') === 'Active' ? 1 : 0)
                : ($request->boolean('is_active') ? 1 : 0);

            if ($nextActive === 0 && (int) $consortium->is_active === 1) {
                $otherActiveCount = Consortium::where('id', '<>', $consortium->id)
                    ->where('is_active', 1)
                    ->count();
                if ($otherActiveCount === 0) {
                    return $this->respondError('At least one consortium must remain active.', 422);
                }
            }
            $consortium->is_active = $nextActive;
        }

        if ($request->filled('name')) {
            $consortium->name = trim((string) $request->input('name'));
        }

        if ($request->filled('email')) {
            $consortium->email = trim((string) $request->input('email'));
        }

        if ($request->has('fiscalYr')) {
            $consortium->fiscalYr = $this->normalizeFiscalYr($request->input('fiscalYr'));
        }

        if ($request->has('language')) {
            $lang = trim((string) $request->input('language'));
            $consortium->language = strlen($lang) > 0 ? $lang : null;
        }

        if ($request->has('theme')) {
            $theme = trim((string) $request->input('theme'));
            $consortium->theme = strlen($theme) > 0 ? $theme : 'light';
        }

        if ($request->has('time_zone')) {
            $tz = trim((string) $request->input('time_zone'));
            $defaultTimeZone = $this->serverTimeZone();
            $consortium->time_zone = (strlen($tz) > 0 && $tz !== $defaultTimeZone) ? $tz : null;
        }

        if ($request->has('session_timeout')) {
            $timeout = $request->input('session_timeout');
            $consortium->session_timeout = ($timeout !== null && $timeout !== '') ? (int) $timeout : null;
        }

        $consortium->save();

        $tenantDb = 'ccplus_' . $consortium->ccp_key;
        $adminName = $request->filled('admin_name')
            ? trim((string) $request->input('admin_name'))
            : null;

        if ($adminName !== null) {
            try {
                DB::table("{$tenantDb}.users")
                    ->where('id', 2)
                    ->update(['name' => Crypt::encryptString($adminName)]);
            } catch (\Exception $e) {
                Log::warning("Could not update admin name for tenant database [{$tenantDb}]: " . $e->getMessage());
            }
        }

        $this->hydrateConsortium($consortium, true, $adminName ?? 'CC-Plus Administrator');

        return response()->json([
            'result' => true,
            'record' => $consortium,
            'msg'    => __('users.conso_updated', ['name' => $consortium->name]),
        ]);
    }

        public function current(Request $request)
    {
        if (!auth()->user() || !auth()->user()->isConsoAdmin()) {
            return $this->respondError(__('users.update_forbidden'), 403);
        }

        $ccpKey = $request->header('X-Tenant') ?: session('ccp_key');
        $consortium = Consortium::where('ccp_key', $ccpKey)->firstOrFail();
        $this->hydrateConsortium($consortium, true);

        $defaultLanguage = \App\Models\GlobalSetting::where('name', 'default_locale')->value('value')
            ?? config('ccplus.language', config('app.locale', 'en'));
        $globalTimeout   = (int) (\App\Models\GlobalSetting::where('name', 'session_timeout')->value('value') ?: config('session.lifetime', 120));

        return response()->json([
            'result'                => true,
            'consortium'            => $consortium,
            'defaultFiscalYr'       => config('ccplus.fiscalYr'),
            'defaultLanguage'       => $defaultLanguage,
            'defaultTimeZone'       => $this->serverTimeZone(),
            'defaultSessionTimeout' => $globalTimeout,
        ], 200);
    }

    public function updateCurrent(Request $request)
    {
        $user = auth()->user();
        if (!$user || !$user->isConsoAdmin()) {
            return $this->respondError(__('users.update_forbidden'), 403);
        }

        $this->validate($request, [
            'name'            => 'required|string|max:255',
            'admin_name'      => 'nullable|string|max:255',
            'email'           => 'required|email|max:255',
            'language'        => 'nullable|string|max:10',
            'theme'           => self::themeRule(),
            'time_zone'       => 'nullable|timezone',
            'session_timeout' => 'nullable|integer|min:15|max:1440',
        ]);

        $ccpKey = $request->header('X-Tenant') ?: session('ccp_key');
        $consortium = Consortium::where('ccp_key', $ccpKey)->firstOrFail();

        $consortium->name  = trim((string) $request->input('name'));
        $consortium->email = trim((string) $request->input('email'));

        if ($request->has('admin_name')) {
            $consortium->admin_name = trim((string) $request->input('admin_name')) ?: null;
        }

        if ($request->has('fiscalYr')) {
            $consortium->fiscalYr = $this->normalizeFiscalYr($request->input('fiscalYr'));
        }

        if ($request->has('language')) {
            $lang = trim((string) $request->input('language'));
            $consortium->language = strlen($lang) > 0 ? $lang : null;
        }

        if ($request->has('theme')) {
            $theme = trim((string) $request->input('theme'));
            $consortium->theme = strlen($theme) > 0 ? $theme : 'light';
        }

        if ($request->has('time_zone')) {
            $tz = trim((string) $request->input('time_zone'));
            $defaultTimeZone = $this->serverTimeZone();
            $consortium->time_zone = (strlen($tz) > 0 && $tz !== $defaultTimeZone) ? $tz : null;
        }

        if ($request->has('session_timeout')) {
            $timeout = $request->input('session_timeout');
            $consortium->session_timeout = ($timeout !== null && $timeout !== '') ? (int) $timeout : null;
        }

        if ($user->isServerAdmin() && $request->has('status')) {
            $consortium->is_active = ($request->input('status') === 'Active' || $request->input('status') === true || $request->input('status') == 1) ? 1 : 0;
        }

        $consortium->save();
        $this->hydrateConsortium($consortium, $user->isServerAdmin());

        return response()->json([
            'result'     => true,
            'consortium' => $consortium,
            'msg'        => __('users.conso_updated', ['name' => $consortium->name]),
        ], 200);
    }

    public function bulk(Request $request)
    {
        $thisUser = auth()->user();
        if (!$thisUser || !$thisUser->isServerAdmin()) {
            return $this->respondError(__('connections.forbidden_request'), 403);
        }

        $action = trim((string) $request->input('action', ''));
        $ids = array_values(array_unique(array_map('intval', (array) $request->input('ids', []))));
        if (empty($ids)) {
            return $this->respondError('No consortia selected.', 422);
        }

        if ($action === 'Set Active') {
            Consortium::whereIn('id', $ids)->update(['is_active' => 1]);
            return response()->json([
                'result'      => true,
                'affectedIds' => $ids,
                'msg'         => count($ids) . ' consortium(s) set to Active.',
            ]);
        }

        if ($action === 'Set Inactive') {
            $remainingActive = Consortium::whereNotIn('id', $ids)
                ->where('is_active', 1)
                ->count();
            if ($remainingActive === 0) {
                return $this->respondError('At least one consortium must remain active.', 422);
            }

            Consortium::whereIn('id', $ids)->update(['is_active' => 0]);
            return response()->json([
                'result'      => true,
                'affectedIds' => $ids,
                'msg'         => count($ids) . ' consortium(s) set to Inactive.',
            ]);
        }

        if ($action === 'Delete') {
            $remainingActive = Consortium::whereNotIn('id', $ids)
                ->where('is_active', 1)
                ->count();
            if ($remainingActive === 0) {
                return $this->respondError('At least one active consortium must remain.', 422);
            }

            Consortium::whereIn('id', $ids)->delete();
            return response()->json([
                'result'      => true,
                'affectedIds' => $ids,
                'msg'         => count($ids) . ' consortium(s) deleted.',
            ]);
        }

        return $this->respondError('Unsupported bulk action.', 422);
    }
}
