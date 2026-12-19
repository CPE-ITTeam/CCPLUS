<?php

namespace App\Http\Controllers\Traits;

use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Arr;

trait CleansDatasetInput
{
    /**
     * Converts 'Active'/'Inactive' status strings to is_active (1/0).
     */
    protected function normalizeStatus(array &$input, ?int $default = null): void
    {
        if (isset($input['status'])) {
            $input['is_active'] = ($input['status'] === 'Active') ? 1 : 0;
        } elseif (!isset($input['is_active']) && $default !== null) {
            $input['is_active'] = $default;
        }
    }

    /**
     * Normalizes a fiscal year start month name or number (1-12), returning null if it matches the inherited default.
     */
    protected function normalizeFiscalYr($value, ?string $defaultFy = null): ?string
    {
        $baseline = $defaultFy ?? config('ccplus.fiscalYr');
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
        return ($monthName === $baseline) ? null : $monthName;
    }

    /**
     * Normalizes fiscalYr, language, theme, time_zone, and session_timeout against inherited defaults.
     * When $nullIfDefault is true (User records), values matching the parent default collapse to null.
     */
    protected function normalizeLocalizationPreferences(array &$input, array $defaults, bool $nullIfDefault = true): void
    {
        $validThemes = array_keys(\App\Http\Controllers\ConsortiumController::THEMES);

        if (array_key_exists('fiscalYr', $input)) {
            $rawFy = trim((string) ($input['fiscalYr'] ?? ''));
            if ($rawFy !== '') {
                $input['fiscalYr'] = $this->normalizeFiscalYr($rawFy, $defaults['fiscalYr'] ?? config('ccplus.fiscalYr'));
            } else {
                $input['fiscalYr'] = null;
            }
        }

        if (array_key_exists('language', $input)) {
            $lang = trim((string) ($input['language'] ?? ''));
            $defaultLang = $defaults['language'] ?? 'en';
            $input['language'] = (strlen($lang) > 0 && (!$nullIfDefault || $lang !== $defaultLang)) ? $lang : null;
        }

        if (array_key_exists('theme', $input)) {
            $theme = trim((string) ($input['theme'] ?? ''));
            $defaultTheme = $defaults['theme'] ?? 'light';
            if (strlen($theme) > 0 && in_array($theme, $validThemes, true) && (!$nullIfDefault || $theme !== $defaultTheme)) {
                $input['theme'] = $theme;
            } else {
                $input['theme'] = $nullIfDefault ? null : $defaultTheme;
            }
        }

        if (array_key_exists('time_zone', $input)) {
            $tz = trim((string) ($input['time_zone'] ?? ''));
            $defaultTz = $defaults['time_zone'] ?? config('app.timezone', 'America/New_York');
            $input['time_zone'] = (strlen($tz) > 0 && $tz !== $defaultTz) ? $tz : null;
        }

        if (array_key_exists('session_timeout', $input)) {
            $timeout = $input['session_timeout'];
            $input['session_timeout'] = ($timeout !== null && $timeout !== '') ? (int) $timeout : null;
        }
    }

    /**
     * Syncs a BelongsToMany relationship from either flat IDs or object arrays ([['id' => 1]]).
     */
    protected function syncRelationIds(BelongsToMany $relation, $items): void
    {
        if (!is_array($items)) {
            return;
        }

        if (empty($items)) {
            $relation->sync([]);
            return;
        }

        $first = reset($items);
        $ids = is_array($first) ? array_column($items, 'id') : $items;
        $relation->sync($ids);
    }

    /**
     * Strips standard frontend UI keys and virtual attributes before create/update.
     */
    protected function cleanPayload(array $input, array $extraExcept = []): array
    {
        $baseExcept = ['id', 'status', 'can_edit', 'can_delete', 'role', 'updated'];
        return Arr::except($input, array_merge($baseExcept, $extraExcept));
    }
}
