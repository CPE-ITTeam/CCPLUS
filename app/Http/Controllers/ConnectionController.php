<?php

namespace App\Http\Controllers;

use App\Models\Connection;
use App\Models\GlobalProvider;
use App\Models\Institution;
use App\Models\InstitutionGroup;
use App\Models\Report;
use App\Services\CredentialStubber;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;

class ConnectionController extends BaseController
{
    /**
     * Return provider connection data as JSON response.
     */
    /**
     * Return provider connection data as JSON response.
     */
    public function index(Request $request)
    {
        $thisUser = auth()->user();
        $consoAdmin = $thisUser->isConsoAdmin();

        $groupIds = [];
        if (!$thisUser->isAdmin()) {
            return $this->respondError(__('connections.forbidden_request'));
        }
        if (!$consoAdmin) {
            $groupIds = $thisUser->adminGroups();
        }

        $globals = GlobalProvider::with('connections', 'connections.reports')
            ->where('is_active', 1)
            ->orderBy('name', 'ASC')
            ->get();

        $nh_count = 0;
        $seen_codes = array(0);
        $connections = [];

        foreach ($globals as $global) {
            $rec = [
                'id'         => $global->id,
                'platform'   => $global->name,
                'can_edit'   => false,
                'can_delete' => false,
                'reports'    => $global->master_reports(),
                'result'     => null,
            ];

            $lastHarvest = $global->lastHarvest();
            $rec['result'] = $this->formatLastHarvestResult($lastHarvest);
            if (!$lastHarvest) {
                $nh_count++;
            } elseif (
                is_array($rec['result']) &&
                ($rec['result']['id'] ?? 0) > 0 &&
                !in_array($rec['result']['id'], $seen_codes)
            ) {
                $seen_codes[] = $rec['result']['id'];
            }

            if ($global->connections->count() > 0) {
                if ($consoAdmin) {
                    $rec['can_delete'] = true;
                } else {
                    foreach ($global->connections as $cnx) {
                        if ($cnx->canManage()) {
                            $rec['can_delete'] = true;
                            break;
                        }
                    }
                }
            }

            $hasConso = false;
            $hasGroup = false;
            $hasInst  = false;

            $enabledReports = $global->enabledReports();
            foreach ($enabledReports as $name => $rpt) {
                $prefix = strtolower($name);
                if ($rpt['conso'] || in_array(1, $rpt['insts'])) {
                    $rec[$prefix . '_insts'] = array(1);
                    $rec[$prefix . '_groups'] = [];
                    $hasConso = true;
                } else {
                    $rec[$prefix . '_insts'] = $rpt['insts'];
                    $rec[$prefix . '_groups'] = $rpt['groups'];
                    if (!empty($rpt['groups'])) {
                        $hasGroup = true;
                    }
                    if (!empty($rpt['insts'])) {
                        $hasInst = true;
                    }
                }

                $rec[$name] = $rpt;
                $cnxCount = count($rpt['insts']) + count($rpt['groups']);
                $rec[$name]['requested'] = ($cnxCount > 0);

                if (!$rec[$name]['available']) {
                    $rec[$name]['sortval'] = 4;
                } elseif ($rec[$name]['conso']) {
                    $rec[$name]['sortval'] = 1;
                } else {
                    $rec[$name]['sortval'] = $rec[$name]['requested'] ? 3 : 2;
                }
            }

            $scopes = [];
            if ($hasConso) $scopes[] = 'Conso';
            if ($hasGroup) $scopes[] = 'Group';
            if ($hasInst)  $scopes[] = 'Inst';
            $rec['conso'] = implode(', ', $scopes);

            $connections[] = $rec;
        }

        $options = ['results' => []];
        sort($seen_codes);
        foreach ($seen_codes as $code) {
            $options['results'][] = ['result' => ($code > 0) ? $code : 'Success'];
        }
        if ($nh_count > 0) {
            $options['results'][] = ['result' => 'No Harvests'];
        }

        $mapGroup = fn($g) => [
            'id'        => $g->id,
            'name'      => $g->name,
            'type_name' => $g->typeRestriction ? $g->typeRestriction->name : null,
        ];

        if ($consoAdmin) {
            $options['institutions'] = Institution::where('is_active', 1)->orderBy('name', 'ASC')->get(['id', 'name']);
            $options['groups'] = InstitutionGroup::with('typeRestriction')->orderBy('name', 'ASC')->get()->map($mapGroup)->values();
        } else {
            $inst_ids = $thisUser->adminInsts();
            $options['institutions'] = Institution::where('is_active', 1)->whereIn('id', $inst_ids)->orderBy('name', 'ASC')->get(['id', 'name']);
            $options['groups'] = InstitutionGroup::with('typeRestriction')->whereIn('id', $groupIds)->orderBy('name', 'ASC')->get()->map($mapGroup)->values();
        }
        $options['reports'] = Report::where('parent_id', 0)->orderBy('dorder', 'ASC')->get(['id', 'name']);

        return response()->json(['records' => $connections, 'options' => $options, 'result' => true], 200);
    }

