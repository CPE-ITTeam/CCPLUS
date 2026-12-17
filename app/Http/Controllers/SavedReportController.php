<?php

namespace App\Http\Controllers;

use DB;
use App\Models\Consortium;
use App\Models\SavedReport;
use App\Models\Report;
use App\Models\ReportField;
use App\Models\ReportFilter;
use App\Models\Connection;
use App\Models\Platform;
use App\Models\Institution;
use App\Models\InstitutionGroup;
use App\Models\HarvestLog;
use App\Models\GlobalProvider;
use App\Models\Alert;
use App\Models\SystemAlert;
use App\Services\ReportService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class SavedReportController extends BaseController
{
    protected string $modelClass = SavedReport::class;
    protected string $modelLabel = 'Saved report';

    /**
     * Return a listing of the resource.
     *
     * @return JSON
     */
    public function index()
    {
        // Return formatted array of saved user reports for the current user
        $report_data = SavedReport::formattedReports();

        return response()->json(['records' => $report_data], 200);
    }

    /**
     * Save a report configuration
     * --> IF $request includes a non-zero 'save_id', the request is treated as an update
     *
     * @param  \Illuminate\Http\Request  $request
     * @return JSON array
     */
    public function store(Request $request)
    {
        $this->validate($request, ['date_range'  => 'required', 'report_id' => 'required', 'fields' => 'required']);

        // Need somewhere to save it...
        if (!isset($request->title) && !isset($request->save_id)) {
            return response()->json(['result' => false, 'msg' => 'A name or ID of a saved report is required.']);
        }
        $input = $request->all();
        $input_fields = $input['fields'];
        $exZeros = (isset($input['zeros'])) ? $input['zeros'] : 0;
        $rptonly = (isset($input['rpt_only'])) ? $input['rpt_only'] : 0;

        // Pull the model for report_id (points to presets in global table), and get all fields
        $_report = Report::findorFail($input['report_id']);
        $all_fields = ReportField::get();

        // Get the saved report config
        $type = (!empty($input['save_id']) && intval($input['save_id']) > 0) ? 'update' : 'create';
        if ($type == 'update') {
            $saved_report = SavedReport::find(intval($input['save_id']));
            if (!$saved_report || !$saved_report->canManage()) {
                return response()->json(['result' => false, 'msg' => 'Cannot access saved report data']);
            }
            if (!empty($input['title'])) {
                $saved_report->title = $input['title'];
            }

            // -or- create a new config
        } else {
            $saved_report = new SavedReport();
            $saved_report->title = $input['title'];
            $saved_report->user_id = auth()->id();
            $saved_report->report_id = $input['report_id'];
        }

        // Build output fields and filters strings based on active columns/filters
        $filters = '';
        $save_fields = '';
        foreach ($input_fields as $key => $inputField) {
            if ($inputField['active']) {
                $field = $all_fields->where('id', $inputField['id'])->first();
                if ($field) {
                    $save_fields .= ($save_fields == '') ? '' : ',';
                    $save_fields .= $field->id;
                    // Filters are saved as ID:VALUE or ID:[VALUE,VALUE,...], separated by "+"
                    if ($field->reportFilter) {
                        // Check for an array (i.e. Providers, institutions, and platforms)
                        if (is_array($inputField['limit'])) {
                            if (sizeof($inputField['limit']) > 0) {
                                $_filt = '';
                                foreach ($inputField['limit'] as $val) {
                                    $_filt .= ($_filt == '') ? $val : ',' . $val;
                                }
                                $filters .= ($filters == '') ? '' : '+';
                                $filters .= $field->reportFilter->id . ":";
                                $filters .= "[" . $_filt . "]";
                            }
                        } else {
                            if ($inputField['limit'] > 0) {
                                $filters .= ($filters == '') ? '' : '+';
                                $filters .= $field->reportFilter->id;
                                $filters .= ":" . $inputField['limit'];
                            }
                        }
                    }
                }
            }
        }

        // Save record with fields, filters and dates
        $saved_report->fields = $save_fields;
        $saved_report->filters = $filters;
        $saved_report->date_range = $input['date_range'];
        $saved_report->ym_from = $input['from'];
        $saved_report->ym_to = $input['to'];
        $saved_report->format = $input['format'];
        $saved_report->rpt_only = (is_null($rptonly)) ? 0 : $rptonly;
        $saved_report->exclude_zeros = (is_null($exZeros)) ? 0 : $exZeros;
        $saved_report->save();

        $formatted = SavedReport::formattedReports($saved_report->id);
        $return_data = is_array($formatted) && isset($formatted[0]) ? $formatted[0] : $formatted;

        return response()->json(['result' => true, 'record' => $return_data, 'msg' => 'Configuration saved successfully']);
    }

    /**
     * Update basic metadata on an existing saved report (title, date_range, format, exclude_zeros).
     *
     * @param  \Illuminate\Http\Request  $request
     * @param  int  $id
     * @return \Illuminate\Http\JsonResponse
     */
    public function update(Request $request, $id)
    {
        $savedReport = SavedReport::findOrFail($id);
        if (!$savedReport->canManage()) {
            return response()->json(['result' => false, 'msg' => 'Update failed (403) - Forbidden'], 403);
        }

        $this->validate($request, [
            'title' => 'sometimes|required|string|max:255',
        ]);

        if ($request->has('title')) {
            $savedReport->title = $request->input('title');
        }
        if ($request->has('date_range')) {
            $savedReport->date_range = $request->input('date_range');
        }
        if ($request->has('format')) {
            $savedReport->format = $request->input('format');
        }
        if ($request->has('exclude_zeros')) {
            $exZeros = $request->input('exclude_zeros');
            $savedReport->exclude_zeros = ($exZeros === 'true' || $exZeros === true || $exZeros === 1 || $exZeros === '1') ? 1 : 0;
        }
        if ($request->has('rpt_only')) {
            $rptOnly = $request->input('rpt_only');
            $savedReport->rpt_only = ($rptOnly === 'true' || $rptOnly === true || $rptOnly === 1 || $rptOnly === '1') ? 1 : 0;
        }

        $savedReport->save();

        $formatted = SavedReport::formattedReports($savedReport->id);
        $record = is_array($formatted) && isset($formatted[0]) ? $formatted[0] : $formatted;

        return response()->json([
            'result' => true,
            'record' => $record,
            'msg' => 'Saved report updated successfully',
        ], 200);
    }


    /**
     * Return the result of running a previously saved report.
     *
     * @param  \Illuminate\Http\Request  $request
     * @param  \App\Models\SavedReport  $id
     * @return JSON # array of report records
     */
    public function execute(Request $request, $id, ReportService $reportService)
    {
        // Ensure current user allowed to request the report data
        $savedReport = SavedReport::with('report', 'report.parent', 'report.reportFields', 'report.reportFields.reportFilter')
            ->findOrFail($id);
        if (!$savedReport->canManage()) {
            return response()->json(['result' => false, 'msg' => 'Update failed (403) - Forbidden']);
        }
        if (!$savedReport->report) {
            return response()->json(['result' => false, 'msg' => 'Requested Report is undefined']);
        }

        // Preset filters in reportService
        $reportService->set('input_filters', $savedReport->filterBy());

        // Build an array of reportFields for ReportService
        $inherited = preg_split('/,/', $savedReport->fields);
        $fields = ReportField::whereIn('id', $inherited)->get();
        foreach ($fields as $fld) {
            $preset = (isset($fld->preset)) ? $fld->preset : null;
            $report_fields[$fld->qry_as] = array(
                'id' => $fld->id,
                'preset' => $preset,
                'is_metric' => $fld->is_metric,
                'metric_type' => $fld->metric_type,
                'qry_as' => $fld->qry_as,
                'active' => 1
            );
        }

        // Setup a Request object for the service class
        $args = array(
            'report' => $savedReport->report,
            'fields' => $report_fields,
            'format' => $savedReport->format,
            'from' => $savedReport->ym_from,
            'to' => $savedReport->ym_to,
            'RPTonly' => $savedReport->rpt_only,
            'zeros' => $savedReport->exclude_zeros
        );
        $request = Request::create('/api/usageData', 'POST', $args);

        // Call the service class to get the records
        $records = $reportService->reportData($request);

        return response()->json(['records' => $records], 200);
    }

    /**
     * Enforce authorization before BaseController deletes the saved report.
     */
    protected function canDeleteRecord(Model $report): bool|string
    {
        return $report->canManage()
            ? true
            : 'Update failed (403) - Forbidden';
    }
}
