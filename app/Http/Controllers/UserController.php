<?php

namespace App\Http\Controllers;

use App\Models\Consortium;
use App\Models\Institution;
use App\Models\InstitutionGroup;
use App\Models\Role;
use App\Models\User;
use App\Models\UserRole;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Mail;

class UserController extends BaseController
{
    protected string $modelClass = User::class;
    protected string $modelLabel = 'User';

    /**
     * Return listing of the resource.
     */
    public function index(Request $request)
    {
        $thisUser = auth()->user();
        if (!$thisUser->isAdmin()) {
            return $this->respondError(__('users.forbidden_request'));
        }

        $data = [];
        $limit_to_insts = [];
        $server_admin = config('ccplus.server_admin');
        $defaults = $this->consortiumDefaults($request);
        $defaultFiscalYr = $defaults['fiscalYr'];
        $defaultLanguage = $defaults['language'];
        $defaultTheme    = $defaults['theme'];
        $defaultTimeZone = $defaults['time_zone'];

        $filter_options = [
            'statuses' => ['ALL', 'Active', 'Inactive'],
            'roles'    => Role::where('name', '<>', 'ServerAdmin')->get(['id', 'name'])->toArray(),
        ];

        if (!$thisUser->isConsoAdmin()) {
            $limit_to_insts = array_filter(array_map('intval', (array) $thisUser->adminInsts()));
        }

        $user_data = User::with('roles', 'institution:id,name')
            ->when(count($limit_to_insts) > 0, fn($qry) => $qry->whereIn('inst_id', $limit_to_insts))
            ->where('email', '<>', $server_admin)
            ->orderBy('name', 'ASC')
            ->get();

        foreach ($user_data as $rec) {
            $inst_roles = [];
            $group_roles = [];
            foreach ($rec->allRoles() as $r) {
                $_name = preg_replace('/ /', '', $r['name']);
                if (!is_null($r['inst_id'])) {
                    $inst_roles[] = $_name . ':' . $r['inst_id'];
                }
                if (!is_null($r['group_id'])) {
                    $group_roles[] = $_name . ':' . $r['group_id'];
                }
            }

            $data[] = [
                'id'          => $rec->id,
                'email'       => $rec->email,
                'name'        => $rec->name,
                'inst_id'     => $rec->inst_id,
                'institution' => $rec->institution,
                'password'    => '',
                'phone'       => $rec->phone,
                'last_login'  => $rec->last_login,
                'status'      => $rec->is_active ? 'Active' : 'Inactive',
                'user_role'   => $rec->fullRoleName(),
                'uroles'      => $rec->fullRoleName(),
                'inst_roles'  => $inst_roles,
                'group_roles' => $group_roles,
                'fiscalYr'    => $rec->fiscalYr ?: $defaultFiscalYr,
                'language'    => $rec->language ?: $defaultLanguage,
                'theme'       => $rec->theme ?: $defaultTheme,
                'time_zone'   => $rec->time_zone ?: $defaultTimeZone,
                'can_edit'    => $rec->canManage(),
                'can_delete'  => $rec->canManage(),
            ];
        }

        $filter_options['uroles'] = [];
        $all_roles = Role::where('id', '<=', $thisUser->maxRole())
            ->orderBy('id', 'DESC')
            ->where('name', '<>', 'ServerAdmin')
            ->get(['name', 'id'])
            ->toArray();

        foreach ($all_roles as $r) {
            if ($r['name'] === 'Admin' && $thisUser->isConsoAdmin()) {
                $filter_options['uroles'][] = 'Consortium Admin';
            }
            if ($r['name'] === 'Viewer' && $thisUser->isConsoAdmin()) {
                $filter_options['uroles'][] = 'Consortium Viewer';
            }
            $filter_options['uroles'][] = $r['name'];
        }

        $instIds = $user_data->pluck('inst_id')->toArray();
        $filter_options['institutions'] = $thisUser->isConsoAdmin()
            ? Institution::orderBy('name', 'ASC')->get(['id', 'name'])->toArray()
            : Institution::orderBy('name', 'ASC')->whereIn('id', $instIds)->get(['id', 'name'])->toArray();

        $filter_options['defaultFiscalYr'] = $defaultFiscalYr;
        $filter_options['defaultLanguage'] = $defaultLanguage;
        $filter_options['defaultTheme']    = $defaultTheme;
        $filter_options['defaultTimeZone'] = $defaultTimeZone;

        return response()->json(['records' => $data, 'options' => $filter_options, 'result' => true], 200);
    }