    /**
     * Store newly added report connections (delegates to access).
     */
    public function store(Request $request)
    {
        return $this->access($request);
    }

    /**
     * Set/update report access and availability.
     */
    public function access(Request $request)
    {
        $thisUser = auth()->user();
        $consoAdmin = $thisUser->isConsoAdmin();

        $this->validate($request, ['id' => 'required', 'flags' => 'required']);
        $input = $request->all();

        $flags = $input['flags'];
        if (!isset($flags['conso']) || !isset($flags['available'])) {
            return $this->respondError(__('connections.invalid_access_values'));
        }

        $reportNames = [];
        if (!empty($input['repts']) && is_array($input['repts'])) {
            $reportNames = $input['repts'];
        } elseif (!empty($input['rept'])) {
            $reportNames = is_array($input['rept']) ? $input['rept'] : [$input['rept']];
        }
        if (empty($reportNames)) {
            return $this->respondError(__('connections.unknown_report'));
        }

        $reports = Report::whereIn('name', $reportNames)->get(['id', 'name']);
        if ($reports->isEmpty()) {
            return $this->respondError(__('connections.unknown_report'));
        }

        $gp = GlobalProvider::with('connections', 'connections.reports')->where('id', $input['id'])->first();
        if (!$gp) {
            return $this->respondError(__('connections.platform_ref_error'));
        }

        $newCnx = ['global_id' => $gp->id, 'is_active' => $gp->is_active, 'inst_id' => 1, 'group_id' => null];
        $consoCnx = $gp->connections->where('inst_id', 1)->whereNull('group_id')->first();
        $conso_ids = $consoCnx ? $consoCnx->reports->pluck('id')->toArray() : [];
        $adminInsts = $thisUser->adminInsts();
        $adminGroups = $thisUser->adminGroups();

        foreach ($reports as $report) {
            if ($consoAdmin && $flags['conso']) {
                if (!$consoCnx) {
                    $newCnx['inst_id'] = 1;
                    $newCnx['group_id'] = null;
                    $consoCnx = Connection::create($newCnx);
                    $gp->connections->push($consoCnx);
                }
                if (!in_array($report->id, $conso_ids)) {
                    $consoCnx->reports()->attach($report->id);
                    $conso_ids[] = $report->id;
                }
                $gp->updateReports($conso_ids, 'detach');

                $flags['insts'] = [1];
                $flags['groups'] = [];
            } else {
                foreach ($flags['insts'] as $inst) {
                    if ($consoAdmin || in_array($inst, $adminInsts)) {
                        $cnx = $gp->connections->where('inst_id', $inst)->whereNull('group_id')->first();
                        if (!$cnx) {
                            $newCnx['inst_id'] = $inst;
                            $newCnx['group_id'] = null;
                            $cnx = Connection::create($newCnx);
                            $gp->connections->push($cnx);
                        }
                        if (!in_array($report->id, $cnx->reports->pluck('id')->toArray())) {
                            $cnx->reports()->attach($report->id);
                        }
                    }
                }

                $newCnx['inst_id'] = 1;
                foreach ($flags['groups'] as $group) {
                    if ($consoAdmin || in_array($group, $adminGroups)) {
                        $cnx = $gp->connections->where('group_id', $group)->first();
                        if (!$cnx) {
                            $newCnx['group_id'] = $group;
                            $cnx = Connection::create($newCnx);
                            $gp->connections->push($cnx);
                        }
                        if (!in_array($report->id, $cnx->reports->pluck('id')->toArray())) {
                            $cnx->reports()->attach($report->id);
                        }
                    }
                }
            }

            $current_insts = $gp->connectedInstitutions();
            $current_groups = $gp->connectedGroups();
            $del_insts = $consoAdmin ? array_diff($current_insts, $flags['insts']) : array_diff($adminInsts, $flags['insts']);
            $del_groups = $consoAdmin ? array_diff($current_groups, $flags['groups']) : array_diff($adminGroups, $flags['groups']);

            foreach ($gp->connections as $cnx) {
                if (!$cnx->canManage()) {
                    continue;
                }
                if (!is_null($cnx->group_id)) {
                    if (in_array($cnx->group_id, $del_groups)) {
                        $cnx->reports()->detach($report->id);
                    }
                } elseif (!is_null($cnx->inst_id)) {
                    if (in_array($cnx->inst_id, $del_insts)) {
                        if ($cnx->inst_id == 1) {
                            $gp->updateReports([$report->id], 'attach');
                        }
                        $cnx->reports()->detach($report->id);
                    }
                }
                if ($cnx->reports()->count() === 0) {
                    $cnx->delete();
                }
            }
        }

        $flags['requested'] = (!$flags['conso'] && (count($flags['insts']) + count($flags['groups'])) > 0);

        CredentialStubber::syncForProvider(
            $gp,
            (bool) ($consoAdmin && $flags['conso']),
            $flags['insts'] ?? [],
            $flags['groups'] ?? []
        );

        return $this->respondSuccess(__('connections.access_updated'), $flags);
    }


