declare(strict_types=1);

namespace OpenAPI\OpenAPI\Tests;

use OpenAPI\OpenAPI\Models\Operations\PrimitiveTypeOneOfPostRes;
use OpenAPI\OpenAPI\Models\Shared;
use OpenAPI\OpenAPI\SDK;
use OpenAPI\OpenAPI\Utils\JSON;
use OpenAPI\OpenAPI\Utils\UnionMatchContext;
use PHPUnit\Framework\TestCase;
use Speakeasy\Serializer\Exception\RuntimeException;

final class UnionScalarsAdditionalTest extends TestCase
{
    public function testWriteSelectsTheMemberOfTheValueType(): void
    {
        $serializer = JSON::createSerializer();
        $priority = '\\'.Shared\Priority::class;
        foreach ([
            ['string|float', 12.5, '12.5'],
            ['string|float', 12.0, '12.0'],
            ['string|float', 7, '"7"'],
            ['float|string', '12.5', '"12.5"'],
            ['float|string', 'abc', '"abc"'],
            ['string|int', 7, '7'],
            ['string|int', '7', '"7"'],
            ['string|int', INF, '"INF"'],
            ['string|bool', true, 'true'],
            ['string|bool', false, 'false'],
            ['int|float', 12.0, '12.0'],
            ['float|int', 7, '7'],
            ['int|bool', true, 'true'],
            ['int|bool', false, 'false'],
            ['\DateTime|string', '2024-01-02T03:04:05Z', '"2024-01-02T03:04:05Z"'],
            [$priority.'|string', 'low', '"low"'],
            ['string|'.$priority, 'low', '"low"'],
            ['\Brick\Math\BigInteger|string', '123', '"123"'],
            ['\\'.Shared\Color::class.'|int', 'purple', '"purple"'],
        ] as [$type, $value, $expected]) {
            self::assertSame($expected, $serializer->serialize($value, 'json', null, $type), $type.' '.var_export($value, true));
        }
        self::assertSame('{"json":12.5}', $serializer->serialize(new PrimitiveTypeOneOfPostRes(json: 12.5), 'json'));
        self::assertSame('{"json":7}', $serializer->serialize(new PrimitiveTypeOneOfPostRes(json: 7), 'json'));
        self::assertSame('{"json":true}', $serializer->serialize(new PrimitiveTypeOneOfPostRes(json: true), 'json'));
    }

    public function testReadSelectsTheMemberOfTheWireType(): void
    {
        $serializer = JSON::createSerializer();
        $color = '\\'.Shared\Color::class;
        foreach ([
            ['string|float', '"12.5"', '12.5', '"12.5"'],
            ['string|float', '12', 12.0, '12.0'],
            ['string|float', '"abc"', 'abc', '"abc"'],
            ['float|string', '"12.5"', '12.5', '"12.5"'],
            ['string|int', '"7"', '7', '"7"'],
            ['string|int', '7', 7, '7'],
            ['string|int', '12.5', '12.5', '"12.5"'],
            ['string|bool', '"1"', '1', '"1"'],
            ['string|bool', '""', '', '""'],
            ['string|bool', 'true', true, 'true'],
            ['int|float', '12.0', 12.0, '12.0'],
            ['int|float', '12', 12, '12'],
            ['int|float', '"7"', 7, '7'],
            ['int|float', 'true', 1, '1'],
            ['int|bool', '1', 1, '1'],
            ['int|bool', 'true', true, 'true'],
            ['int|bool', '"1"', true, 'true'],
            ['\Brick\Math\BigInteger|string', '123', '123', '"123"'],
            [$color.'|string', '"red"', Shared\Color::Red, '"red"'],
            [$color.'|int', '"7"', '7', '"7"'],
        ] as [$type, $wire, $expected, $written]) {
            $value = $serializer->deserialize($wire, $type, 'json');
            self::assertSame($expected, $value, $type.' '.$wire);
            self::assertSame($written, $serializer->serialize($value, 'json', null, $type), $type.' '.$wire);
        }
        self::assertSame(1, $serializer->deserialize('{"OneOfOne":true,"NullableOneOfTwo":1}', Shared\NullableOneOfTypeInObject::class, 'json')->nullableOneOfTwo);
        self::assertSame('12.5', $serializer->deserialize('{"json":"12.5"}', PrimitiveTypeOneOfPostRes::class, 'json')->json);
        $trial = new UnionMatchContext();
        self::assertSame('purple', $serializer->deserialize('"purple"', $color.'|string', 'json', $trial));
        self::assertSame(1, $trial->unknownEnums);

        $this->expectException(RuntimeException::class);
        $serializer->deserialize('true', $color.'|int', 'json');
    }

    public function testNumericStringRoundTripsThroughSdk(): void
    {
        $sdk = SDK::builder()->setServerUrl(CommonHelpers::getHttpBinUrl())->build();

        $response = $sdk->unions->primitiveTypeOneOfPost(request: '12.5');

        self::assertSame('12.5', $response->res->json);
    }

    public function testNonFiniteFloatIsNotSentAsAString(): void
    {
        $this->expectException(RuntimeException::class);
        JSON::createSerializer()->serialize(INF, 'json', null, 'string|float');
    }
}
