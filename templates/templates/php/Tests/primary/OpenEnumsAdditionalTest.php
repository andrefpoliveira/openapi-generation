declare(strict_types=1);

namespace OpenAPI\OpenAPI\Tests;

use OpenAPI\OpenAPI\Models\Operations;
use OpenAPI\OpenAPI\Models\Shared;
use OpenAPI\OpenAPI\SDK;
use OpenAPI\OpenAPI\Utils\JSON;
use OpenAPI\OpenAPI\Utils\OpenEnum;
use PHPUnit\Framework\TestCase;
use Speakeasy\Serializer\Exception\NotAcceptableException;

final class OpenEnumsAdditionalTest extends TestCase
{
    public function testRoundTripThroughSdk(): void
    {
        CommonHelpers::recordTest('open-enums-round-trip');
        $sdk = SDK::builder()->setServerUrl(CommonHelpers::getHttpBinUrl())->build();
        $request = new Shared\ThemeRequestOpaque(color: 'purple', icon: 'tick', heroWidth: 2160);
        $theme = $sdk->enums->enumsPostOpenEnumUnrecognized($request)->themeResponse->json;

        self::assertSame('purple', $theme->color);
        self::assertSame(Shared\Icon::Tick, $theme->icon);
        self::assertSame(2160, $theme->heroWidth);
        $request = new Shared\ThemeRequestOpaque(color: $theme->color, icon: $theme->icon->value, heroWidth: $theme->heroWidth);
        self::assertEquals($theme, $sdk->enums->enumsPostOpenEnumUnrecognized($request)->themeResponse->json);
    }

    public function testScalarUnionsRoundTrip(): void
    {
        CommonHelpers::recordTest('open-enums-round-trip-string-union');
        $serializer = JSON::createSerializer();
        foreach ([
            ['stringOrNumber' => '0', 'integerOrNumber' => 0, 'stringOrBoolean' => false, 'stringOrNull' => 'future'],
            ['stringOrNumber' => 2.75, 'integerOrNumber' => 3.5, 'stringOrBoolean' => ''],
            ['stringOrNumber' => 'known', 'integerOrNumber' => 2, 'stringOrBoolean' => true, 'stringOrNull' => 'known'],
        ] as $wire) {
            $json = json_encode($wire, JSON_THROW_ON_ERROR);
            $model = $serializer->deserialize($json, Shared\OpenEnumScalarUnions::class, 'json');
            self::assertSame($wire['stringOrNumber'] === 'known' ? Shared\OpenEnumScalarString::Known : $wire['stringOrNumber'], $model->stringOrNumber);
            self::assertSame($wire['integerOrNumber'] === 2 ? Shared\OpenEnumScalarInteger::Two : $wire['integerOrNumber'], $model->integerOrNumber);
            self::assertSame($wire['stringOrBoolean'], $model->stringOrBoolean);
            $stringOrNull = $wire['stringOrNull'] ?? null;
            self::assertSame($stringOrNull === 'known' ? Shared\OpenEnumScalarString::Known : $stringOrNull, $model->stringOrNull);
            $actual = json_decode($serializer->serialize($model, 'json'), true, flags: JSON_THROW_ON_ERROR);
            ksort($actual);
            ksort($wire);
            self::assertSame($wire, $actual);
        }
    }

    public function testRootValuesAndModelDefaults(): void
    {
        $serializer = JSON::createSerializer();
        self::assertSame(Shared\Color::Blue, (new Shared\Theme())->color);
        foreach ([['"red"', Shared\Color::class, Shared\Color::Red], ['"future"', Shared\Color::class, 'future'],
            ['480', Shared\HeroWidth::class, Shared\HeroWidth::FourHundredAndEighty], ['0', Shared\HeroWidth::class, 0]] as [$wire, $type, $value]) {
            self::assertSame($value, $serializer->deserialize($wire, $type, 'json'));
            self::assertSame($wire, $serializer->serialize($value, 'json'));
        }
    }

    public function testWrongScalarTypeInOpenEnumCollection(): void
    {
        $this->expectException(\Speakeasy\Serializer\Exception\RuntimeException::class);
        JSON::createSerializer()->serialize([true], 'json', null, 'array<'.Shared\Color::class.'|'.Shared\HeroWidth::class.'>');
    }