    /**
     * Remove connections to a given platform.
     */
    public function destroy($id)
    {
        $thisUser = auth()->user();
        abort_unless($thisUser->hasAnyRole(['Admin']), 403);

        $platform = GlobalProvider::with('connections')->findOrFail($id);

        $num_deleted = 0;
        foreach ($platform->connections as $cnx) {
            if ($cnx->canManage()) {
                $cnx->delete();
                $num_deleted++;
            }
        }
        if ($num_deleted === 0) {
            return $this->respondError(__('connections.none_deleted'));
        }

        CredentialStubber::cleanupIncompleteForProvider($platform);

        $msg = ($num_deleted === 1)
            ? __('connections.deleted_single')
            : __('connections.deleted_multiple', ['count' => $num_deleted]);

        return $this->respondSuccess($msg);
    }

    /**
     * Import connections from a CSV to the database.
     */
    public function import(Request $request)
    {
        $thisUser = auth()->user();
        abort_unless($thisUser->hasAnyRole(['Admin']), 403);

        $parsed = $this->parseMappedCsvUpload($request, [
            'platform_id' => ['Platform ID', 'ID', 'CC+ System ID', 'Global ID', 'fields.ccplus_system_id', 'fields.platform_id'],
            'platform'    => ['Platform', 'Platform Name', 'fields.platform'],
            'pr_insts'    => ['PR Institutions', 'PR Insts', 'fields.pr_insts'],
            'pr_groups'   => ['PR Groups', 'fields.pr_groups'],
            'dr_insts'    => ['DR Institutions', 'DR Insts', 'fields.dr_insts'],
            'dr_groups'   => ['DR Groups', 'fields.dr_groups'],
            'tr_insts'    => ['TR Institutions', 'TR Insts', 'fields.tr_insts'],
            'tr_groups'   => ['TR Groups', 'fields.tr_groups'],
            'ir_insts'    => ['IR Institutions', 'IR Insts', 'fields.ir_insts'],
            'ir_groups'   => ['IR Groups', 'fields.ir_groups'],
        ]);

        if (isset($parsed['error'])) {
            return $this->respondError($parsed['error']);
        }

        $consoAdmin = $thisUser->isConsoAdmin();
        $adminInsts = $thisUser->adminInsts();
        $adminGroups = $thisUser->adminGroups();
        $all_platforms = GlobalProvider::get(['id', 'name', 'master_reports']);

        $rpt_columns = [
            3 => ['insts' => 'pr_insts', 'groups' => 'pr_groups'],
            2 => ['insts' => 'dr_insts', 'groups' => 'dr_groups'],
            1 => ['insts' => 'tr_insts', 'groups' => 'tr_groups'],
            4 => ['insts' => 'ir_insts', 'groups' => 'ir_groups'],
        ];

        $cnx_skipped = 0;
        $cnx_updated = 0;
        $cnx_created = 0;
        $cnx_deleted = 0;

        foreach ($parsed['rows'] as $row) {
            $_id = $row['platform_id'] ?? '';
            $_platName = $row['platform'] ?? '';

            $platform = null;
            if ($_id !== '' && is_numeric($_id)) {
                $platform = $all_platforms->where('id', intval($_id))->first();
            } elseif ($_platName !== '') {
                $platform = $all_platforms->first(fn($p) => strcasecmp($p->name, $_platName) === 0);
            }

            if (!$platform) {
                $cnx_skipped++;
                continue;
            }

            $platId = $platform->id;
            $connections = Connection::with('reports')
                ->where('global_id', $platId)
                ->when(!$consoAdmin, function ($qry) use ($adminInsts, $adminGroups) {
                    $qry->whereIn('inst_id', $adminInsts)
                        ->orWhereIn('group_id', $adminGroups);
                })
                ->get();

            $keep_insts = [];
            $keep_groups = [];
            $_created = false;
            $_updated = false;

            foreach ($rpt_columns as $master_id => $keys) {
                $hasInstCol = array_key_exists($keys['insts'], $row);
                $hasGroupCol = array_key_exists($keys['groups'], $row);
                if (!$hasInstCol && !$hasGroupCol) {
                    continue;
                }

                $rpt_connections = $connections->map(function ($conn) use ($master_id) {
                    if (in_array($master_id, $conn->reports->pluck('id')->toArray())) {
                        return ['id' => $conn->id, 'inst_id' => $conn->inst_id, 'group_id' => $conn->group_id];
                    }
                    return null;
                })->filter()->toArray();

                if (!in_array($master_id, $platform->master_reports())) {
                    continue;
                }

                $rawInsts = $row[$keys['insts']] ?? '';
                $insts = $rawInsts !== '' ? array_map('intval', preg_split('/\s*,\s*/', $rawInsts)) : [];
                $insts = array_filter($insts, fn($v) => $v > 0);

                $conso = false;
                if (count($insts) > 0) {
                    if (in_array(1, $insts) && $consoAdmin) {
                        $insts = array(1);
                    }
                    $keep_insts = array_unique(array_merge($keep_insts, $insts));
                    foreach ($insts as $inst_id) {
                        if ($consoAdmin || in_array($inst_id, $adminInsts)) {
                            $cnx = $connections->where('inst_id', $inst_id)->first();
                            if (!$cnx) {
                                $cnx = Connection::create(['global_id' => $platId, 'is_active' => 1, 'inst_id' => $inst_id]);
                                $cnx->reports()->attach($master_id);
                                $connections->push($cnx);
                                $_created = true;
                                if ($inst_id === 1) {
                                    $conso = true;
                                }
                                continue;
                            }
                            if (!in_array($master_id, $cnx->reports->pluck('id')->toArray())) {
                                $cnx->reports()->attach($master_id);
                                $_updated = true;
                            }
                            if ($inst_id === 1) {
                                $conso = true;
                            }
                        }
                    }
                }

                $rawGroups = $row[$keys['groups']] ?? '';
                $groups = (!$conso && $rawGroups !== '') ? array_map('intval', preg_split('/\s*,\s*/', $rawGroups)) : [];
                $groups = array_filter($groups, fn($v) => $v > 0);

                if (count($groups) > 0) {
                    $keep_groups = array_unique(array_merge($keep_groups, $groups));
                    foreach ($groups as $group_id) {
                        if ($consoAdmin || in_array($group_id, $adminGroups)) {
                            $cnx = $connections->where('group_id', $group_id)->first();
                            if (!$cnx) {
                                $cnx = Connection::create(['global_id' => $platId, 'is_active' => 1, 'group_id' => $group_id]);
                                $cnx->reports()->attach($master_id);
                                $connections->push($cnx);
                                $_created = true;
                                continue;
                            }
                            if (!in_array($master_id, $cnx->reports->pluck('id')->toArray())) {
                                $cnx->reports()->attach($master_id);
                                $_updated = true;
                            }
                        }
                    }
                }

                foreach ($rpt_connections as $rcnx) {
                    $cnx = $connections->where('id', $rcnx['id'])->first();
                    if ($cnx && !in_array($cnx->inst_id, $insts) && !in_array($cnx->group_id, $groups)) {
                        $cnx->reports()->detach($master_id);
                    }
                }
            }

            $cnx_created += $_created ? 1 : 0;
            $cnx_updated += ($_updated && !$_created) ? 1 : 0;

            foreach ($connections as $cnx) {
                $cnx->load('reports');
                if (
                    $cnx->reports->count() === 0 ||
                    (!is_null($cnx->inst_id) && !in_array($cnx->inst_id, $keep_insts)) ||
                    (!is_null($cnx->group_id) && !in_array($cnx->group_id, $keep_groups))
                ) {
                    $cnx->delete();
                    $cnx_deleted++;
                }
            }
        }

        $msg = $this->formatImportSummary(
            __('connections.import_success'),
            $cnx_updated,
            $cnx_created,
            $cnx_deleted,
            $cnx_skipped
        );

        return $this->respondSuccess($msg);
    }

