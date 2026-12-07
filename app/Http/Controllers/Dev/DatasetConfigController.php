<?php

namespace App\Http\Controllers\Dev;

use App\Http\Controllers\Controller;
use App\Services\Dev\DatasetConfigPatcher;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DatasetConfigController extends Controller
{
    private const EDITABLE_KEYS = [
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

    private const FIELD_DEFAULTS = [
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

    public function __construct(private DatasetConfigPatcher $patcher)
    {
    }

    public function update(Request $request): JsonResponse
    {
        abort_unless($request->user()?->isServerAdmin(), 403);

        $dataset = $request->input('dataset');
        $name = $request->input('name');

        if (!$dataset || !$name) {
            return response()->json(['result' => false, 'msg' => 'Missing dataset or field name'], 422);
        }

        $rawKvPairs = [];
        foreach (self::EDITABLE_KEYS as $key) {
            if ($request->exists($key)) {
                $rawKvPairs[$key] = $request->input($key);
            }
        }

        $res = $this->patcher->patch($dataset, $name, $rawKvPairs, self::FIELD_DEFAULTS);

        if (isset($res['error'])) {
            return response()->json(['result' => false, 'msg' => $res['error']], $res['code']);
        }

        return response()->json([
            'result' => true,
            'msg'    => "Updated {$dataset}.{$name} in datasetConfig.js",
            'record' => $request->all(),
        ]);
    }

    public function reorder(Request $request): JsonResponse
    {
        abort_unless($request->user()?->isServerAdmin(), 403);

        $dataset = $request->input('dataset');
        $orderKey = $request->input('orderKey', 'order');
        $items = $request->input('items', []);

        if (!$dataset || !in_array($orderKey, ['order', 'tableOrder'], true) || !is_array($items)) {
            return response()->json(['result' => false, 'msg' => 'Invalid reorder payload'], 422);
        }

        $updates = [];
        foreach ($items as $entry) {
            $fieldName = $entry['name'] ?? null;
            $pos = isset($entry['position']) ? (int) $entry['position'] : null;

            if ($fieldName && $pos !== null) {
                $updates[$fieldName] = [$orderKey => $pos];
            }
        }

        $res = $this->patcher->patchMany($dataset, $updates);

        if (isset($res['error'])) {
            return response()->json(['result' => false, 'msg' => $res['error']], $res['code']);
        }

        return response()->json([
            'result' => true,
            'msg'    => "Reordered {$dataset} ({$orderKey}) in datasetConfig.js",
        ]);
    }
}
