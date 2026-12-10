<?php

namespace App\Services\Dev;

class LocalePatcher
{
    private const LOCALES = ['en', 'de', 'es', 'fi', 'fr', 'hu'];

    /**
     * Update a translation key in en.js, seed brand-new keys into other locales,
     * and flag existing translations with // TODO: translate when English changes.
     */
    public function upsertKey(string $dotKey, string $englishValue): array
    {
        if (!preg_match('/^([a-zA-Z0-9_]+)\.([a-zA-Z0-9_]+)$/', trim($dotKey), $m)) {
            return ['error' => "Invalid translation key '{$dotKey}' (expected section.key)", 'code' => 422];
        }

        [, $section, $leafKey] = $m;

        $enResult = $this->patchLocaleFile('en', $section, $leafKey, $englishValue, false);
        if (isset($enResult['error'])) {
            return $enResult;
        }

        $seededOthers = [];
        $flaggedOthers = [];

        if (!empty($enResult['is_new']) || !empty($enResult['changed'])) {
            foreach (self::LOCALES as $loc) {
                if ($loc === 'en') {
                    continue;
                }
                if (!empty($enResult['is_new'])) {
                    $otherRes = $this->patchLocaleFile($loc, $section, $leafKey, $englishValue, true);
                    if (empty($otherRes['error'])) {
                        $seededOthers[] = "{$loc}.js";
                    }
                } elseif ($this->flagNeedsRetranslation($loc, $section, $leafKey)) {
                    $flaggedOthers[] = "{$loc}.js";
                }
            }
        }

        return [
            'updated_en' => !empty($enResult['is_new']) || !empty($enResult['changed']),
            'is_new' => !empty($enResult['is_new']),
            'seeded_others' => $seededOthers,
            'flagged_others' => $flaggedOthers,
        ];
    }

    private function patchLocaleFile(string $locale, string $section, string $leafKey, string $val, bool $onlyIfMissing): array
    {
        $path = resource_path("js/locales/{$locale}.js");
        if (!is_file($path)) {
            return ['error' => "Locale file {$locale}.js not found", 'code' => 404];
        }

        $src = file_get_contents($path);
        $bounds = $this->findSectionBounds($src, $section);
        if ($bounds === null) {
            return ['error' => "Section '{$section}' not found or malformed in {$locale}.js", 'code' => 404];
        }

        [$secStart, $closeBrace, $secIndent] = $bounds;
        $secSlice = substr($src, $secStart, $closeBrace - $secStart + 1);
        $entryPattern = $this->entryPattern($leafKey);
        $encoded = json_encode($val, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        if (preg_match($entryPattern, $secSlice, $entryMatch)) {
            if ($onlyIfMissing) {
                return ['is_new' => false, 'changed' => false];
            }
            $existingVal = $this->decodeJsString($entryMatch[3]);
            if ($existingVal === $val) {
                return ['is_new' => false, 'changed' => false];
            }

            $updatedSlice = preg_replace_callback(
                $entryPattern,
                fn (array $m): string => "{$m[1]}{$m[2]}{$leafKey}: {$encoded},",
                $secSlice,
                1
            );
            file_put_contents($path, substr($src, 0, $secStart) . $updatedSlice . substr($src, $closeBrace + 1));

            return ['is_new' => false, 'changed' => true];
        }

        $entryIndent = preg_match('/\n([ \t]+)\w+\s*:/', $secSlice, $indMatch) ? $indMatch[1] : $secIndent . '  ';
        $todoSuffix = $onlyIfMissing ? ' // TODO: translate' : '';
        $newLine = "\n{$entryIndent}{$leafKey}: {$encoded},{$todoSuffix}\n{$secIndent}}";
        $updatedSlice = preg_replace_callback(
            '/\n?[ \t]*\}\s*$/',
            fn (): string => $newLine,
            $secSlice,
            1
        );

        file_put_contents($path, substr($src, 0, $secStart) . $updatedSlice . substr($src, $closeBrace + 1));

        return ['is_new' => true, 'changed' => true];
    }

    private function flagNeedsRetranslation(string $locale, string $section, string $leafKey): bool
    {
        $path = resource_path("js/locales/{$locale}.js");
        if (!is_file($path)) {
            return false;
        }

        $src = file_get_contents($path);
        $bounds = $this->findSectionBounds($src, $section);
        if ($bounds === null) {
            return false;
        }

        [$secStart, $closeBrace] = $bounds;
        $secSlice = substr($src, $secStart, $closeBrace - $secStart + 1);
        $entryPattern = $this->entryPattern($leafKey);

        if (!preg_match($entryPattern, $secSlice, $entryMatch)) {
            return false;
        }
        if (isset($entryMatch[4]) && str_contains($entryMatch[4], 'TODO: translate')) {
            return false;
        }

        $updatedSlice = preg_replace_callback(
            $entryPattern,
            fn (array $m): string => "{$m[1]}{$m[2]}{$leafKey}: {$m[3]}, // TODO: translate",
            $secSlice,
            1
        );
        file_put_contents($path, substr($src, 0, $secStart) . $updatedSlice . substr($src, $closeBrace + 1));

        return true;
    }

    private function entryPattern(string $leafKey): string
    {
        return '/(^|\n)([ \t]*)' . preg_quote($leafKey, '/') . '\s*:\s*("(?:\\\\.|[^"\\\\])*"|\'(?:\\\\.|[^\'\\\\])*\')\s*,?([ \t]*\/\/[^\n]*)?/m';
    }

    private function findSectionBounds(string $src, string $section): ?array
    {
        if (!preg_match('/(^|\n)([ \t]*)' . preg_quote($section, '/') . '\s*:\s*\{/m', $src, $secMatch, PREG_OFFSET_CAPTURE)) {
            return null;
        }

        $secStart = $secMatch[0][1];
        $secIndent = $secMatch[2][0];
        $openBrace = strpos($src, '{', $secStart);
        $closeBrace = $this->findClosingBrace($src, $openBrace);

        if ($closeBrace === -1) {
            return null;
        }

        return [$secStart, $closeBrace, $secIndent];
    }

    private function decodeJsString(string $literal): ?string
    {
        if (strlen($literal) < 2) {
            return null;
        }

        $quote = $literal[0];
        $inner = substr($literal, 1, -1);

        if ($quote === '"') {
            $decoded = json_decode($literal);
            return is_string($decoded) ? $decoded : null;
        }

        return stripcslashes(str_replace("\\'", "'", $inner));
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
}
