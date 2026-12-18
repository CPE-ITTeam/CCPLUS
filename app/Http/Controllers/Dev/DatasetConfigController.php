<?php

namespace App\Http\Controllers\Dev;

use App\Http\Controllers\Controller;
use App\Services\Dev\DatasetConfigPatcher;
use App\Services\Dev\LocalePatcher;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DatasetConfigController extends Controller
{
    private const EDITABLE_KEYS = [
        'order',
        'tableOrder',
        'label',
        'labelKey',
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

    public function __construct(
        private DatasetConfigPatcher $patcher,
        private LocalePatcher $localePatcher
    ) {
    }

    public function update(Request $request): JsonResponse
    {
        abort_unless($request->user()?->isServerAdmin(), 403);

        $dataset = $request->input('dataset');
        $name = $request->input('name');

        if (!$dataset || !$name) {
            return response()->json(['result' => false, 'msg' => 'Missing dataset or field name'], 422);
        }

        $labelKey = trim((string) ($request->input('labelKey') ?? ''));
        if ($labelKey === '' && $request->exists('label')) {
            $labelKey = $this->patcher->extractLabelKey($dataset, $name) ?? '';
        }
        $rawKvPairs = [];
        foreach (self::EDITABLE_KEYS as $key) {
            if ($request->exists($key)) {
                $val = $request->input($key);

                // Ensure string 'true'/'false' from Vue switches become real booleans
                if (isset(self::FIELD_DEFAULTS[$key]) && is_bool(self::FIELD_DEFAULTS[$key]) && is_string($val)) {
                    $val = filter_var($val, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE) ?? $val;
                }

                $rawKvPairs[$key] = $val;
            }
        }


        $localeMsg = '';
        if ($labelKey !== '' && array_key_exists('label', $rawKvPairs)) {
            $newLabel = trim((string) ($rawKvPairs['label'] ?? ''));
            if ($newLabel !== '') {
                $locRes = $this->localePatcher->upsertKey($labelKey, $newLabel);
                if (isset($locRes['error'])) {
                    return response()->json(['result' => false, 'msg' => $locRes['error']], $locRes['code']);
                }
                $localeMsg = !empty($locRes['seeded_others'])
                    ? " + added {$labelKey} to en.js & seeded " . implode(', ', $locRes['seeded_others'])
                    : " + updated {$labelKey} in en.js";
            }
            unset($rawKvPairs['label']);
        }

        if (!empty($rawKvPairs)) {
            $res = $this->patcher->patch($dataset, $name, $rawKvPairs, self::FIELD_DEFAULTS);

            if (isset($res['error'])) {
                return response()->json(['result' => false, 'msg' => $res['error']], $res['code']);
            }
        }

        return response()->json([
            'result' => true,
            'msg'    => "Updated {$dataset}.{$name}" . ($localeMsg ?: ' in datasetConfig.js'),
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