    /**
     * Settings method to return user settings for profile page.
     */
    public function settings(User $user)
    {
        $thisUser = auth()->user();
        if ($thisUser->id != $user->id && !$user->canManage()) {
            return $this->respondError(__('users.forbidden_request'));
        }

        $user->load(
            'roles',
            'institution',
            'institution.institutionType',
            'institution.institutionGroups:id,name'
        );

        $data = $user->toArray();
        $data['inst_name'] = $user->institution?->name;

        // Keep personal overrides null when inherited
        $data['fiscalYr']        = $user->fiscalYr ?: null;
        $data['language']        = $user->language ?: null;
        $data['theme']           = $user->theme ?: null;
        $data['time_zone']       = $user->time_zone ?: null;
        $data['session_timeout'] = $user->session_timeout ?: null;

        if ($user->institution) {
            $inst = $user->institution;
            $data['institution'] = [
                'id'           => $inst->id,
                'name'         => $inst->name,
                'local_id'     => $inst->local_id,
                'fte'          => $inst->fte,
                'notes'        => $inst->notes,
                'is_active'    => $inst->is_active,
                'status'       => $inst->is_active ? 'Active' : 'Inactive',
                'type_id'      => $inst->type_id,
                'type'         => $inst->institutionType ? $inst->institutionType->name : '(Not classified)',
                'groups'       => $inst->institutionGroups->map(fn($g) => ['id' => $g->id, 'name' => $g->name]),
                'group_string' => $inst->institutionGroups->pluck('name')->implode(', '),
            ];
        }

        $token = $user->tokens()->where('name', 'PAT_User_' . $user->id)->first();
        $data['access_token'] = $token ? Crypt::decryptString($user->enc_api_token) : null;
        $data['token_expires'] = $token ? $token->expires_at : null;

        $ccpKey = request()->header('X-Tenant') ?: session('ccp_key');
        $conso = \App\Models\Consortium::where('ccp_key', $ccpKey)->first();

        $defaults = $this->consortiumDefaults();
        $inheritedFy    = $defaults['fiscalYr'];
        $inheritedLang  = $defaults['language'];
        $inheritedTheme = $defaults['theme'];
        $inheritedTimeZone = $defaults['time_zone'];
        $globalTimeout = (int) (\App\Models\GlobalSetting::where('name', 'session_timeout')->value('value') ?: config('session.lifetime', 120));
        $inheritedTimeout = (int) ($conso?->session_timeout ?: $globalTimeout);

        return response()->json([
            'records'               => $data,
            'defaultFiscalYr'       => $inheritedFy,
            'defaultLanguage'       => $inheritedLang,
            'defaultTheme'          => $inheritedTheme,
            'defaultTimeZone'       => $inheritedTimeZone,
            'defaultSessionTimeout' => $inheritedTimeout,
            'options'               => [],
            'result'                => true,
        ], 200);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $thisUser = auth()->user();
        if (!$thisUser->isAdmin()) {
            return $this->respondError(__('users.operation_forbidden'));
        }

        $this->validate($request, [
            'name'      => 'required',
            'email'     => 'required|email',
            'password'  => 'required|same:confirm_pass',
            'inst_id'   => 'required',
            'theme'     => ConsortiumController::themeRule(),
            'time_zone' => 'nullable|timezone',
        ]);

        $input = $request->all();
        if ($thisUser->inst_id != $input['inst_id'] && !$thisUser->isConsoAdmin()) {
            return $this->respondError(__('users.operation_forbidden'));
        }

        if (User::where('email', $input['email'])->exists()) {
            return $this->respondError(__('users.email_exists'));
        }

        $input['is_active'] = (isset($input['status']) && $input['status'] === 'Active') ? 1 : 0;

        $defaults = $this->consortiumDefaults($request);
        $defaultFiscalYr = $defaults['fiscalYr'];
        if (array_key_exists('fiscalYr', $input)) {
            $input['fiscalYr'] = $this->normalizeFiscalYr($input['fiscalYr'], $defaultFiscalYr);
        }
        if (array_key_exists('language', $input)) {
            $lang = trim((string) $input['language']);
            $input['language'] = (strlen($lang) > 0 && $lang !== $defaults['language']) ? $lang : null;
        }
        if (array_key_exists('theme', $input)) {
            $theme = trim((string) $input['theme']);
            $input['theme'] = (strlen($theme) > 0 && $theme !== $defaults['theme']) ? $theme : null;
        }
        if (array_key_exists('time_zone', $input)) {
            $tz = trim((string) $input['time_zone']);
            $input['time_zone'] = (strlen($tz) > 0 && $tz !== $defaults['time_zone']) ? $tz : null;
        }

        // Extract role selection before User::create()
        $rawUroles = $input['uroles'] ?? null;
        $rawRoles  = $input['roles'] ?? null;
        $plainPassword = $input['password'];
        $userData = Arr::except($input, ['confirm_pass', 'status', 'roles', 'uroles', 'institutions', 'inst_roles', 'group_roles']);

        $user = User::create($userData);

        // Assign requested role(s) from uroles/roles, defaulting to Viewer if none specified
        $all_roles = Role::orderBy('id', 'ASC')->get(['name', 'id']);
        $new_roles = [];

        if (is_array($rawRoles) && count($rawRoles) > 0) {
            $new_roles = $rawRoles;
        } elseif (!empty($rawUroles) && $rawUroles !== 'None') {
            $items = is_array($rawUroles) ? $rawUroles : [$rawUroles];
            foreach ($items as $rawRole) {
                $matched = null;
                $roleInstId = (int) $user->inst_id;

                if (is_numeric($rawRole)) {
                    $matched = $all_roles->firstWhere('id', (int) $rawRole);
                } elseif (is_string($rawRole)) {
                    $clean = trim($rawRole);
                    if ($clean === 'Consortium Admin') {
                        $matched = $all_roles->firstWhere('name', 'Admin');
                        $roleInstId = 1;
                    } else {
                        $matched = $all_roles->firstWhere('name', $clean);
                    }
                } elseif (is_array($rawRole)) {
                    $new_roles[] = $rawRole;
                    continue;
                }

                if ($matched) {
                    $new_roles[] = [
                        'role_id' => $matched->id,
                        'name'    => $matched->name,
                        'inst_id' => $roleInstId,
                    ];
                }
            }
        }

        if (empty($new_roles)) {
            $viewerRole = $all_roles->firstWhere('name', 'Viewer');
            if ($viewerRole) {
                $new_roles[] = [
                    'role_id' => $viewerRole->id,
                    'name'    => $viewerRole->name,
                    'inst_id' => (int) $user->inst_id,
                ];
            }
        }

        foreach ($new_roles as $r_new) {
            $roleId = $r_new['role_id'] ?? $r_new['id'] ?? $r_new['role']['id'] ?? null;
            $roleInstId = $r_new['inst_id'] ?? (int) $user->inst_id;
            $roleGroupId = $r_new['group_id'] ?? null;

            if (!$roleId || $thisUser->maxRole($roleInstId) < $roleId) {
                continue;
            }

            try {
                UserRole::create([
                    'user_id'  => $user->id,
                    'inst_id'  => $roleInstId,
                    'group_id' => $roleGroupId,
                    'role_id'  => $roleId,
                ]);
            } catch (\Exception $e) {
                return $this->respondError(__('users.role_db_error', ['error' => $e->getMessage()]));
            }
        }

        $user->load(['institution:id,name', 'roles']);

        $consortia = Consortium::where('is_active', 1)->get();
        $con_name = '';
        if ($consortia->count() > 1) {
            $current = $consortia->where('ccp_key', $request->header('X-Tenant'))->first();
            $con_name = $current ? $current->name : '';
        }

        try {
            Mail::to($user->email)->send(new \App\Mail\NewUser($con_name, [
                'name'     => $user->name,
                'password' => $plainPassword,
            ]));
        } catch (\Throwable $e) {
            // Fail silently if mail transport is not configured
        }

        $new_user = [
            'id'          => $user->id,
            'email'       => $user->email,
            'name'        => $user->name,
            'inst_id'     => $user->inst_id,
            'institution' => $user->institution,
            'last_login'  => null,
            'status'      => $user->is_active ? 'Active' : 'Inactive',
            'user_role'   => $user->fullRoleName(),
            'uroles'      => $user->fullRoleName(),
            'fiscalYr'    => $user->fiscalYr ?: $defaultFiscalYr,
            'language'    => $user->language ?: $defaults['language'],
            'theme'       => $user->theme ?: $defaults['theme'],
            'time_zone'   => $user->time_zone ?: $defaults['time_zone'],
            'can_edit'    => true,
            'can_delete'  => true,
        ];

        return $this->respondSuccess(__('users.created'), $new_user);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, $id)
    {
        $user = User::findOrFail($id);
        $thisUser = auth()->user();
        $isSelf = ($thisUser->id === $user->id);

        if (
            (!$isSelf && !$user->canManage()) ||
            (!$isSelf && $user->isServerAdmin() && $user->email === config('ccplus.server_admin'))
        ) {
            return $this->respondError(__('users.update_forbidden'));
        }

        $fields = [
            'theme'           => ConsortiumController::themeRule(),
            'time_zone'       => 'nullable|timezone',
            'session_timeout' => 'nullable|integer|min:15|max:1440',
        ];

        if (!empty($request->password)) {
            $fields['password'] = 'same:confirm_pass';
        }
        if (isset($request->email) && $request->email !== 'Administrator') {
            $fields['email'] = 'email|unique:consodb.users,email,' . $user->id;
        }
        $this->validate($request, $fields);

        $input = $request->all();
        if (empty($input['password'])) {
            $input = Arr::except($input, ['password']);
        }
        $input = Arr::except($input, ['confirm_pass']);

        // Normalize fiscalYr, language, theme, time_zone, and session_timeout (null = inherit nearest default)
        $defaults = $this->consortiumDefaults($request);
        $defaultFiscalYr = $defaults['fiscalYr'];
        if (array_key_exists('fiscalYr', $input)) {
            $input['fiscalYr'] = $this->normalizeFiscalYr($input['fiscalYr'], $defaultFiscalYr);
        }
        if (array_key_exists('language', $input)) {
            $lang = trim((string) $input['language']);
            $input['language'] = (strlen($lang) > 0 && $lang !== $defaults['language']) ? $lang : null;
        }
        if (array_key_exists('theme', $input)) {
            $theme = trim((string) $input['theme']);
            $input['theme'] = (strlen($theme) > 0 && $theme !== $defaults['theme']) ? $theme : null;
        }
        if (array_key_exists('time_zone', $input)) {
            $tz = trim((string) $input['time_zone']);
            $input['time_zone'] = (strlen($tz) > 0 && $tz !== $defaults['time_zone']) ? $tz : null;
        }
        if (array_key_exists('session_timeout', $input)) {
            $timeout = $input['session_timeout'];
            $input['session_timeout'] = ($timeout !== null && $timeout !== '') ? (int) $timeout : null;
        }

        // Non-admins updating their own profile may only edit personal fields & preferences
        if (!$thisUser->isAdmin()) {
            $userData = array_intersect_key($input, array_flip([
                'name',
                'email',
                'phone',
                'password',
                'fiscalYr',
                'language',
                'theme',
                'time_zone',
                'session_timeout',
            ]));
            $user->update($userData);
            $user->load(['institution:id,name', 'roles']);

            $updated_user = $user->toArray();
            $updated_user['inst_name']       = $user->institution?->name;
            $updated_user['fiscalYr']        = $user->fiscalYr ?: $defaultFiscalYr;
            $updated_user['language']        = $user->language;
            $updated_user['theme']           = $user->theme;
            $updated_user['time_zone']       = $user->time_zone;
            $updated_user['session_timeout'] = $user->session_timeout;

            return $this->respondSuccess(__('users.updated'), $updated_user);
        }

        if (isset($input['status'])) {
            $input['is_active'] = ($input['status'] === 'Active') ? 1 : 0;
        }

        $targetInstId = $input['inst_id'] ?? $user->inst_id;
        if (
            !$thisUser->isConsoAdmin() &&
            (!$thisUser->hasRole('Admin', $user->inst_id) || !$thisUser->hasRole('Admin', $targetInstId))
        ) {
            return $this->respondError(__('users.update_forbidden'));
        }

        // Prevent admins from accidentally altering their own roles, home institution, or active status
        if ($isSelf) {
            unset($input['inst_id'], $input['roles'], $input['uroles'], $input['status'], $input['is_active']);
        }

        $all_roles = Role::orderBy('id', 'ASC')->get(['name', 'id']);
        $new_roles = null;

        if (isset($input['roles'])) {
            $new_roles = $input['roles'];
        } elseif (array_key_exists('uroles', $input) && $input['uroles'] === 'None') {
            $new_roles = [];
        } elseif (!empty($input['uroles'])) {
            $rawRoles = is_array($input['uroles']) ? $input['uroles'] : [$input['uroles']];

            $new_roles = [];
            foreach ($rawRoles as $rawRole) {
                $matched = null;
                $roleInstId = (int) $targetInstId;

                if (is_numeric($rawRole)) {
                    $matched = $all_roles->firstWhere('id', (int) $rawRole);
                } elseif (is_string($rawRole)) {
                    $clean = trim($rawRole);
                    if ($clean === 'Consortium Admin') {
                        $matched = $all_roles->firstWhere('name', 'Admin');
                        $roleInstId = 1;
                    } else {
                        $matched = $all_roles->firstWhere('name', $clean);
                    }
                } elseif (is_array($rawRole)) {
                    $new_roles[] = $rawRole;
                    continue;
                }

                if ($matched) {
                    $new_roles[] = [
                        'role_id' => $matched->id,
                        'name'    => $matched->name,
                        'inst_id' => $roleInstId,
                    ];
                }
            }
        }

        if ($new_roles !== null) {
            $current_user_roles = UserRole::where('user_id', $user->id)->get();

            $skipped_insts = [];
            foreach ($new_roles as $r_new) {
                $roleId = $r_new['role_id'] ?? $r_new['id'] ?? $r_new['role']['id'] ?? null;
                $roleInstId = $r_new['inst_id'] ?? (int) $targetInstId;
                $roleGroupId = $r_new['group_id'] ?? null;
                $roleName = $r_new['name'] ?? $r_new['role']['name'] ?? $all_roles->where('id', $roleId)->value('name');

                if (!$roleId || !$roleName) {
                    continue;
                }

                if ($thisUser->maxRole($roleInstId) < $roleId) {
                    $skipped_insts[] = $roleInstId;
                    continue;
                }
                if (!$user->hasRole($roleName, $roleInstId)) {
                    UserRole::create([
                        'user_id'  => $user->id,
                        'inst_id'  => $roleInstId,
                        'group_id' => $roleGroupId,
                        'role_id'  => $roleId,
                    ]);
                }
            }
            foreach ($current_user_roles as $role) {
                $stillPresent = collect($new_roles)->first(function ($r) use ($role, $targetInstId) {
                    $rId = $r['role_id'] ?? $r['id'] ?? $r['role']['id'] ?? null;
                    $rInstId = $r['inst_id'] ?? (int) $targetInstId;
                    $rGroupId = $r['group_id'] ?? null;
                    return ((int) $rId === (int) $role->role_id && $rInstId == $role->inst_id && $rGroupId == $role->group_id);
                });
                if ($stillPresent || in_array($role->inst_id, $skipped_insts)) {
                    continue;
                }
                if (!$thisUser->isConsoAdmin() && ($role->group_id !== null || $thisUser->maxRole($role->inst_id) < $role->role_id)) {
                    continue;
                }
                UserRole::where('id', $role->id)->delete();
            }
        }

        $userData = Arr::except($input, ['status', 'roles', 'uroles', 'institutions', 'inst_roles', 'group_roles']);
        $user->update($userData);
        $user->load(['institution:id,name', 'roles']);

        $inst_roles = [];
        $group_roles = [];
        foreach ($user->allRoles() as $r) {
            $_name = preg_replace('/ /', '', $r['name']);
            if (!is_null($r['inst_id'])) {
                $inst_roles[] = $_name . ':' . $r['inst_id'];
            }
            if (!is_null($r['group_id'])) {
                $group_roles[] = $_name . ':' . $r['group_id'];
            }
        }

        $updated_user = $user->toArray();
        $updated_user['status']      = $user->is_active ? 'Active' : 'Inactive';
        $updated_user['inst_name']   = $user->institution?->name;
        $updated_user['fiscalYr']    = $user->fiscalYr ?: $defaultFiscalYr;
        $updated_user['language']    = $user->language ?: $defaults['language'];
        $updated_user['theme']       = $user->theme ?: $defaults['theme'];
        $updated_user['time_zone']   = $user->time_zone ?: $defaults['time_zone'];
        $updated_user['user_role']   = $user->fullRoleName();
        $updated_user['uroles']      = $user->fullRoleName();
        $updated_user['inst_roles']  = $inst_roles;
        $updated_user['group_roles'] = $group_roles;
        $updated_user['can_edit']    = $user->canManage();
        $updated_user['can_delete']  = $user->canManage();

        return $this->respondSuccess(__('users.updated'), $updated_user);
    }


