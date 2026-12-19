<?php

use App\Http\Controllers\Auth\ForgotPasswordController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\TokenController;
use App\Http\Controllers\ConnectionController;
use App\Http\Controllers\ConsortiumController;
use App\Http\Controllers\CounterRegistryController;
use App\Http\Controllers\CredentialController;
use App\Http\Controllers\Dev\DatasetConfigController;
use App\Http\Controllers\GlobalDataController;
use App\Http\Controllers\GlobalProviderController;
use App\Http\Controllers\GlobalSettingController;
use App\Http\Controllers\HarvestLogController;
use App\Http\Controllers\InstitutionController;
use App\Http\Controllers\InstitutionGroupController;
use App\Http\Controllers\InstitutionTypeController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\SavedReportController;
use App\Http\Controllers\SessionController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

// Public / Auth routes
Route::get('consoList', [ConsortiumController::class, 'index'])->name('consoList');

Route::controller(ForgotPasswordController::class)->group(function () {
    Route::post('forgotPass', 'submitForgotForm')->name('forgotPass');
    Route::post('resetPass', 'submitResetForm')->name('resetPass');
});

Route::controller(LoginController::class)->group(function () {
    Route::post('login', 'login');
    Route::get('logout', 'logout');
});

// Authenticated routes
Route::middleware('ccplusAuth')->group(function () {
    Route::post('/updateSession', [SessionController::class, 'update'])->name('updateSession');
    Route::get('/user', [UserController::class, 'current'])->name('user.current');

    // Standardized datasets + resource-specific endpoints
    Route::dataset('connections', ConnectionController::class, ['bulk' => true, 'import' => true]);
    Route::post('/connections/access', [ConnectionController::class, 'access'])->name('connections.reportAccess');

    Route::controller(ConsortiumController::class)->prefix('consortia')->name('consortia.')->group(function () {
        Route::get('/current', 'current')->name('current');
        Route::patch('/current', 'updateCurrent')->name('updateCurrent');
    });
    Route::dataset('consortia', ConsortiumController::class, ['only' => ['index', 'store', 'update'], 'bulk' => true]);

    Route::dataset('credentials', CredentialController::class, ['bulk' => true, 'import' => true]);
    Route::controller(CredentialController::class)->prefix('credentials')->name('credentials.')->group(function () {
        Route::get('/setup-template', 'setupTemplate')->name('setupTemplate');
        Route::post('/test', 'test')->name('test');
        Route::post('/unset', 'unset')->name('unset');
    });

    Route::dataset('groups', InstitutionGroupController::class, ['import' => true]);

    Route::dataset('harvests', HarvestLogController::class, ['only' => ['index', 'store', 'destroy'], 'bulk' => true]);
    Route::controller(HarvestLogController::class)->prefix('harvests')->name('harvests.')->group(function () {
        Route::post('/getItems', 'index')->name('items');
        Route::get('/bad-credentials', 'badCredentials')->name('badCredentials');
        Route::get('/bad-credentials/get', 'badCredentials')->name('badCredentialsLegacy');
        Route::get('/options', 'create')->name('options');
        Route::get('/raw/{harvest}', 'downloadRaw')->name('downloadRaw');
    });

    Route::dataset('institutions', InstitutionController::class, ['bulk' => true, 'import' => true]);

    Route::dataset('platforms', GlobalProviderController::class, ['bulk' => true, 'import' => true, 'export' => true]);
    Route::post('/platforms/refresh', [CounterRegistryController::class, 'refresh'])->name('platforms.refresh');

    Route::dataset('roles', RoleController::class, ['bulk' => true]);
    Route::dataset('types', InstitutionTypeController::class, ['bulk' => true, 'import' => true]);

    Route::dataset('users', UserController::class, ['bulk' => true, 'import' => true]);
    Route::get('/users/settings/{user}', [UserController::class, 'settings'])->name('users.settings');

    // Prefixed route groups
    Route::controller(CredentialController::class)->prefix('audit')->name('audit.')->group(function () {
        Route::get('/', 'audit')->name('root');
        Route::post('/bulk', 'bulk')->name('bulk');
        Route::get('/get', 'audit')->name('index');
        Route::post('/getItems', 'auditItems')->name('items');
        Route::patch('/{credential}', 'setvalidated')->name('updateDirect');
        Route::patch('/update/{credential}', 'setvalidated')->name('update');
    });

    Route::prefix('global')->name('global.')->group(function () {
        Route::controller(GlobalDataController::class)->group(function () {
            Route::get('/databases', 'databases')->name('databases');
            Route::get('/datahosts', 'datahosts')->name('datahosts');
            Route::get('/errors', 'errors')->name('errors');
            Route::get('/items', 'items')->name('items');
            Route::get('/platforms', 'platforms')->name('platforms');
            Route::get('/publishers', 'publishers')->name('publishers');
            Route::get('/titles', 'titles')->name('titles');
        });

        Route::get('/providers', [GlobalProviderController::class, 'apiIndex'])->name('providers');

        Route::controller(CounterRegistryController::class)->prefix('registries')->name('registries')->group(function () {
            Route::get('/', 'index');
            Route::get('/cancel', 'cancel')->name('.cancel');
            Route::get('/progress', 'progress')->name('.progress');
        });
    });

    Route::controller(HarvestLogController::class)->prefix('jobs')->name('jobs.')->group(function () {
        Route::post('/bulk', 'bulkAction')->name('bulk');
        Route::delete('/delete/{harvest}', 'destroy')->name('destroy');
        Route::get('/get', 'harvestQueue')->name('index');
        Route::post('/getItems', 'harvestQueue')->name('items');
        Route::patch('/update/{harvest}', 'update')->name('update');
    });

    Route::controller(ReportController::class)->prefix('reports')->name('reports.')->group(function () {
        Route::get('/options', 'create')->name('options');
        Route::post('/updateColumns', 'updateColumns')->name('updateColumns');
        Route::post('/usageData', 'usageData')->name('usageData');
    });

    Route::dataset('savedreports', SavedReportController::class);
    Route::controller(SavedReportController::class)->prefix('savedreports')->name('savedreports.')->group(function () {
        Route::get('/execute/{id}', 'execute')->name('execute');
        Route::get('/get', 'index')->name('legacyIndex');
        Route::post('/store', 'store')->name('legacyStore');
    });

    Route::controller(GlobalSettingController::class)->prefix('settings')->name('settings.')->group(function () {
        Route::get('/get/{type}', 'index')->name('index');
        Route::post('/store', 'store')->name('store');
        Route::patch('/update/{setting}', 'update')->name('update');
        Route::get('/workers', 'workerStatus')->name('workers');
        Route::post('/workers/run', 'runWorker')->name('workers.run');
    });

    Route::controller(TokenController::class)->prefix('tokens')->name('tokens.')->group(function () {
        Route::delete('/destroy', 'destroy')->name('destroy');
        Route::get('/get', 'index')->name('index');
        Route::get('/show/{user}', 'show')->name('show');
        Route::post('/store', 'store')->name('store');
    });

    // Local-only dev tools
    if (app()->environment('local')) {
        Route::controller(DatasetConfigController::class)->prefix('config')->name('dev.config.')->group(function () {
            Route::patch('/{id}', 'update')->name('updateDirect');
            Route::patch('/update/{id}', 'update')->name('update');
            Route::post('/reorder', 'reorder')->name('reorder');
        });
    }
});
