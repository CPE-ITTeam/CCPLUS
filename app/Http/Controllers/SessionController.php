<?php

namespace App\Http\Controllers;

use App\Models\Consortium;
use App\Models\GlobalSetting;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\DB;

class SessionController extends BaseController
{
    /**
     * Validate and store active consortium context in the user session,
     * and issue a fresh Sanctum token for the target consortium database.
     */
    public function update(Request $request): JsonResponse
    {
        $currentUser = $request->user();
        abort_unless($currentUser?->isServerAdmin(), 403);

        $payload = is_array($request->input('data'))
            ? $request->input('data')
            : $request->only(['conso_id', 'ccp_key']);

        $validated = validator($payload, [
            'conso_id' => ['required', 'integer'],
            'ccp_key'  => ['required', 'string', 'max:64'],
        ])->validate();

        // Verify the consortium exists on globaldb, is active, and matches ccp_key
        $consortium = Consortium::where('id', $validated['conso_id'])
            ->where('ccp_key', $validated['ccp_key'])
            ->where('is_active', 1)
            ->first();

        abort_unless($consortium !== null, 422, 'Invalid or inactive consortium selection.');

        $targetSchema = ($consortium->ccp_key === 'consodb' || $consortium->ccp_key === 'con_template')
            ? 'ccplus_con_template'
            : 'ccplus_' . $consortium->ccp_key;

        // Hot-swap consodb to the target consortium so we can issue a valid token there
        DB::disconnect('consodb');
        Config::set('database.connections.consodb.database', $targetSchema);
        DB::purge('consodb');
        DB::reconnect('consodb');
        DB::setDefaultConnection('consodb');

        $targetUser = User::where('email', $currentUser->email)->first();
        abort_unless($targetUser !== null && $targetUser->isServerAdmin(), 403, 'ServerAdmin account not found in target consortium.');

        $tokenName = 'Web_User_' . $targetUser->id;
        $targetUser->tokens()->where('name', $tokenName)->delete();
        $newToken = $targetUser->createToken($tokenName)->plainTextToken;

        $globalTimeout = (int) (GlobalSetting::where('name', 'session_timeout')->value('value') ?: config('session.lifetime', 120));
        $serverLang = GlobalSetting::where('name', 'default_locale')->value('value')
            ?? config('ccplus.language', config('app.locale', 'en'));
        $serverTz = GlobalSetting::where('name', 'time_zone')->value('value')
            ?? config('app.timezone', 'UTC');

        $consoTheme    = $consortium->theme ?: 'light';
        $consoLang     = $consortium->language ?: $serverLang;
        $consoTz       = $consortium->time_zone ?: $serverTz;
        $consoFiscalYr = $consortium->effectiveFiscalYr();

        $effectiveTimeout  = (int) ($targetUser->session_timeout ?: ($consortium->session_timeout ?: $globalTimeout));
        $effectiveTheme    = $targetUser->theme ?: $consoTheme;
        $effectiveLang     = $targetUser->language ?: $consoLang;
        $effectiveTimezone = $targetUser->time_zone ?: $consoTz;

        session([
            'conso_id' => $consortium->id,
            'ccp_key'  => $consortium->ccp_key,
            'user_id'  => $targetUser->id,
        ]);

        return response()->json([
            'result'         => true,
            'token'          => $newToken,
            'user'           => $targetUser->toArray(),
            'roles'          => $targetUser->allRoles(),
            'adminInsts'     => $targetUser->adminInsts(),
            'adminGroups'    => $targetUser->adminGroups(),
            'consoTheme'     => $consoTheme,
            'consoLanguage'  => $consoLang,
            'consoTimezone'  => $consoTz,
            'consoFiscalYr'  => $consoFiscalYr,
            'theme'          => $effectiveTheme,
            'language'       => $effectiveLang,
            'timezone'       => $effectiveTimezone,
            'sessionTimeout' => $effectiveTimeout,
        ]);
    }
}