    /**
     * Format a GlobalProvider record for the connections table.
     */
    private function formatConnectionRow(GlobalProvider $global, bool $consoAdmin): array
    {
        $rec = [
            'id'         => $global->id,
            'platform'   => $global->name,
            'can_edit'   => false,
            'can_delete' => false,
            'reports'    => $global->master_reports(),
            'result'     => null,
        ];

        $lastHarvest = $global->lastHarvest();
        $rec['result'] = $this->formatLastHarvestResult($lastHarvest);

        if ($global->connections->count() > 0) {
            if ($consoAdmin) {
                $rec['can_delete'] = true;
            } else {
                foreach ($global->connections as $cnx) {
                    if ($cnx->canManage()) {
                        $rec['can_delete'] = true;
                        break;
                    }
                }
            }
        }

        $hasConso = false;
        $hasGroup = false;
        $hasInst  = false;

        $enabledReports = $global->enabledReports();
        foreach ($enabledReports as $name => $rpt) {
            $prefix = strtolower($name);
            if ($rpt['conso'] || in_array(1, $rpt['insts'])) {
                $rec[$prefix . '_insts'] = [1];
                $rec[$prefix . '_groups'] = [];
                $hasConso = true;
            } else {
                $rec[$prefix . '_insts'] = $rpt['insts'];
                $rec[$prefix . '_groups'] = $rpt['groups'];
                if (!empty($rpt['groups'])) {
                    $hasGroup = true;
                }
                if (!empty($rpt['insts'])) {
                    $hasInst = true;
                }
            }

            $rec[$name] = $rpt;
            $cnxCount = count($rpt['insts']) + count($rpt['groups']);
            $rec[$name]['requested'] = ($cnxCount > 0);

            if (!$rec[$name]['available']) {
                $rec[$name]['sortval'] = 4;
            } elseif ($rec[$name]['conso']) {
                $rec[$name]['sortval'] = 1;
            } else {
                $rec[$name]['sortval'] = $rec[$name]['requested'] ? 3 : 2;
            }
        }

        $scopes = [];
        if ($hasConso) $scopes[] = 'Conso';
        if ($hasGroup) $scopes[] = 'Group';
        if ($hasInst)  $scopes[] = 'Inst';
        $rec['conso'] = implode(', ', $scopes);

        return $rec;
    }