    private function consortiumDefaults(?Request $request = null): array
    {
        $tenantKey = ($request ? $request->header('X-Tenant') : request()->header('X-Tenant'))
            ?: session('ccp_key');

        $conso = $tenantKey ? Consortium::where('ccp_key', $tenantKey)->first() : null;
        $serverLang = \App\Models\GlobalSetting::where('name', 'default_locale')->value('value')
            ?? config('ccplus.language', config('app.locale', 'en'));
        $serverTz = \App\Models\GlobalSetting::where('name', 'time_zone')->value('value')
            ?? config('app.timezone', 'UTC');

        return [
            'fiscalYr'  => $conso ? $conso->effectiveFiscalYr() : config('ccplus.fiscalYr', 'January'),
            'language'  => $conso?->language ?: $serverLang,
            'theme'     => $conso?->theme ?: 'light',
            'time_zone' => $conso?->time_zone ?: $serverTz,
        ];
    }

    private function consortiumFiscalYr(?Request $request = null): string
    {
        return $this->consortiumDefaults($request)['fiscalYr'];
    }

    private function normalizeFiscalYr($value, ?string $defaultFiscalYr = null): ?string
    {
        $default = $defaultFiscalYr ?: $this->consortiumFiscalYr();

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
        return ($monthName === $default) ? null : $monthName;
    }

