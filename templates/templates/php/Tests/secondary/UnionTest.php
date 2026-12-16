declare(strict_types=1);

namespace alphabetically\early\Tests;

use alphabetically\early\Models\Shared\ObjectWithOptionalNullableFields;
use alphabetically\early\Utils\JSON;
use PHPUnit\Framework\TestCase;

final class UnionTest extends TestCase
{
    public function testEmptyOptionalMapSerializesAsObject(): void
    {
        $serializer = JSON::createSerializer();
        self::assertSame(
            '{"reqStr":"value","optNullArr":[],"optNullDecimalStrMap":{},"optNullMap":{}}',
            $serializer->serialize(new ObjectWithOptionalNullableFields(reqStr: 'value', optNullArr: [], optNullDecimalStrMap: [], optNullMap: []), 'json'),
        );
        foreach (['array<string, mixed>|null', 'array<string, array<string, mixed>>|null', 'array<string, string>|array<string, int>|null'] as $type) {
            self::assertSame('{}', $serializer->serialize([], 'json', null, $type));
        }
        self::assertSame('{"k":{}}', $serializer->serialize(['k' => []], 'json', null, 'array<string, array<string, mixed>|null>'));
        foreach (['array<string>|null', 'array<string, mixed>|array<mixed>', 'array<string, string>|(array<string>|null)'] as $type) {
            self::assertSame('[]', $serializer->serialize([], 'json', null, $type));
        }
    }

    public function testEmptyOptionalMapRoundTripsAsObject(): void
    {
        $serializer = JSON::createSerializer();
        $json = '{"reqStr":"value","optNullArr":[],"optNullMap":{}}';
        $model = $serializer->deserialize($json, ObjectWithOptionalNullableFields::class, 'json');
        self::assertSame([], $model->optNullMap);
        self::assertSame($json, $serializer->serialize($model, 'json'));
    }
}
