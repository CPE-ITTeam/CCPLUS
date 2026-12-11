<?php

namespace App\Services\Dev;

class DatasetConfigPatcher
{
    public function patch(string $dataset, string $name, array $rawKvPairs, array $fieldDefaults = []): array
    {
        $path = resource_path('js/config/datasetConfig.js');
        $src = is_file($path) ? file_get_contents($path) : '';

        if ($src === '') {
            return ['error' => 'datasetConfig.js not found', 'code' => 500];
        }

        $parsedKv = [];
        foreach ($rawKvPairs as $k => $v) {
            $parsedKv[$k] = $this->parseVal($v);
        }

        $result = $this->patchFieldInSource($src, $dataset, $name, $parsedKv, $fieldDefaults);

        if (isset($result['src']) && $result['src'] !== $src) {
            file_put_contents($path, $result['src']);
        }

        return $result;
    }

    public function patchMany(string $dataset, array $updates): array
    {
        $path = resource_path('js/config/datasetConfig.js');
        $src = is_file($path) ? file_get_contents($path) : '';

        if ($src === '') {
            return ['error' => 'datasetConfig.js not found', 'code' => 500];
        }

        foreach ($updates as $fieldName => $kvPairs) {
            $result = $this->patchFieldInSource($src, $dataset, $fieldName, $kvPairs, []);
            if (isset($result['error'])) {
                return $result;
            }
            $src = $result['src'];
        }

        file_put_contents($path, $src);

        return ['src' => $src];
    }

    public function parseVal(mixed $val): mixed
    {
        if ($val === '' || $val === null) return null;
        if ($val === 'true' || $val === true) return true;
        if ($val === 'false' || $val === false) return false;
        if (is_numeric($val)) return (int) $val;
        if (is_string($val) && str_contains($val, ',')) {
            return array_values(array_filter(array_map('trim', explode(',', $val))));
        }

        return $val;
    }

    public function extractLabelKey(string $dataset, string $name): ?string
    {
        $path = resource_path('js/config/datasetConfig.js');
        $src = is_file($path) ? file_get_contents($path) : '';
        if ($src === '') {
            return null;
        }

        $setupPos = strpos($src, 'rawTableSetup');
        if ($setupPos === false) {
            return null;
        }

        if (!preg_match('/\b' . preg_quote($dataset, '/') . '\s*:\s*\{/', $src, $dsMatch, PREG_OFFSET_CAPTURE, $setupPos)) {
            return null;
        }

        $dsStart = $dsMatch[0][1];
        $dsEnd = $this->findClosingBrace($src, strpos($src, '{', $dsStart));
        if ($dsEnd === -1) {
            return null;
        }

        $dsSlice = substr($src, $dsStart, $dsEnd - $dsStart + 1);
        if (!preg_match('/\bname\s*:\s*(["\'])' . preg_quote($name, '/') . '\1/', $dsSlice, $nameMatch, PREG_OFFSET_CAPTURE)) {
            return null;
        }

        $fieldOpen = strrpos(substr($dsSlice, 0, $nameMatch[0][1]), '{');
        $fieldClose = $this->findClosingBrace($dsSlice, $fieldOpen);
        if ($fieldOpen === false || $fieldClose === -1) {
            return null;
        }

        $fieldObj = substr($dsSlice, $fieldOpen, $fieldClose - $fieldOpen + 1);
        if (preg_match('/get\s+label\s*\(\s*\)\s*\{[^}]*\bt\(\s*["\']([a-zA-Z0-9_]+\.[a-zA-Z0-9_]+)["\']/', $fieldObj, $m)) {
            return $m[1];
        }

        return null;
    }

