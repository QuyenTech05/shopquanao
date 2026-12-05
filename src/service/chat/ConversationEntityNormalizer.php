<?php

declare(strict_types=1);

/**
 * Extracts bounded, user-stated shopping facts without deciding product ranking or tool arguments.
 * Returned values retain provenance and the source phrase for later audit/explanation.
 */
final class ConversationEntityNormalizer
{
    public static function extract(string $message): array
    {
        $result = [];
        $lower = mb_strtolower($message);

        $height = self::height($message, $lower);
        if ($height !== null) $result['height_cm'] = self::confirmed($height['value'], $height['source']);

        $weight = self::weight($message, $lower);
        if ($weight !== null) $result['weight_kg'] = self::confirmed($weight['value'], $weight['source']);

        $occasion = self::occasion($message, $lower);
        if ($occasion !== null) $result['occasion'] = self::confirmed($occasion['value'], $occasion['source']);

        return $result;
    }

    private static function height(string $message, string $lower): ?array
    {
        if (preg_match('/(?<![\d\w])(?:cao\s*)?(\d{3})\s*cm\b/ui', $message, $match)) {
            return self::bounded((int)$match[1], 100, 250, $match[0]);
        }
        if (preg_match('/(?<![\d\w])cao\s+(\d{3})\b/ui', $message, $match)) {
            return self::bounded((int)$match[1], 100, 250, $match[0]);
        }
        if (preg_match('/(?<![\d\w])(?:1\s*)?(?:m|met|mét)\s*(\d{1,2})\b/ui', $message, $match)) {
            $fraction = (int)$match[1];
            $cm = 100 + (strlen((string)$fraction) === 1 ? $fraction * 10 : $fraction);
            return self::bounded($cm, 100, 250, $match[0]);
        }
        if (preg_match('/(?<![\d\w])(?:1\s*)?(?:m|met|mét)\s*(?:8|80)\b/ui', $message, $match)) {
            return ['value' => 180, 'source' => $match[0]];
        }
        return null;
    }

    private static function weight(string $message, string $lower): ?array
    {
        if (preg_match('/(?<![\d\w])(?:nặng\s*)?(\d{2,3})\s*(?:kg|cân|cân\s*nặng|kí|ký)\b/ui', $message, $match)) {
            return self::bounded((int)$match[1], 20, 300, $match[0]);
        }
        if (preg_match('/\bnặng\s+(\d{2,3})\b/ui', $message, $match)) {
            return self::bounded((int)$match[1], 20, 300, $match[0]);
        }
        return null;
    }

    private static function occasion(string $message, string $lower): ?array
    {
        foreach ([
            'casual' => ['đi chơi', 'dạo phố', 'đi cafe', 'đi cà phê'],
            'party' => ['dự tiệc', 'đi tiệc', 'party'],
            'office' => ['công sở', 'đi làm'],
        ] as $canonical => $aliases) {
            foreach ($aliases as $alias) {
                $offset = mb_stripos($lower, $alias);
                if ($offset !== false) return ['value' => $canonical, 'source' => mb_substr($message, $offset, mb_strlen($alias))];
            }
        }
        return null;
    }

    private static function bounded(int $value, int $min, int $max, string $source): ?array
    {
        return $value >= $min && $value <= $max ? ['value' => $value, 'source' => $source] : null;
    }

    private static function confirmed(int|string $value, string $source): array
    {
        return ['value' => $value, 'provenance' => 'confirmed', 'source' => $source];
    }
}
