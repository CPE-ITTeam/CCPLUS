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

Route::macro('dataset', function (string $prefix, string $controller, array $options = []) {
    $only = $options['only'] ?? ['index', 'store', 'update', 'destroy'];

    Route::prefix($prefix)->group(function () use ($prefix, $controller, $only, $options) {
        if (in_array('index', $only, true)) {
            Route::get('/', [$controller, 'index'])->name("{$prefix}.index");
        }
        if (in_array('store', $only, true)) {
            Route::post('/', [$controller, 'store'])->name("{$prefix}.store");
        }
        if (in_array('update', $only, true)) {
            Route::patch('/{id}', [$controller, 'update'])->name("{$prefix}.update");
        }
        if (in_array('destroy', $only, true)) {
            Route::delete('/{id}', [$controller, 'destroy'])->name("{$prefix}.destroy");
        }
        if (!empty($options['bulk'])) {
            Route::post('/bulk', [$controller, 'bulk'])->name("{$prefix}.bulk");
        }
        if (!empty($options['import'])) {
            Route::post('/import', [$controller, 'import'])->name("{$prefix}.import");
        }
        if (!empty($options['export'])) {
            Route::get('/export', [$controller, 'export'])->name("{$prefix}.export");
        }
    });
});


// Routes requiring authentication
Route::middleware('ccplusAuth')->group(function () {
    Route::post('/updateSession', 'App\Http\Controllers\SessionController@update')->name('updateSession');
    Route::get('/user', function (Request $request) {
        return $request->user();
    });

    // Standardized dataset routes (with temporary legacy aliases)
    Route::dataset('connections',  \App\Http\Controllers\ConnectionController::class,       ['bulk' => true, 'import' => true]);
    Route::post('/connections/access', [\App\Http\Controllers\ConnectionController::class, 'access'])->name('connections.reportAccess');

    Route::dataset('consortia',    \App\Http\Controllers\ConsortiumController::class,       ['only' => ['index', 'store', 'update'], 'bulk' => true]);
    Route::get('/consortia/current', [\App\Http\Controllers\ConsortiumController::class, 'current'])->name('consortia.current');
    Route::patch('/consortia/current', [\App\Http\Controllers\ConsortiumController::class, 'updateCurrent'])->name('consortia.updateCurrent');

    Route::dataset('credentials',  \App\Http\Controllers\CredentialController::class,       ['bulk' => true, 'import' => true]);
    Route::post('/credentials/test', [\App\Http\Controllers\CredentialController::class, 'test'])->name('credentials.test');
    Route::post('/credentials/unset', [\App\Http\Controllers\CredentialController::class, 'unset'])->name('credentials.unset');

    Route::dataset('groups',       \App\Http\Controllers\InstitutionGroupController::class, ['import' => true]);

    Route::dataset('harvests',     \App\Http\Controllers\HarvestLogController::class,     ['only' => ['index', 'store', 'destroy'], 'bulk' => true]);
    Route::post('/harvests/getItems', [\App\Http\Controllers\HarvestLogController::class, 'index'])->name('harvests.items');
    Route::get('/harvests/bad-credentials/get', [\App\Http\Controllers\HarvestLogController::class, 'badCredentials'])->name('harvests.badCredentials');
    Route::get('/harvests/options', [\App\Http\Controllers\HarvestLogController::class, 'create'])->name('harvests.options');
    Route::get('/harvests/raw/{harvest}', [\App\Http\Controllers\HarvestLogController::class, 'downloadRaw'])->name('harvests.downloadRaw');

    Route::dataset('institutions', \App\Http\Controllers\InstitutionController::class,      ['bulk' => true, 'import' => true]);

    Route::dataset('platforms',    \App\Http\Controllers\GlobalProviderController::class,   ['bulk' => true, 'import' => true, 'export' => true]);
    Route::post('/platforms/refresh', [\App\Http\Controllers\CounterRegistryController::class, 'refresh'])->name('platforms.refresh');

    Route::dataset('roles',        \App\Http\Controllers\RoleController::class,             ['bulk' => true]);
    Route::dataset('types',        \App\Http\Controllers\InstitutionTypeController::class,  ['bulk' => true, 'import' => true]);

    Route::dataset('users',        \App\Http\Controllers\UserController::class,             ['bulk' => true, 'import' => true]);
    Route::get('/users/settings/{user}', [\App\Http\Controllers\UserController::class, 'settings'])->name('users.settings');



    // Routes grouped alphabetically by prefix
    Route::prefix('audit')->group(function () {
        Route::post('/bulk', 'App\Http\Controllers\CredentialController@bulk')->name('audit.bulk');
        Route::get('/get', 'App\Http\Controllers\CredentialController@audit')->name('audit.index');
        Route::post('/getItems', 'App\Http\Controllers\CredentialController@auditItems')->name('audit.items');
        Route::patch('/update/{credential}', 'App\Http\Controllers\CredentialController@setvalidated')->name('audit.update');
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

    Route::prefix('jobs')->group(function () {
        Route::post('/bulk', 'App\Http\Controllers\HarvestLogController@bulkAction')->name('jobs.bulk');
        Route::delete('/delete/{harvest}', 'App\Http\Controllers\HarvestLogController@destroy')->name('jobs.destroy');
        Route::get('/get', 'App\Http\Controllers\HarvestLogController@harvestQueue')->name('jobs.index');
        Route::post('/getItems', 'App\Http\Controllers\HarvestLogController@harvestQueue')->name('jobs.items');
        Route::patch('/update/{harvest}', 'App\Http\Controllers\HarvestLogController@update')->name('jobs.update');
    });

    Route::prefix('reports')->group(function () {
        Route::get('/options', 'App\Http\Controllers\ReportController@create')->name('reports.options');
        Route::post('/updateColumns', 'App\Http\Controllers\ReportController@updateColumns')->name('reports.updateColumns');
        Route::post('/usageData', 'App\Http\Controllers\ReportController@usageData')->name('reports.usageData');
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