    private function patchFieldInSource(string $src, string $dataset, string $name, array $kvPairs, array $fieldDefaults): array
    {
        $setupPos = strpos($src, 'rawTableSetup');
        if ($setupPos === false) {
            return ['error' => 'rawTableSetup not found', 'code' => 500];
        }

        if (!preg_match('/\b' . preg_quote($dataset, '/') . '\s*:\s*\{/', $src, $dsMatch, PREG_OFFSET_CAPTURE, $setupPos)) {
            return ['error' => "Dataset '{$dataset}' not found", 'code' => 404];
        }

        $dsStart = $dsMatch[0][1];
        $dsOpenBrace = strpos($src, '{', $dsStart);
        $dsEnd = $this->findClosingBrace($src, $dsOpenBrace);
        if ($dsEnd === -1) {
            return ['error' => 'Malformed dataset block', 'code' => 500];
        }

        $dsSlice = substr($src, $dsStart, $dsEnd - $dsStart + 1);

        if (!preg_match('/\bname\s*:\s*(["\'])' . preg_quote($name, '/') . '\1/', $dsSlice, $nameMatch, PREG_OFFSET_CAPTURE)) {
            return ['error' => "Field '{$name}' not found in '{$dataset}'", 'code' => 404];
        }

        $nameOffsetInSlice = $nameMatch[0][1];
        $fieldOpenInSlice = strrpos(substr($dsSlice, 0, $nameOffsetInSlice), '{');
        $fieldCloseInSlice = $this->findClosingBrace($dsSlice, $fieldOpenInSlice);

        if ($fieldOpenInSlice === false || $fieldCloseInSlice === -1) {
            return ['error' => 'Malformed field object', 'code' => 500];
        }

        $fieldObj = substr($dsSlice, $fieldOpenInSlice, $fieldCloseInSlice - $fieldOpenInSlice + 1);
        $indent = preg_match('/\n([ \t]+)\w+\s*:/', $fieldObj, $indMatch) ? $indMatch[1] : '        ';

        foreach ($kvPairs as $k => $parsed) {
            $getterPattern = '/(^|\n)([ \t]*)get\s+' . preg_quote($k, '/') . '\s*\(\s*\)\s*\{[^\}]*\}\s*,?/m';
            $keyPattern = '/(^|\n)([ \t]*)' . preg_quote($k, '/') . '\s*:\s*([^,\n\{]+|\[[^\]]*\]|\{[^\}]*\})\s*,?/m';
            $hasGetter = preg_match($getterPattern, $fieldObj);
            $existsInObj = $hasGetter || preg_match($keyPattern, $fieldObj);
            $activePattern = $hasGetter ? $getterPattern : $keyPattern;

            // Write `get label() { return t("..."); }` when assigning a translation key
            if ($k === 'labelKey') {
                $labelGetterPattern = '/(^|\n)([ \t]*)get\s+label\s*\(\s*\)\s*\{[^\}]*\}\s*,?/m';
                $labelPlainPattern = '/(^|\n)([ \t]*)label\s*:\s*[^,\n\{]+\s*,?/m';
                if ($parsed === null || $parsed === '') {
                    continue;
                }
                $keyLiteral = json_encode((string) $parsed, JSON_UNESCAPED_SLASHES);
                $getterReplacement = "\n{$indent}get label() {\n{$indent}  return t({$keyLiteral});\n{$indent}},";
                if (preg_match($labelGetterPattern, $fieldObj)) {
                    $fieldObj = preg_replace($labelGetterPattern, $getterReplacement, $fieldObj, 1);
                } elseif (preg_match($labelPlainPattern, $fieldObj)) {
                    $fieldObj = preg_replace($labelPlainPattern, $getterReplacement, $fieldObj, 1);
                } else {
                    $closingIndent = preg_match('/\n([ \t]*)\}\s*$/', $fieldObj, $cMatch) ? $cMatch[1] : '      ';
                    $fieldObj = preg_replace('/\n?[ \t]*\}\s*$/', "{$getterReplacement}\n{$closingIndent}}", $fieldObj, 1);
                }
                continue;
            }

            if ($k === 'label' && $hasGetter) {
                continue;
            }

            if ($k === 'type' && ($parsed === null || $parsed === '')) {
                continue;
            }

            if ((array_key_exists($k, $fieldDefaults) && $parsed === $fieldDefaults[$k] && !in_array($k, ['type', 'searchable'], true)) || ($parsed === null && $k !== 'header')) {
                if ($existsInObj) {
                    $fieldObj = preg_replace($activePattern, '$1', $fieldObj, 1);
                }
                continue;
            }

            $jsLiteral = $this->formatJsVal($parsed);
            if ($existsInObj) {
                $fieldObj = preg_replace($activePattern, '$1$2' . $k . ': ' . $jsLiteral . ',', $fieldObj, 1);
            } else {
                $closingIndent = preg_match('/\n([ \t]*)\}\s*$/', $fieldObj, $cMatch) ? $cMatch[1] : '      ';
                $fieldObj = preg_replace('/\n?[ \t]*\}\s*$/', "\n{$indent}{$k}: {$jsLiteral},\n{$closingIndent}}", $fieldObj, 1);
            }
        }

        $updatedDsSlice = substr($dsSlice, 0, $fieldOpenInSlice) . $fieldObj . substr($dsSlice, $fieldCloseInSlice + 1);

        return [
            'src' => substr($src, 0, $dsStart) . $updatedDsSlice . substr($src, $dsEnd + 1),
        ];
    }

    private function findClosingBrace(string $text, int $openBracePos): int
    {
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
            if ($ch === '{') {
                $depth++;
            } elseif ($ch === '}') {
                $depth--;
                if ($depth === 0) {
                    return $i;
                }
            }
        }

        return -1;
    }

    private function formatJsVal(mixed $val): string
    {
        if ($val === null) return 'null';
        if (is_bool($val)) return $val ? 'true' : 'false';
        if (is_int($val) || is_float($val)) return (string) $val;
        if (is_array($val)) return json_encode(array_values($val), JSON_UNESCAPED_SLASHES);

        return json_encode((string) $val, JSON_UNESCAPED_SLASHES);
    }
}