    /**
     * Bulk connect a report or disconnect selected platforms.
     */
    public function bulk(Request $request)
    {
        $thisUser = auth()->user();
        if (!$thisUser->isAdmin()) {
            return $this->respondError(__('connections.forbidden_request'));
        }
        $consoAdmin = $thisUser->isConsoAdmin();

        $this->validate($request, [
            'action' => 'required|string',
            'ids'    => 'required|array|min:1',
        ]);

        $action = $request->input('action');
        $ids = $request->input('ids');

        if ($action === 'Disconnect All') {
            $platforms = GlobalProvider::with('connections', 'connections.reports')->whereIn('id', $ids)->get();
            $affected = [];
            foreach ($platforms as $platform) {
                $deleted = false;
                foreach ($platform->connections as $cnx) {
                    if ($cnx->canManage()) {
                        $cnx->delete();
                        $deleted = true;
                    }
                }
                if ($deleted) {
                    CredentialStubber::cleanupIncompleteForProvider($platform);
                    $fresh = GlobalProvider::with('connections', 'connections.reports')->find($platform->id);
                    if ($fresh) {
                        $affected[] = $this->formatConnectionRow($fresh, $consoAdmin);
                    }
                }
            }
            return $this->respondSuccess(__('connections.bulk_disconnected', ['count' => count($affected)]), [
                'affectedItems' => $affected,
            ]);
        }

        if (str_starts_with($action, 'Connect ')) {
            $reptName = trim(substr($action, 8));
            $flags = $request->input('flags', []);
            $affected = [];

            foreach ($ids as $id) {
                $gp = GlobalProvider::with('connections', 'connections.reports')->find($id);
                if (!$gp) {
                    continue;
                }
                $enabled = $gp->enabledReports();
                if (empty($enabled[$reptName]['available'])) {
                    continue;
                }

                $subRequest = new Request([
                    'id'    => $id,
                    'rept'  => $reptName,
                    'repts' => [$reptName],
                    'flags' => $flags,
                ]);
                $res = $this->access($subRequest)->getData(true);
                if (!empty($res['result'])) {
                    $fresh = GlobalProvider::with('connections', 'connections.reports')->find($id);
                    if ($fresh) {
                        $affected[] = $this->formatConnectionRow($fresh, $consoAdmin);
                    }
                }
            }

            return $this->respondSuccess(__('connections.bulk_connected', ['count' => count($affected), 'report' => $reptName]), [
                'affectedItems' => $affected,
            ]);
        }
        return $this->respondError(__('messages.invalid_bulk_action'));
    }

