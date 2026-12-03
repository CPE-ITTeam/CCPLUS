<?php

namespace App\Services;

use App\Models\Connection;
use App\Models\Credential;
use App\Models\GlobalProvider;
use App\Models\Institution;
use App\Models\InstitutionGroup;

class CredentialStubber
{
    /**
     * Ensure an Incomplete placeholder credential exists for a single (inst_id, globalProv) pair.
     */
    public static function ensurePlaceholder(int $instId, GlobalProvider $gp): ?Credential
    {
        if ($instId <= 1 || !$gp->is_active) {
            return null;
        }

        $existing = Credential::where('inst_id', $instId)
            ->where('prov_id', $gp->id)
            ->first();

        if ($existing) {
            return $existing;
        }

        $credential = new Credential();
        $credential->inst_id = $instId;
        $credential->prov_id = $gp->id;
        foreach ($gp->connectionFields() as $fld) {
            $credential->{$fld['name']} = !empty($fld['required']) ? '-required-' : null;
        }
        $credential->status = 'Incomplete';
        $credential->save();

        return $credential;
    }

    /**
     * Stub missing credentials for a newly created or updated Institution
     * across all consortium-wide connections (inst_id = 1) AND any group connections
     * for the institution's assigned groups.
     */
    public static function syncForInstitution(Institution $institution): int
    {
        if ($institution->id <= 1 || !$institution->is_active) {
            return 0;
        }

        $groupIds = $institution->institutionGroups()->pluck('institutiongroups.id')->all();

        $connections = Connection::with('globalProv')
            ->where('is_active', 1)
            ->where(function ($q) use ($groupIds) {
                $q->where(function ($sub) {
                    $sub->where('inst_id', 1)->whereNull('group_id');
                });
                if (!empty($groupIds)) {
                    $q->orWhereIn('group_id', $groupIds);
                }
            })
            ->get();

        $created = 0;
        foreach ($connections as $cnx) {
            if (!$cnx->globalProv || !$cnx->globalProv->is_active) {
                continue;
            }
            $before = Credential::where('inst_id', $institution->id)
                ->where('prov_id', $cnx->global_id)
                ->exists();
            if (!$before && self::ensurePlaceholder($institution->id, $cnx->globalProv)) {
                $created++;
            }
        }

        return $created;
    }

    /**
     * Stub missing credentials for a specific InstitutionGroup across all active
     * connections attached to that group (optionally limited to a single GlobalProvider).
     */
    public static function syncForGroup(InstitutionGroup $group, ?int $globalProvId = null): int
    {
        $connections = Connection::with('globalProv')
            ->where('is_active', 1)
            ->where('group_id', $group->id)
            ->when($globalProvId !== null, fn ($q) => $q->where('global_id', $globalProvId))
            ->get();

        if ($connections->isEmpty()) {
            return 0;
        }

        $instIds = $group->institutions()
            ->where('institutions.id', '>', 1)
            ->where('institutions.is_active', 1)
            ->pluck('institutions.id')
            ->all();

        $created = 0;
        foreach ($connections as $cnx) {
            if (!$cnx->globalProv || !$cnx->globalProv->is_active) {
                continue;
            }
            foreach ($instIds as $instId) {
                $before = Credential::where('inst_id', $instId)
                    ->where('prov_id', $cnx->global_id)
                    ->exists();
                if (!$before && self::ensurePlaceholder((int) $instId, $cnx->globalProv)) {
                    $created++;
                }
            }
        }

        return $created;
    }

    /**
     * Stub missing credentials for a GlobalProvider across either:
     * - all active member institutions (when $consoWide = true), or
     * - specific institution IDs and group IDs.
     */
    public static function syncForProvider(
        GlobalProvider $gp,
        bool $consoWide = false,
        array $instIds = [],
        array $groupIds = []
    ): int {
        if (!$gp->is_active) {
            return 0;
        }

        $targetInstIds = collect();

        if ($consoWide) {
            $targetInstIds = Institution::where('id', '>', 1)
                ->where('is_active', 1)
                ->pluck('id');
        } else {
            if (!empty($instIds)) {
                $targetInstIds = $targetInstIds->merge(
                    Institution::whereIn('id', $instIds)
                        ->where('id', '>', 1)
                        ->where('is_active', 1)
                        ->pluck('id')
                );
            }
            if (!empty($groupIds)) {
                $groups = InstitutionGroup::with(['institutions' => function ($q) {
                    $q->where('institutions.id', '>', 1)->where('institutions.is_active', 1);
                }])->whereIn('id', $groupIds)->get();

                foreach ($groups as $grp) {
                    $targetInstIds = $targetInstIds->merge($grp->institutions->pluck('id'));
                }
            }
        }

        $created = 0;
        foreach ($targetInstIds->unique() as $instId) {
            $before = Credential::where('inst_id', $instId)
                ->where('prov_id', $gp->id)
                ->exists();
            if (!$before && self::ensurePlaceholder((int) $instId, $gp)) {
                $created++;
            }
        }

        return $created;
    }

    /**
     * Delete Incomplete placeholder credentials for a GlobalProvider when its connections
     * are removed—never touching configured credentials or any credential with harvest logs.
     */
    public static function cleanupIncompleteForProvider(GlobalProvider $gp): int
    {
        $gp->load('connections.group.institutions');

        $coveredInstIds = collect();
        foreach ($gp->connections as $cnx) {
            if (!is_null($cnx->group_id) && $cnx->group) {
                $coveredInstIds = $coveredInstIds->merge($cnx->group->institutions->pluck('id'));
            } elseif ($cnx->inst_id == 1) {
                return 0;
            } elseif (!is_null($cnx->inst_id)) {
                $coveredInstIds->push($cnx->inst_id);
            }
        }

        $query = Credential::where('prov_id', $gp->id)
            ->where('status', 'Incomplete')
            ->whereDoesntHave('harvestLogs');


        $stillCovered = $coveredInstIds->unique()->values()->all();
        if (!empty($stillCovered)) {
            $query->whereNotIn('inst_id', $stillCovered);
        }

        return $query->delete();
    }
}