    /**
     * Enforce authorization and self-deletion guards before BaseController deletes the user.
     */
    protected function canDeleteRecord(Model $user): bool|string
    {
        if (!$user->canManage() || ($user->isServerAdmin() && $user->email === config('ccplus.server_admin'))) {
            return __('users.delete_forbidden');
        }
        if (auth()->id() == $user->id) {
            return __('users.self_delete_forbidden');
        }
        return true;
    }

    /**
     * Restrict bulk user actions: exclude ServerAdmin, current user, and out-of-scope institutions.
     */
    protected function scopeBulkQuery($query, $user): void
    {
        $query->where('email', '<>', config('ccplus.server_admin'))
            ->where('id', '<>', $user->id);
        if (!$user->isConsoAdmin()) {
            $limitInsts = $user->adminInsts();
            if (count($limitInsts) > 0) {
                $query->whereIn('inst_id', $limitInsts);
            }
        }
    }
    /**
     * Import users from a CSV/XLSX file to the database.
     */
    public function import(Request $request)
    {
        $thisUser = auth()->user();
        abort_unless($thisUser->hasAnyRole(['Admin']), 403);

        $parsed = $this->parseMappedCsvUpload($request, [
            'id'          => ['ID', 'User ID', 'fields.id'],
            'email'       => ['Email', 'Email Address', 'fields.email_address'],
            'password'    => ['Password', 'fields.password'],
            'name'        => ['Name', 'User Name', 'fields.user_name'],
            'phone'       => ['Phone', 'Phone Number', 'fields.phone_number'],
            'fiscalYr'    => ['Fiscal Year Start', 'Fiscal Year', 'fields.fiscal_year_start'],
            'language'    => ['Default Language', 'Language', 'fields.default_language'],
            'theme'       => ['Color Theme', 'Theme', 'fields.color_theme'],
            'time_zone'   => ['Time Zone', 'Timezone', 'server.time_zone'],
            'status'      => ['Status', 'fields.status'],
            'inst_id'     => ['Institution ID', 'Home Institution', 'Inst ID', 'fields.home_institution'],
            'inst_roles'  => ['Institution Roles', 'Inst Roles', 'fields.inst_roles'],
            'group_roles' => ['Group Roles', 'fields.group_roles'],
        ]);
        if (isset($parsed['error'])) {
            return $this->respondError($parsed['error']);
        }

        $rows = $parsed['rows'];
        $users = User::with('roles', 'institution:id,name')->orderBy('name', 'ASC')->get();
        $institutions = Institution::get();
        $all_groups = InstitutionGroup::get();
        $all_roles = Role::orderBy('id', 'ASC')->get(['name', 'id']);
        $serverAdminEmail = config('ccplus.server_admin');
        $defaults = $this->consortiumDefaults($request);
        $validThemes = array_column(\App\Models\Consortium::THEMES ?? [], 'id') ?: ['light', 'crimson', 'emerald', 'indigo', 'plum', 'slate', 'teal', 'terracotta'];

        $num_skipped = 0;
        $num_updated = 0;
        $num_created = 0;

        foreach ($rows as $row) {
            $rawId = trim((string) ($row['id'] ?? ''));
            $_email = trim((string) ($row['email'] ?? ''));

            if (
                $_email === 'ServerAdmin' ||
                $_email === $serverAdminEmail ||
                strlen($_email) < 1 ||
                !filter_var($_email, FILTER_VALIDATE_EMAIL)
            ) {
                $num_skipped++;
                continue;
            }

            $cur_user_id = ($rawId !== '' && is_numeric($rawId)) ? intval($rawId) : 0;
            $current_user = $cur_user_id > 0 ? $users->where('id', $cur_user_id)->first() : null;
            if ($current_user) {
                $existing_user = $users->where('email', $_email)->where('id', '!=', $current_user->id)->first();
                if (!is_null($existing_user)) {
                    $_email = trim($current_user->email);
                }
            } else {
                $current_user = $users->where('email', $_email)->first();
                if (!is_null($current_user)) {
                    $_email = trim($current_user->email);
                }
            }

            // Guard against modifying self, ServerAdmin, or users outside importer's scope
            if ($current_user) {
                if (
                    $current_user->id === $thisUser->id ||
                    ($current_user->isServerAdmin() && $current_user->email === $serverAdminEmail) ||
                    !$current_user->canManage()
                ) {
                    $num_skipped++;
                    continue;
                }
            }

            $rawPassword = trim((string) ($row['password'] ?? ''));
            if (is_null($current_user) && $rawPassword === '') {
                $num_skipped++;
                continue;
            }

            $rawName   = trim((string) ($row['name'] ?? ''));
            $rawPhone  = trim((string) ($row['phone'] ?? ''));
            $rawStatus = trim((string) ($row['status'] ?? ''));
            $rawInst   = trim((string) ($row['inst_id'] ?? ''));

            $_name   = strlen($rawName) > 0 ? $rawName : null;
            $_phone  = strlen($rawPhone) > 0 ? $rawPhone : null;
            $_active = strtolower($rawStatus) === 'inactive' ? 0 : 1;
            $_inst   = ($rawInst !== '' && is_numeric($rawInst)) ? intval($rawInst) : 1;

            $user_inst = $institutions->where('id', $_inst)->first();
            if (!$user_inst || !$user_inst->canManage()) {
                $num_skipped++;
                continue;
            }

            $_user = [
                'email'     => $_email,
                'name'      => $_name,
                'phone'     => $_phone,
                'is_active' => $_active,
                'inst_id'   => $_inst,
            ];
            if (strlen($rawPassword) > 0) {
                $_user['password'] = $rawPassword;
            }

            if (array_key_exists('fiscalYr', $row) && trim((string) $row['fiscalYr']) !== '') {
                $_user['fiscalYr'] = $this->normalizeFiscalYr($row['fiscalYr'], $defaults['fiscalYr']);
            }
            if (array_key_exists('language', $row)) {
                $lang = trim((string) $row['language']);
                $_user['language'] = (strlen($lang) > 0 && $lang !== $defaults['language']) ? $lang : null;
            }
            if (array_key_exists('theme', $row)) {
                $theme = trim((string) $row['theme']);
                $_user['theme'] = (strlen($theme) > 0 && in_array($theme, $validThemes, true) && $theme !== $defaults['theme']) ? $theme : null;
            }
            if (array_key_exists('time_zone', $row)) {
                $tz = trim((string) $row['time_zone']);
                $_user['time_zone'] = strlen($tz) > 0 ? $tz : null;
            }

            if (is_null($current_user)) {
                if ($cur_user_id > 0) {
                    $_user['id'] = $cur_user_id;
                }
                $current_user = User::create($_user);
                $current_user->load('roles');
                $users->push($current_user);
                $num_created++;
            } else {
                $current_user->update($_user);
                $num_updated++;
            }

            $import_roles = collect([]);

            // Institution roles
            $rawInstRoles = trim((string) ($row['inst_roles'] ?? ''));
            if ($rawInstRoles !== '') {
                $inst_roles = preg_split('/,/', preg_replace('/, /', ',', $rawInstRoles));
                foreach ($inst_roles as $inputRole) {
                    $res = preg_split('/:/', preg_replace('/: /', ':', $inputRole));
                    if (count($res) < 2) {
                        continue;
                    }
                    $role = $all_roles->where('name', ucwords(trim(Arr::get($res, 0, ''))))->first();
                    if (!$role) {
                        continue;
                    }
                    $_instID = intval(trim(Arr::get($res, 1, '0')));
                    $_instObj = $institutions->where('id', $_instID)->first();
                    if (!$_instObj || !$_instObj->canManage() || $thisUser->maxRole($_instID) < $role->id) {
                        continue;
                    }
                    $import_roles[] = [
                        'user_id'  => $current_user->id,
                        'role_id'  => $role->id,
                        'inst_id'  => $_instID,
                        'group_id' => null,
                    ];
                }
            }

            // Group roles
            $rawGroupRoles = trim((string) ($row['group_roles'] ?? ''));
            if ($rawGroupRoles !== '') {
                $group_roles = preg_split('/,/', preg_replace('/, /', ',', $rawGroupRoles));
                foreach ($group_roles as $inputRole) {
                    $res = preg_split('/:/', preg_replace('/: /', ':', $inputRole));
                    if (count($res) < 2) {
                        continue;
                    }
                    $role = $all_roles->where('name', ucwords(trim(Arr::get($res, 0, ''))))->first();
                    if (!$role) {
                        continue;
                    }
                    $_groupID = intval(trim(Arr::get($res, 1, '0')));
                    $group = $all_groups->where('id', $_groupID)->first();
                    if (!$group || !$group->canManage()) {
                        continue;
                    }
                    $import_roles[] = [
                        'user_id'  => $current_user->id,
                        'role_id'  => $role->id,
                        'inst_id'  => null,
                        'group_id' => $_groupID,
                    ];
                }
            }

            foreach ($current_user->roles as $ur) {
                $keep_role = $import_roles
                    ->where('user_id', $ur->user_id)
                    ->where('role_id', $ur->role_id)
                    ->where('inst_id', $ur->inst_id)
                    ->where('group_id', $ur->group_id)
                    ->first();
                if (!$keep_role) {
                    UserRole::where('id', $ur->id)->delete();
                }
            }

            foreach ($import_roles as $ir) {
                $role_exists = $current_user->roles
                    ->where('user_id', $ir['user_id'])
                    ->where('role_id', $ir['role_id'])
                    ->where('inst_id', $ir['inst_id'])
                    ->where('group_id', $ir['group_id'])
                    ->first();
                if (!$role_exists) {
                    UserRole::create($ir);
                }
            }

            $current_user->load('roles');
        }
        $msg = $this->formatImportSummary(
            __('users.import_success'),
            $num_updated,
            $num_created,
            0,
            $num_skipped
        );

        return $this->respondSuccess($msg);
    }
}