    /**
     * Build the unified `result` payload expected by HarvestResultCell.vue.
     */
    private function formatLastHarvestResult(?\App\Models\HarvestLog $lastHarvest): mixed
    {
        if (!$lastHarvest) {
            return 'No Harvests';
        }
        if ($lastHarvest->status === 'Success' || (int) ($lastHarvest->error_id ?? 0) === 0) {
            return 'Success';
        }

        $errorId = (int) $lastHarvest->error_id;
        $lastFailed = $lastHarvest->failedHarvests?->sortByDesc('created_at')->first();
        $err = $lastHarvest->lastError ? $lastHarvest->lastError->toArray() : [];
        $err['id'] = $errorId;
        $err['detail'] = $lastFailed->detail ?? '';
        $err['help_url'] = $lastFailed->help_url ?? '';
        $err['process_step'] = $lastFailed->process_step ?? '';
        $err['noretries'] = ($lastHarvest->status === 'NoRetries');
        $err['counter_url'] = ($lastHarvest->release === '5.1')
            ? 'https://countermetrics.org'
            : 'https://projectcounter.org';

        if (in_array($errorId, [3030, 3050, 3060, 3061, 3062, 3063, 9030], true)) {
            $err['color'] = 'success';
        } elseif (in_array($errorId, [1030, 2000, 2010, 2020, 9100], true)) {
            $err['color'] = 'warning';
        } elseif (in_array($errorId, [1000, 1010, 1011, 1020, 3031], true)) {
            $err['color'] = 'info';
        } elseif (in_array($errorId, [9200, 9300], true)) {
            $err['color'] = 'secondary';
        } else {
            $err['color'] = 'error';
        }

        return $err;
    }
}
