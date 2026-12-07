<?php

namespace App\Providers;

use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Facades\Vite;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     *
     * @return void
     */
    public function register()
    {
        //
    }

    /**
     * Bootstrap any application services.
     *
     * @return void
     */
    public function boot()
    {
        Vite::prefetch(concurrency: 3);

        if (! $this->app->environment('local')) {
            URL::forceScheme('https');
        }

        // Set default string length
        Schema::defaultStringLength(191);

        // Tell Laravel to only discover migrations meant for the global system database
        $this->loadMigrationsFrom([
            database_path('migrations/global'),
        ]);

        // Register standardized API dataset routes macro
        Route::macro('dataset', function (string $prefix, string $controller, array $options = []) {
            $only = $options['only'] ?? ['index', 'store', 'update', 'destroy'];

            Route::prefix($prefix)
                ->name("{$prefix}.")
                ->controller($controller)
                ->group(function () use ($only, $options) {
                    if (in_array('index', $only, true)) {
                        Route::get('/', 'index')->name('index');
                    }
                    if (in_array('store', $only, true)) {
                        Route::post('/', 'store')->name('store');
                    }
                    if (in_array('update', $only, true)) {
                        Route::patch('/{id}', 'update')->name('update');
                    }
                    if (in_array('destroy', $only, true)) {
                        Route::delete('/{id}', 'destroy')->name('destroy');
                    }
                    if (! empty($options['bulk'])) {
                        Route::post('/bulk', 'bulk')->name('bulk');
                    }
                    if (! empty($options['import'])) {
                        Route::post('/import', 'import')->name('import');
                    }
                    if (! empty($options['export'])) {
                        Route::get('/export', 'export')->name('export');
                    }
                });
        });

        /**
         * Paginate a standard Laravel Collection.
         *
         * @param int $perPage
         * @param int|null $total
         * @param int|null $page
         * @param string $pageName
         * @return LengthAwarePaginator
         */
        Collection::macro('paginate', function ($perPage, $total = null, $page = null, $pageName = 'page') {
            $page = $page ?: LengthAwarePaginator::resolveCurrentPage($pageName);

            return new LengthAwarePaginator(
                $this->forPage($page, $perPage),
                $total ?: $this->count(),
                $perPage,
                $page,
                [
                    'path' => LengthAwarePaginator::resolveCurrentPath(),
                    'pageName' => $pageName,
                ]
            );
        });

        if (config('ccplus.debug_SQL_queries')) {
            DB::listen(function ($query) {
                Log::info($query->sql, [
                    'bindings' => $query->bindings,
                    'time' => $query->time,
                ]);
            });
        }
    }
}