    public function testEnumCollectionsAndKnownValuesInLaterBranches(): void
    {
        $serializer = JSON::createSerializer();
        $type = 'array<string, array<'.Shared\Color::class.'|'.Shared\Icon::class.'|null>>';
        $json = '{"values":["red","purple",null,"tick",""]}';
        $values = $serializer->deserialize($json, $type, 'json');
        self::assertSame(['values' => [Shared\Color::Red, 'purple', null, Shared\Icon::Tick, '']], $values);
        self::assertSame($json, $serializer->serialize($values, 'json', null, $type));
        $dated = Shared\Color::class.'|\DateTime';
        self::assertEquals(new \DateTime('2024-01-02T03:04:05Z'), $serializer->deserialize('"2024-01-02T03:04:05Z"', $dated, 'json'));
        self::assertSame(Shared\Color::Red, $serializer->deserialize('"red"', $dated, 'json'));
        self::assertSame('purple', $serializer->deserialize('"purple"', $dated, 'json'));
    }

    public function testResponseDefaultsAndExplicitOverrides(): void
    {
        CommonHelpers::recordTest('open-enums-response-usage');
        self::assertTrue(is_subclass_of(Shared\EnumUsedInResponseOnly::class, OpenEnum::class));
        self::assertTrue(is_subclass_of(Shared\EnumUsedInBothRequestAndResponse::class, OpenEnum::class));
        self::assertTrue(is_subclass_of(Shared\EnumUsedInRequestExplicitlyOpen::class, OpenEnum::class));
        self::assertFalse(is_subclass_of(Shared\EnumUsedInRequestOnly::class, OpenEnum::class));
        self::assertFalse(is_subclass_of(Shared\Priority::class, OpenEnum::class));
        $this->expectException(NotAcceptableException::class);
        JSON::createSerializer()->deserialize('"future"', Shared\Priority::class, 'json');
    }

    public function testMapAndListUnionPreservesKeysInEitherDeclarationOrder(): void
    {
        $serializer = JSON::createSerializer();
        $map = 'array<string,'.Shared\Color::class.'|string>';
        foreach ([$map.'|array<string>', 'array<string>|'.$map] as $type) {
            $json = '{"primary":"red","secondary":"future"}';
            $values = $serializer->deserialize($json, $type, 'json');
            self::assertSame(['primary' => Shared\Color::Red, 'secondary' => 'future'], $values);
            self::assertSame($json, $serializer->serialize($values, 'json', null, $type));
            self::assertSame(['red', 'future'], $serializer->deserialize('["red","future"]', $type, 'json'));
        }
    }

    public function testEmptyOptionalMapOfOpenEnumsSerializesAsObject(): void
    {
        $serializer = JSON::createSerializer();
        $enum = Shared\Color::class;
        self::assertSame('{}', $serializer->serialize([], 'json', null, 'array<string, '.$enum.'>|null'));
        self::assertSame('{}', $serializer->serialize([], 'json', null, 'array<string, '.$enum.'>|array<string, '.$enum.'|int>|null'));
        self::assertSame('[]', $serializer->serialize([], 'json', null, 'array<'.$enum.'>|null'));
        self::assertSame('[]', $serializer->serialize([], 'json', null, 'array<string, '.$enum.'>|array<string>'));
        self::assertSame('[]', $serializer->serialize([], 'json', null, 'array<string, '.$enum.'>|(array<string>|null)'));
    }

    public function testCollectionUnionKeepsUnknownValuesBesidePrimitiveCollections(): void
    {
        $serializer = JSON::createSerializer();
        $enum = Shared\Color::class;
        foreach (['int' => [1, 2], 'float' => [1.5, 2.5], 'bool' => [true, false]] as $member => $primitives) {
            $list = 'array<'.$enum.'>|array<'.$member.'>';
            $json = '["red","future"]';
            $values = $serializer->deserialize($json, $list, 'json');
            self::assertSame([Shared\Color::Red, 'future'], $values);
            self::assertSame($json, $serializer->serialize($values, 'json', null, $list));
            self::assertSame($primitives, $serializer->deserialize(json_encode($primitives, JSON_THROW_ON_ERROR), $list, 'json'));
            $map = 'array<string,'.$enum.'>|array<string,'.$member.'>';
            $json = '{"primary":"red","secondary":"future"}';
            $values = $serializer->deserialize($json, $map, 'json');
            self::assertSame(['primary' => Shared\Color::Red, 'secondary' => 'future'], $values);
            self::assertSame($json, $serializer->serialize($values, 'json', null, $map));
        }
    }

