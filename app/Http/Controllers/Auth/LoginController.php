<?php

namespace App\Http\Controllers\Auth;

use DB;
use App\Models\Consortium;
use App\Models\GlobalSetting;
use App\Http\Controllers\BaseController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/*
|-----------------------------------------------------------------------------------
| Login Controller:
|     Only two methods here to support GET routes for /login and /logout.
|
| Most of authentication is in Fortify and app/Http/Providers/FortifyServiceProvider
|-----------------------------------------------------------------------------------
*/

class LoginController extends BaseController
{
    /**
     * Login defined by routes/api.php
     *
     * @return \Illuminate\Http\Response
     */
    public function login(Request $request)
    {
        $key = trim((string) $request->consortium);
        if ($key === 'con_template') {
            return response()->json(['success' => false, 'message' => __('auth.failed')], 200);
        }

        $candidates = collect();

        if ($key !== '') {
            $conso = Consortium::where('ccp_key', $key)->first();
            if (!$conso) {
                return response()->json(['success' => false, 'message' => __('auth.failed')], 200);
            }
            $candidates->push($conso);
        } else {
            // No consortium supplied (e.g. zero active consortia in dropdown): allow ServerAdmin fallback
            $candidates = Consortium::where('ccp_key', '<>', 'con_template')
                ->orderBy('id', 'asc')
                ->get();
        }

        $authenticatedConso = null;
        $user = null;

        foreach ($candidates as $candidate) {
            config(['database.connections.consodb.database' => 'ccplus_' . $candidate->ccp_key]);
            DB::purge('consodb');
            DB::reconnect('consodb');

            if (Auth::attempt(['email' => $request->email, 'password' => $request->password])) {
                $attemptUser = Auth::user();
                // Allow inactive consortium or empty-dropdown login ONLY for ServerAdmin
                if ($candidate->is_active || $attemptUser->isServerAdmin()) {
                    $authenticatedConso = $candidate;
                    $user = $attemptUser;
                    break;
                }
                Auth::logout();
            }
        }

        if (!$authenticatedConso || !$user) {
            return response()->json(['success' => false, 'message' => __('auth.failed')], 200);
        }

        $activeKey = $authenticatedConso->ccp_key;

        // Regenerate the session and store database key in it
        $request->session()->regenerate();
        $request->session()->put([
            'ccp_key'  => $activeKey,
            'conso_id' => $authenticatedConso->id,
            'user_id'  => $user->id,
        ]);

        // Purge any existing login (web) tokens to keep them from piling up
        $token_name = 'Web_User_' . $user->id;
        $user->tokens()->where('name', $token_name)->delete();
        $user->last_login = now();
        $user->save();

        // Inject value to bypass serialization hook errors
        $userPayload = $user->toArray();
        $userPayload['user_FYmm'] = $user->getFY();

        $globalTimeout = (int) (GlobalSetting::where('name', 'session_timeout')->value('value') ?: config('session.lifetime', 120));
        $serverLang = GlobalSetting::where('name', 'default_locale')->value('value')
            ?? config('ccplus.language', config('app.locale', 'en'));
        $serverTz = GlobalSetting::where('name', 'time_zone')->value('value')
            ?? config('app.timezone', 'UTC');

        $consoTheme    = $authenticatedConso->theme ?: 'light';
        $consoLang     = $authenticatedConso->language ?: $serverLang;
        $consoTz       = $authenticatedConso->time_zone ?: $serverTz;
        $consoFiscalYr = $authenticatedConso->effectiveFiscalYr();

        $effectiveTimeout  = (int) ($user->session_timeout ?: ($authenticatedConso->session_timeout ?: $globalTimeout));
        $effectiveTheme    = $user->theme ?: $consoTheme;
        $effectiveLang     = $user->language ?: $consoLang;
        $effectiveTimezone = $user->time_zone ?: $consoTz;

        // Setup return data including the access token, user info, roles, and admin institutions/groups
        $success['token']          = $user->createToken($token_name)->plainTextToken;
        $success['user']           = $userPayload;
        $success['roles']          = $user->allRoles();
        $success['adminInsts']     = $user->adminInsts();
        $success['adminGroups']    = $user->adminGroups();
        $success['consoKey']       = $activeKey;
        $success['consoTheme']     = $consoTheme;
        $success['consoLanguage']  = $consoLang;
        $success['consoTimezone']  = $consoTz;
        $success['consoFiscalYr']  = $consoFiscalYr;
        $success['theme']          = $effectiveTheme;
        $success['language']       = $effectiveLang;
        $success['timezone']       = $effectiveTimezone;
        $success['sessionTimeout'] = $effectiveTimeout;

        return $this->sendResponse($success, __('auth.authenticated'));
    }

    public function logout(Request $request)
    {
        $user = Auth::user();
        if ($user) {
            $user->tokens()->where('name', 'Web_User_' . $user->id)->delete();
            Auth::logout();
        }
        $request->session()->invalidate();
        $request->session()->put(['ccp_key' => '', 'conso_id' => null, 'user_id' => null]);

        return redirect('/login');
    }
}
