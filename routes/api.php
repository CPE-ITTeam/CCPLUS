<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('consoList', 'App\Http\Controllers\ConsortiumController@index')->name('consoList');
Route::post('forgotPass', 'App\Http\Controllers\Auth\ForgotPasswordController@submitForgotForm')
    ->name('forgotPass');
Route::post('login', 'App\Http\Controllers\Auth\LoginController@login');
Route::get('logout', 'App\Http\Controllers\Auth\LoginController@logout');
Route::post('resetPass/', 'App\Http\Controllers\Auth\ForgotPasswordController@submitResetForm')
    ->name('resetPass');

// Routes requiring authentication
Route::middleware('ccplusAuth')->group(function () {
    Route::post('/updateSession', 'App\Http\Controllers\SessionController@update')->name('updateSession');
    Route::get('/user', function (Request $request) {
        return $request->user();
    });

    // Routes grouped alphabetically by prefix
    Route::prefix('audit')->group(function () {
        Route::post('/bulk', 'App\Http\Controllers\CredentialController@bulk')->name('audit.bulk');
        Route::get('/get', 'App\Http\Controllers\CredentialController@audit')->name('audit.index');
        Route::post('/getItems', 'App\Http\Controllers\CredentialController@auditItems')->name('audit.items');
        Route::patch('/update/{credential}', 'App\Http\Controllers\CredentialController@setvalidated')->name('audit.update');
    });
    Route::prefix('connections')->group(function () {
        Route::post('/access', 'App\Http\Controllers\ConnectionController@access')->name('connections.reportAccess');
        Route::post('/bulk', 'App\Http\Controllers\ConnectionController@bulk')->name('connections.bulk');
        Route::delete('/delete/{connection}', 'App\Http\Controllers\ConnectionController@destroy')->name('connections.destroy');
        Route::get('/get', 'App\Http\Controllers\ConnectionController@index')->name('connections.index');
        Route::post('/import', 'App\Http\Controllers\ConnectionController@import')->name('connections.import');
        Route::post('/store', 'App\Http\Controllers\ConnectionController@store')->name('connections.store');
        Route::patch('/update/{connection}', 'App\Http\Controllers\ConnectionController@update')->name('connections.update');
    });


    Route::prefix('consortia')->group(function () {
        Route::get('/current', 'App\Http\Controllers\ConsortiumController@current')->name('consortia.current');
        Route::patch('/current', 'App\Http\Controllers\ConsortiumController@updateCurrent')->name('consortia.updateCurrent');
        Route::get('/get', 'App\Http\Controllers\ConsortiumController@index')->name('consortia.index');
        Route::post('/store', 'App\Http\Controllers\ConsortiumController@store')->name('consortia.store');
        Route::patch('/update/{consortium}', 'App\Http\Controllers\ConsortiumController@update')->name('consortia.update');
        Route::post('/bulk', 'App\Http\Controllers\ConsortiumController@bulk')->name('consortia.bulk');
    });

    Route::prefix('credentials')->group(function () {
        Route::post('/bulk', 'App\Http\Controllers\CredentialController@bulk')->name('credentials.bulk');
        Route::delete('/delete/{credential}', 'App\Http\Controllers\CredentialController@destroy')->name('credentials.destroy');
        Route::get('/get', 'App\Http\Controllers\CredentialController@index')->name('credentials.index');
        Route::post('/import', 'App\Http\Controllers\CredentialController@import')->name('credentials.import');
        Route::post('/store', 'App\Http\Controllers\CredentialController@store')->name('credentials.store');
        Route::post('/test', 'App\Http\Controllers\CredentialController@test')->name('credentials.test');
        Route::post('/unset', 'App\Http\Controllers\CredentialController@unset')->name('credentials.unset');
        Route::patch('/update/{credential}', 'App\Http\Controllers\CredentialController@update')->name('credentials.update');
    });

    // API routes to expose global database tables
    Route::prefix('global')->group(function () {
        Route::get('/databases', 'App\Http\Controllers\GlobalDataController@databases')->name('global.databases');
        Route::get('/datahosts', 'App\Http\Controllers\GlobalDataController@datahosts')->name('global.datahosts');
        Route::get('/errors', 'App\Http\Controllers\GlobalDataController@errors')->name('global.errors');
        Route::get('/items', 'App\Http\Controllers\GlobalDataController@items')->name('global.items');
        Route::get('/platforms', 'App\Http\Controllers\GlobalDataController@platforms')->name('global.platforms');
        Route::get('/providers', 'App\Http\Controllers\GlobalProviderController@apiIndex')->name('global.providers');
        Route::get('/publishers', 'App\Http\Controllers\GlobalDataController@publishers')->name('global.publishers');
        Route::get('/registries', 'App\Http\Controllers\CounterRegistryController@index')->name('global.registries');
        Route::get('/registries/cancel', 'App\Http\Controllers\CounterRegistryController@cancel')->name('global.registries.cancel');
        Route::get('/registries/progress', 'App\Http\Controllers\CounterRegistryController@progress')->name('global.registries.progress');
        Route::get('/titles', 'App\Http\Controllers\GlobalDataController@titles')->name('global.titles');
    });

    Route::prefix('groups')->group(function () {
        Route::delete('/delete/{group}', 'App\Http\Controllers\InstitutionGroupController@destroy')->name('groups.destroy');
        Route::get('/get', 'App\Http\Controllers\InstitutionGroupController@index')->name('groups.index');
        Route::post('/import', 'App\Http\Controllers\InstitutionGroupController@import')->name('groups.import');
        Route::post('/store', 'App\Http\Controllers\InstitutionGroupController@store')->name('groups.store');
        Route::patch('/update/{group}', 'App\Http\Controllers\InstitutionGroupController@update')->name('groups.update');
    });

    Route::prefix('harvests')->group(function () {
        Route::get('/bad-credentials/get', 'App\Http\Controllers\HarvestLogController@badCredentials')->name('harvests.badCredentials');
        Route::post('/bulk', 'App\Http\Controllers\HarvestLogController@bulkAction')->name('harvests.bulk');
        Route::delete('/delete/{harvest}', 'App\Http\Controllers\HarvestLogController@destroy')->name('harvests.destroy');
        Route::get('/get', 'App\Http\Controllers\HarvestLogController@index')->name('harvests.index');
        Route::post('/getItems', 'App\Http\Controllers\HarvestLogController@index')->name('harvests.items');
        Route::get('/options', 'App\Http\Controllers\HarvestLogController@create')->name('harvests.options');
        Route::get('/raw/{harvest}', 'App\Http\Controllers\HarvestLogController@downloadRaw')->name('harvests.downloadRaw');
        Route::post('/store', 'App\Http\Controllers\HarvestLogController@store')->name('harvests.store');
    });

    Route::prefix('institutions')->group(function () {
        Route::post('/bulk', 'App\Http\Controllers\InstitutionController@bulk')->name('institutions.bulk');
        Route::delete('/delete/{institution}', 'App\Http\Controllers\InstitutionController@destroy')->name('institutions.destroy');
        Route::get('/get/{role}', 'App\Http\Controllers\InstitutionController@index')->name('institutions.index');
        Route::post('/import', 'App\Http\Controllers\InstitutionController@import')->name('institutions.import');
        Route::post('/store', 'App\Http\Controllers\InstitutionController@store')->name('institutions.store');
        Route::patch('/update/{institution}', 'App\Http\Controllers\InstitutionController@update')->name('institutions.update');
    });

    Route::prefix('jobs')->group(function () {
        Route::post('/bulk', 'App\Http\Controllers\HarvestLogController@bulkAction')->name('jobs.bulk');
        Route::delete('/delete/{harvest}', 'App\Http\Controllers\HarvestLogController@destroy')->name('jobs.destroy');
        Route::get('/get', 'App\Http\Controllers\HarvestLogController@harvestQueue')->name('jobs.index');
        Route::post('/getItems', 'App\Http\Controllers\HarvestLogController@harvestQueue')->name('jobs.items');
        Route::patch('/update/{harvest}', 'App\Http\Controllers\HarvestLogController@update')->name('jobs.update');
    });

    Route::prefix('platforms')->group(function () {
        Route::post('/bulk', 'App\Http\Controllers\GlobalProviderController@bulk')->name('platforms.bulk');
        Route::delete('/delete/{platform}', 'App\Http\Controllers\GlobalProviderController@destroy')->name('platforms.destroy');
        Route::get('/exportData', 'App\Http\Controllers\GlobalProviderController@export')->name('platforms.exportData');
        Route::get('/get', 'App\Http\Controllers\GlobalProviderController@index')->name('platforms.index');
        Route::post('/import', 'App\Http\Controllers\GlobalProviderController@import')->name('platforms.import');
        Route::post('/refresh', 'App\Http\Controllers\CounterRegistryController@refresh')->name('platforms.refresh');
        Route::post('/store', 'App\Http\Controllers\GlobalProviderController@store')->name('platforms.store');
        Route::patch('/update/{platform}', 'App\Http\Controllers\GlobalProviderController@update')->name('platforms.update');
    });

    Route::prefix('reports')->group(function () {
        Route::get('/options', 'App\Http\Controllers\ReportController@create')->name('reports.options');
        Route::post('/updateColumns', 'App\Http\Controllers\ReportController@updateColumns')->name('reports.updateColumns');
        Route::post('/usageData', 'App\Http\Controllers\ReportController@usageData')->name('reports.usageData');
    });

    Route::prefix('roles')->group(function () {
        Route::post('/bulk', 'App\Http\Controllers\RoleController@bulk')->name('roles.bulk');
        Route::delete('/delete/{role}', 'App\Http\Controllers\RoleController@destroy')->name('roles.destroy');
        Route::get('/get', 'App\Http\Controllers\RoleController@index')->name('roles.index');
        Route::post('/store', 'App\Http\Controllers\RoleController@store')->name('roles.store');
        Route::patch('/update/{id}', 'App\Http\Controllers\RoleController@update')->name('roles.update');
    });

    Route::prefix('savedreports')->group(function () {
        Route::delete('/delete/{id}', 'App\Http\Controllers\SavedReportController@destroy')->name('savedreports.destroy');
        Route::get('/execute/{id}', 'App\Http\Controllers\SavedReportController@execute')->name('savedreports.execute');
        Route::get('/get', 'App\Http\Controllers\SavedReportController@index')->name('savedreports.index');
        Route::post('/store', 'App\Http\Controllers\SavedReportController@store')->name('savedreports.store');
    });

    Route::prefix('settings')->group(function () {
        Route::get('/get/{type}', 'App\Http\Controllers\GlobalSettingController@index')->name('settings.index');
        Route::post('/store', 'App\Http\Controllers\GlobalSettingController@store')->name('settings.store');
        Route::patch('/update/{setting}', 'App\Http\Controllers\GlobalSettingController@update')->name('settings.update');
        Route::get('/workers', 'App\Http\Controllers\GlobalSettingController@workerStatus')->name('settings.workers');
        Route::post('/workers/run', 'App\Http\Controllers\GlobalSettingController@runWorker')->name('settings.workers.run');
    });

    Route::prefix('tokens')->group(function () {
        Route::delete('/destroy', 'App\Http\Controllers\Auth\TokenController@destroy')->name('tokens.destroy');
        Route::get('/get', 'App\Http\Controllers\Auth\TokenController@index')->name('tokens.index');
        Route::get('/show/{user}', 'App\Http\Controllers\Auth\TokenController@show')->name('tokens.show');
        Route::post('/store', 'App\Http\Controllers\Auth\TokenController@store')->name('tokens.store');
    });

    Route::prefix('types')->group(function () {
        Route::post('/bulk', 'App\Http\Controllers\InstitutionTypeController@bulk')->name('types.bulk');
        Route::delete('/delete/{type}', 'App\Http\Controllers\InstitutionTypeController@destroy')->name('types.destroy');
        Route::get('/get', 'App\Http\Controllers\InstitutionTypeController@index')->name('types.index');
        Route::post('/import', 'App\Http\Controllers\InstitutionTypeController@import')->name('types.import');
        Route::post('/store', 'App\Http\Controllers\InstitutionTypeController@store')->name('types.store');
        Route::patch('/update/{type}', 'App\Http\Controllers\InstitutionTypeController@update')->name('types.update');
    });

    Route::prefix('users')->group(function () {
        Route::post('/bulk', 'App\Http\Controllers\UserController@bulk')->name('users.bulk');
        Route::delete('/delete/{user}', 'App\Http\Controllers\UserController@destroy')->name('users.destroy');
        Route::get('/get', 'App\Http\Controllers\UserController@index')->name('users.index');
        Route::post('/import', 'App\Http\Controllers\UserController@import')->name('users.import');
        Route::get('/settings/{user}', 'App\Http\Controllers\UserController@settings')->name('users.settings');
        Route::post('/store', 'App\Http\Controllers\UserController@store')->name('users.store');
        Route::patch('/update/{user}', 'App\Http\Controllers\UserController@update')->name('users.update');
    });
    if (app()->environment('local')) {
        $findClosingBrace = function (string $text, int $openBracePos): int {
            $len = strlen($text);
            $depth = 0;
            $inStr = false;
            $strChar = '';
            for ($i = $openBracePos; $i < $len; $i++) {
                $ch = $text[$i];
                if ($inStr) {
                    if ($ch === '\\') {
                        $i++;
                        continue;
                    }
                    if ($ch === $strChar) {
                        $inStr = false;
                    }
                    continue;
                }
                if ($ch === '"' || $ch === "'" || $ch === '`') {
                    $inStr = true;
                    $strChar = $ch;
                    continue;
                }
                if ($ch === '{') $depth++;
                elseif ($ch === '}') {
                    $depth--;
                    if ($depth === 0) return $i;
                }
            }
            return -1;
        };

        $formatJsVal = function ($val) {
            if (is_bool($val)) return $val ? 'true' : 'false';
            if (is_int($val) || is_float($val)) return (string) $val;
            if (is_array($val)) return json_encode(array_values($val), JSON_UNESCAPED_SLASHES);
            return json_encode((string) $val, JSON_UNESCAPED_SLASHES);
        };

        $patchFieldInSource = function (string $src, string $dataset, string $name, array $kvPairs, array $fieldDefaults = []) use ($findClosingBrace, $formatJsVal) {
            $setupPos = strpos($src, 'rawTableSetup');
            if ($setupPos === false) return ['error' => 'rawTableSetup not found', 'code' => 500];

            if (!preg_match('/\b' . preg_quote($dataset, '/') . '\s*:\s*\{/', $src, $dsMatch, PREG_OFFSET_CAPTURE, $setupPos)) {
                return ['error' => "Dataset '{$dataset}' not found", 'code' => 404];
            }
            $dsStart = $dsMatch[0][1];
            $dsOpenBrace = strpos($src, '{', $dsStart);
            $dsEnd = $findClosingBrace($src, $dsOpenBrace);
            if ($dsEnd === -1) return ['error' => 'Malformed dataset block', 'code' => 500];

            $dsSlice = substr($src, $dsStart, $dsEnd - $dsStart + 1);

            if (!preg_match('/\bname\s*:\s*(["\'])' . preg_quote($name, '/') . '\1/', $dsSlice, $nameMatch, PREG_OFFSET_CAPTURE)) {
                return ['error' => "Field '{$name}' not found in '{$dataset}'", 'code' => 404];
            }
            $nameOffsetInSlice = $nameMatch[0][1];

            $fieldOpenInSlice = strrpos(substr($dsSlice, 0, $nameOffsetInSlice), '{');
            $fieldCloseInSlice = $findClosingBrace($dsSlice, $fieldOpenInSlice);
            if ($fieldOpenInSlice === false || $fieldCloseInSlice === -1) {
                return ['error' => 'Malformed field object', 'code' => 500];
            }

            $fieldObj = substr($dsSlice, $fieldOpenInSlice, $fieldCloseInSlice - $fieldOpenInSlice + 1);

            $indent = '        ';
            if (preg_match('/\n([ \t]+)\w+\s*:/', $fieldObj, $indMatch)) {
                $indent = $indMatch[1];
            }
            foreach ($kvPairs as $k => $parsed) {
                $getterPattern = '/(^|\n)([ \t]*)get\s+' . preg_quote($k, '/') . '\s*\(\s*\)\s*\{[^\}]*\}\s*,?/m';
                $keyPattern = '/(^|\n)([ \t]*)' . preg_quote($k, '/') . '\s*:\s*([^,\n\{]+|\[[^\]]*\]|\{[^\}]*\})\s*,?/m';
                $hasGetter = preg_match($getterPattern, $fieldObj);
                $existsInObj = $hasGetter || preg_match($keyPattern, $fieldObj);
                $activePattern = $hasGetter ? $getterPattern : $keyPattern;

                if (array_key_exists($k, $fieldDefaults) && $parsed === $fieldDefaults[$k]) {
                    if ($existsInObj) {
                        $fieldObj = preg_replace($activePattern, '$1', $fieldObj, 1);
                    }
                    continue;
                }

                if ($parsed === null) {
                    if ($existsInObj) {
                        $fieldObj = preg_replace($activePattern, '$1', $fieldObj, 1);
                    }
                    continue;
                }

                $jsLiteral = $formatJsVal($parsed);
                if ($existsInObj) {
                    $fieldObj = preg_replace(
                        $activePattern,
                        '$1$2' . $k . ': ' . $jsLiteral . ',',
                        $fieldObj,
                        1
                    );
                } else {
                    $closingIndent = '      ';
                    if (preg_match('/\n([ \t]*)\}\s*$/', $fieldObj, $cMatch)) {
                        $closingIndent = $cMatch[1];
                    }
                    $fieldObj = preg_replace(
                        '/\n?[ \t]*\}\s*$/',
                        "\n{$indent}{$k}: {$jsLiteral},\n{$closingIndent}}",
                        $fieldObj,
                        1
                    );
                }
            }


            $updatedDsSlice = substr($dsSlice, 0, $fieldOpenInSlice)
                . $fieldObj
                . substr($dsSlice, $fieldCloseInSlice + 1);

            return [
                'src' => substr($src, 0, $dsStart) . $updatedDsSlice . substr($src, $dsEnd + 1),
            ];
        };

        Route::patch('/config/update/{id}', function (Request $request) use ($patchFieldInSource) {
            abort_unless(auth()->user()?->isServerAdmin(), 403);

            $dataset = $request->input('dataset');
            $name = $request->input('name');
            if (!$dataset || !$name) {
                return response()->json(['result' => false, 'msg' => 'Missing dataset or field name'], 422);
            }

            $path = resource_path('js/config/datasetConfig.js');
            $src = is_file($path) ? file_get_contents($path) : '';
            if ($src === '') {
                return response()->json(['result' => false, 'msg' => 'datasetConfig.js not found'], 500);
            }

            $parseVal = function ($val) {
                if ($val === '' || $val === null) return null;
                if ($val === 'true' || $val === true) return true;
                if ($val === 'false' || $val === false) return false;
                if (is_numeric($val)) return (int) $val;
                if (is_string($val) && str_contains($val, ',')) {
                    return array_values(array_filter(array_map('trim', explode(',', $val))));
                }
                return $val;
            };

            $editableKeys = [
                'order',
                'tableOrder',
                'label',
                'shortLabel',
                'type',
                'header',
                'cols',
                'breakBefore',
                'editable',
                'editableBy',
                'visible',
                'searchable',
                'truncate',
                'addValue',
                'isFilter',
                'filterCol',
                'optVal',
                'optTxt',
                'groupBy',
                'required',
                'icon',
                'helperText',
                'readOnlyFormat',
            ];


            $fieldDefaults = [
                'type' => 'text',
                'editable' => true,
                'visible' => true,
                'searchable' => true,
                'truncate' => 30,
                'cols' => 12,
                'isFilter' => false,
                'breakBefore' => false,
                'required' => false,
                'icon' => '',
                'helperText' => '',
            ];

            $kvPairs = [];
            foreach ($editableKeys as $k) {
                if ($request->exists($k)) {
                    $kvPairs[$k] = $parseVal($request->input($k));
                }
            }

            $res = $patchFieldInSource($src, $dataset, $name, $kvPairs, $fieldDefaults);
            if (isset($res['error'])) {
                return response()->json(['result' => false, 'msg' => $res['error']], $res['code']);
            }

            file_put_contents($path, $res['src']);

            return response()->json([
                'result' => true,
                'msg'    => "Updated {$dataset}.{$name} in datasetConfig.js",
                'record' => $request->all(),
            ]);
        });

        Route::post('/config/reorder', function (Request $request) use ($patchFieldInSource) {
            abort_unless(auth()->user()?->isServerAdmin(), 403);

            $dataset = $request->input('dataset');
            $orderKey = $request->input('orderKey', 'order');
            $items = $request->input('items', []);

            if (!$dataset || !in_array($orderKey, ['order', 'tableOrder'], true) || !is_array($items)) {
                return response()->json(['result' => false, 'msg' => 'Invalid reorder payload'], 422);
            }

            $path = resource_path('js/config/datasetConfig.js');
            $src = is_file($path) ? file_get_contents($path) : '';
            if ($src === '') {
                return response()->json(['result' => false, 'msg' => 'datasetConfig.js not found'], 500);
            }

            foreach ($items as $entry) {
                $fieldName = $entry['name'] ?? null;
                $pos = isset($entry['position']) ? (int) $entry['position'] : null;
                if (!$fieldName || $pos === null) continue;

                $res = $patchFieldInSource($src, $dataset, $fieldName, [$orderKey => $pos]);
                if (isset($res['error'])) {
                    return response()->json(['result' => false, 'msg' => $res['error']], $res['code']);
                }
                $src = $res['src'];
            }

            file_put_contents($path, $src);

            return response()->json([
                'result' => true,
                'msg'    => "Reordered {$dataset} ({$orderKey}) in datasetConfig.js",
            ]);
        });
    }
});
