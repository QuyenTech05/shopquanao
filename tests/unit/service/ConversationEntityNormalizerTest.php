<?php

declare(strict_types=1);

use PHPUnit\Framework\TestCase;

final class ConversationEntityNormalizerTest extends TestCase
{
    /** @dataProvider heightVariants */
    public function testNormalizesHeightVariants(string $message, int $expected): void
    {
        $result = ConversationEntityNormalizer::extract($message);
        self::assertSame($expected, $result['height_cm']['value'] ?? null);
        self::assertSame('confirmed', $result['height_cm']['provenance'] ?? null);
    }

    public static function heightVariants(): iterable
    {
        yield ['m8', 180];
        yield ['1m8', 180];
        yield ['1m80', 180];
        yield ['1 mét 8', 180];
        yield ['180cm', 180];
        yield ['cao 180', 180];
    }

    /** @dataProvider weightVariants */
    public function testNormalizesWeightVariants(string $message, int $expected): void
    {
        $result = ConversationEntityNormalizer::extract($message);
        self::assertSame($expected, $result['weight_kg']['value'] ?? null);
        self::assertSame('confirmed', $result['weight_kg']['provenance'] ?? null);
    }

    public static function weightVariants(): iterable
    {
        yield ['47kg', 47];
        yield ['47 kg', 47];
        yield ['47 cân', 47];
        yield ['47 kí', 47];
        yield ['nặng 47', 47];
    }

    public function testDoesNotTreatProductCodeOrPriceAsBodyMeasurements(): void
    {
        $result = ConversationEntityNormalizer::extract('áo mã 180 giá 47k size M');
        self::assertArrayNotHasKey('height_cm', $result);
        self::assertArrayNotHasKey('weight_kg', $result);
    }

    public function testNormalizesCasualOccasionAndKeepsSourcePhrase(): void
    {
        $result = ConversationEntityNormalizer::extract('tìm đồ đi cafe');
        self::assertSame('casual', $result['occasion']['value'] ?? null);
        self::assertSame('confirmed', $result['occasion']['provenance'] ?? null);
        self::assertSame('đi cafe', $result['occasion']['source'] ?? null);
    }
}