    public function testMixedNullableMapsKeepTheTypeOfEveryEntry(): void
    {
        $serializer = JSON::createSerializer();
        foreach (['int' => 7, 'bool' => false, 'float' => 2.5] as $member => $value) {
            $type = 'array<string,'.Shared\Color::class.'|'.$member.'>|null';
            foreach ([['first' => $value, 'second' => 'purple'], ['first' => 'purple', 'second' => $value]] as $map) {
                $json = json_encode($map, JSON_THROW_ON_ERROR);
                $decoded = $serializer->deserialize($json, $type, 'json');
                self::assertSame($map, $decoded);
                self::assertSame($json, $serializer->serialize($decoded, 'json', null, $type));
            }
        }
    }

    public function testListMemberMustAcceptEveryItem(): void
    {
        $serializer = JSON::createSerializer();
        $enum = Shared\Color::class;
        $type = 'array<'.$enum.'>|array<'.$enum.'|bool>';
        foreach (['["future",true]', '[true,"future"]', '["red",false]'] as $json) {
            $values = $serializer->deserialize($json, $type, 'json');
            self::assertSame($json, $serializer->serialize($values, 'json', null, $type));
        }
    }

    public function testCollectionUnionWithoutEnumsKeepsListsOfAnyValue(): void
    {
        $serializer = JSON::createSerializer();
        $type = 'string|float|array<string, mixed>|array<string>|null';
        $json = '[{"a":1},2]';
        $values = $serializer->deserialize($json, $type, 'json');
        self::assertSame([['a' => 1], 2], $values);
        self::assertSame($json, $serializer->serialize($values, 'json', null, $type));
    }

    public function testDateTimeUnionPreservesStringsOutsideTheWireFormat(): void
    {
        $serializer = JSON::createSerializer();
        $type = Shared\Color::class.'|\DateTime';
        foreach (['', 'tomorrow', '2024-01-02', '2024-02-30T03:04:05Z'] as $value) {
            $json = json_encode($value, JSON_THROW_ON_ERROR);
            self::assertSame($value, $serializer->deserialize($json, $type, 'json'));
        }
        $stamp = '2024-01-02T03:04:05.123+02:30';
        self::assertEquals(new \DateTime($stamp), $serializer->deserialize(json_encode($stamp, JSON_THROW_ON_ERROR), $type, 'json'));
    }

    public function testNestedUnionPreservesWholeValuedFloats(): void
    {
        $serializer = JSON::createSerializer();
        $type = 'array<'.Shared\HeroWidth::class.'|float>|string';
        $json = '[480.0,480,2160.0]';
        $values = $serializer->deserialize($json, $type, 'json');
        self::assertSame([480.0, Shared\HeroWidth::FourHundredAndEighty, 2160.0], $values);
        self::assertSame($json, $serializer->serialize($values, 'json', null, $type));
    }

    public function testObjectUnionCountsSuppliedOptionalWireProperties(): void
    {
        $serializer = JSON::createSerializer();
        $type = Shared\SmartUnionOpenEnumsCat::class.'|'.OpenEnumCatWithDisplayName::class;
        foreach (['bat', 'cat'] as $kind) {
            $json = '{"kind":"'.$kind.'","display_name":"Milo"}';
            $cat = $serializer->deserialize($json, $type, 'json');
            self::assertInstanceOf(OpenEnumCatWithDisplayName::class, $cat);
            self::assertSame('Milo', $cat->displayName);
            self::assertEquals(json_decode($json), json_decode($serializer->serialize($cat, 'json')));
        }
    }

    public function testOpenEnumRequiresItsBackingType(): void
    {
        $this->expectException(\TypeError::class);
        JSON::createSerializer()->deserialize('"2160"', Shared\HeroWidth::class, 'json');
    }

    public function testNativeCaseEnumeration(): void
    {
        CommonHelpers::recordTest('enum-values');
        self::assertSame(['standard', 'constructor', 'toString', 'valueOf', 'hasOwnProperty'], array_column(Shared\PrototypeMemberNameEnum::cases(), 'value'));
        self::assertSame(['values', 'count'], array_column(Shared\ValuesMemberEnum::cases(), 'value'));
        self::assertSame(['low', 'high'], array_column(Shared\Priority::cases(), 'value'));
        self::assertSame(['urgent', 'normal'], array_column(Shared\PriorityEnum::cases(), 'value'));
        self::assertSame([480, 720, 1080], array_column(Shared\HeroWidth::cases(), 'value'));
        self::assertSame(['red', 'green', 'blue', 'return', 'class', 'int'], array_column(Shared\Color::cases(), 'value'));
    }

    public function testDiscriminatedOpenEnum(): void
    {
        CommonHelpers::recordTest('unions-discriminated-open-enum');
        $serializer = JSON::createSerializer();
        $active = $serializer->deserialize('{"json":{"status":"active","userId":"123"}}', Operations\DiscriminatedOpenEnumRes::class, 'json');
        self::assertInstanceOf(Shared\ObjectWithOpenEnumStatus1::class, $active->json);
        self::assertSame(Shared\ObjectWithOpenEnumStatus1Status::Active, $active->json->status);
        $inactive = $serializer->deserialize('{"json":{"status":"inactive","reason":"requested"}}', Operations\DiscriminatedOpenEnumRes::class, 'json');
        self::assertInstanceOf(Shared\ObjectWithOpenEnumStatus2::class, $inactive->json);
        self::assertSame(Shared\ObjectWithOpenEnumStatus2Status::Inactive, $inactive->json->status);
    }

    public function testParameterOpenEnum(): void
    {
        CommonHelpers::recordTest('parameters-open-enum');
        $response = new \GuzzleHttp\Psr7\Response(200, ['Content-Type' => 'application/json'], '{"url":"https://example.com","headers":{}}');
        $mock = new \GuzzleHttp\Handler\MockHandler([$response]);
        $client = new \GuzzleHttp\Client(['handler' => $mock]);
        $sdk = SDK::builder()->setServerUrl('https://example.com')->setClient($client)->build();
        $sdk->parameters->parameterOpenEnum(paramH: 599, paramP: Shared\OpenEnum::OneHundredAndOne, paramQ: 799);
        $request = $mock->getLastRequest();
        self::assertSame('/anything/openEnum/101/suffix', $request->getUri()->getPath());
        self::assertSame('param-q=799', $request->getUri()->getQuery());
        self::assertSame('599', $request->getHeaderLine('Param-H'));
    }

    public function testObjectUnionPrefersKnownCase(): void
    {
        CommonHelpers::recordTest('smart-union-open-enums');
        $res = JSON::createSerializer()->deserialize('{"json":{"kind":"dog"}}', Operations\SmartUnionOpenEnumsRes::class, 'json');
        self::assertInstanceOf(Shared\SmartUnionOpenEnumsDog::class, $res->json);
        self::assertSame(Shared\SmartUnionOpenEnumsDogKind::Dog, $res->json->kind);
    }

    public function testObjectUnionPreservesMoreSpecificShape(): void
    {
        CommonHelpers::recordTest('smart-union-open-enums-and-size');
        $res = JSON::createSerializer()->deserialize('{"json":{"kind":"bat","name":"example"}}', Operations\SmartUnionOpenEnumsAndSizeRes::class, 'json');
        self::assertInstanceOf(Shared\SmartUnionOpenEnumsAndSizeCatWithName::class, $res->json);
        self::assertSame('bat', $res->json->kind);
    }
}

final class OpenEnumCatWithDisplayName extends Shared\SmartUnionOpenEnumsCat
{
    #[\Speakeasy\Serializer\Annotation\SerializedName('display_name')]
    public ?string $displayName = null;
}
