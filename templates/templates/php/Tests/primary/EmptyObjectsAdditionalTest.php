declare(strict_types=1);

namespace OpenAPI\OpenAPI\Tests;

use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Middleware;
use GuzzleHttp\Psr7\Response;
use OpenAPI\OpenAPI\Models\Shared\EmptyObjectUnions;
use OpenAPI\OpenAPI\Models\Shared\InfectedWithAny;
use OpenAPI\OpenAPI\Models\Shared\ObjectWithOptionalNullableDiscriminatedUnion;
use OpenAPI\OpenAPI\SDK;
use OpenAPI\OpenAPI\Utils\EmptyObjectJsonDeserializationVisitor;
use OpenAPI\OpenAPI\Utils\JSON;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Speakeasy\Serializer\Annotation\SerializedName;
use Speakeasy\Serializer\Annotation\SkipWhenNull;
use Speakeasy\Serializer\Annotation\Type;
use Speakeasy\Serializer\Exception\NonStringCastableTypeException;
use Speakeasy\Serializer\Exception\NonVisitableTypeException;
use Speakeasy\Serializer\Exception\RuntimeException;

final class EmptyObjectHolder
{
    public function __construct(
        #[SerializedName('value')]
        #[Type('string|float|array<string, mixed>|array<mixed>|null')]
        #[SkipWhenNull]
        public string|float|array|\stdClass|null $value = null,
        #[SerializedName('map')]
        #[Type('array<string, mixed>|null')]
        #[SkipWhenNull]
        public ?array $map = null,
        #[SerializedName('requiredMap')]
        #[Type('array<string, mixed>')]
        #[SkipWhenNull]
        public ?array $requiredMap = null,
        #[SerializedName('any')]
        #[Type('mixed')]
        #[SkipWhenNull]
        public mixed $any = null,
        #[SerializedName('listFirst')]
        #[Type('array<mixed>|array<string, mixed>')]
        #[SkipWhenNull]
        public array|\stdClass|null $listFirst = null,
        #[SerializedName('unionMap')]
        #[Type('array<string, array<string, mixed>|array<mixed>>|null')]
        #[SkipWhenNull]
        public ?array $unionMap = null,
        #[SerializedName('unionList')]
        #[Type('array<array<string, mixed>|array<mixed>>|null')]
        #[SkipWhenNull]
        public ?array $unionList = null,
        #[SerializedName('competingLists')]
        #[Type('array<string>|array<string|array<string, mixed>|array<mixed>>|null')]
        #[SkipWhenNull]
        public ?array $competingLists = null,
        #[SerializedName('amountsLast')]
        #[Type('array<string, array<string, mixed>|array<mixed>|float>|null')]
        #[SkipWhenNull]
        public ?array $amountsLast = null,
        #[SerializedName('scalarOrCollection')]
        #[Type('string|float|array<string, mixed>|array<string>|null')]
        #[SkipWhenNull]
        public string|float|array|\stdClass|null $scalarOrCollection = null,
        #[SerializedName('typedList')]
        #[Type('array<string, mixed>|array<array<string, int>>|null')]
        #[SkipWhenNull]
        public array|\stdClass|null $typedList = null,
        #[SerializedName('typedListFirst')]
        #[Type('array<array<string, int>>|array<string, mixed>|null')]
        #[SkipWhenNull]
        public array|\stdClass|null $typedListFirst = null,
        #[SerializedName('nested')]
        #[Type('array<string, mixed>|int|array<mixed>|null')]
        #[SkipWhenNull]
        public array|int|\stdClass|null $nested = null,
        #[SerializedName('withEnum')]
        #[Type('\OpenAPI\OpenAPI\Models\Shared\Color|array<string, mixed>|array<mixed>|null')]
        #[SkipWhenNull]
        public \OpenAPI\OpenAPI\Models\Shared\Color|array|\stdClass|null $withEnum = null,
        #[SerializedName('withModel')]
        #[Type('array<string, mixed>|array<mixed>|\OpenAPI\OpenAPI\Tests\EmptyObjectRow|null')]
        #[SkipWhenNull]
        public array|EmptyObjectRow|\stdClass|null $withModel = null,
        #[SerializedName('competing')]
        #[Type('array<string, mixed>|array<mixed>|array<string, string>|null')]
        #[SkipWhenNull]
        public array|\stdClass|null $competing = null,
    ) {
    }
}

final class EmptyObjectRequiredUnionMap
{
    /** @param array<string, array<string, mixed>|array<mixed>> $unionMap */
    public function __construct(
        #[SerializedName('unionMap')]
        #[Type('array<string, array<string, mixed>|array<mixed>>')]
        public array $unionMap = [],
    ) {
    }
}

final class EmptyObjectRow
{
    public function __construct(
        #[SerializedName('extras')]
        #[Type('array<string, string>|null')]
        #[SkipWhenNull]
        public ?array $extras = null,
    ) {
    }
}

final class EmptyObjectFreeForm
{
    public function __construct(
        #[SerializedName('data')]
        #[Type('mixed')]
        #[SkipWhenNull]
        public mixed $data = null,
        #[SerializedName('map')]
        #[Type('array<string, mixed>|null')]
        #[SkipWhenNull]
        public ?array $map = null,
    ) {
    }
}

final class EmptyObjectOptionalFields
{
    public function __construct(
        #[SerializedName('name')]
        #[SkipWhenNull]
        public ?string $name = null,
    ) {
    }
}

final class EmptyObjectsAdditionalTest extends TestCase
{
    /** @return array<string, array{string, string}> */
    public static function unionValues(): array
    {
        return [
            'empty object' => ['{}', '{}'],
            'empty list' => ['[]', '[]'],
            'object' => ['{"x":1}', '{"x":1}'],
            'list' => ['[1,"a"]', '[1,"a"]'],
            'nested empty object' => ['{"x":{}}', '{"x":{}}'],
            'empty object in list' => ['[{}]', '[{}]'],
            'deep empty object' => ['{"a":{"b":{}}}', '{"a":{"b":{}}}'],
            'numeric key' => ['{"0":{},"a":1}', '{"0":{},"a":1}'],
            'numeric keys only' => ['{"0":{}}', '{"0":{}}'],
            'zero-based keys' => ['{"0":1,"1":"a"}', '{"0":1,"1":"a"}'],
            'zero-based keys with a gap' => ['{"0":1,"2":3}', '{"0":1,"2":3}'],
            'zero-based keys in list' => ['[{"0":1}]', '[{"0":1}]'],
            'nested empty list' => ['{"x":[]}', '{"x":[]}'],
            'mixed siblings' => ['{"a":{},"b":[],"c":[{},[]],"d":{"e":{}}}', '{"a":{},"b":[],"c":[{},[]],"d":{"e":{}}}'],
        ];
    }

    /** @param array<int, array<string, mixed>> $log */
    private static function sdk(array &$log, string $responseBody): SDK
    {
        $stack = HandlerStack::create(new MockHandler([
            new Response(200, ['Content-Type' => 'application/json'], $responseBody),
            new Response(200, ['Content-Type' => 'application/json'], $responseBody),
        ]));
        $stack->push(Middleware::history($log));

        return SDK::builder()->setServerUrl('http://localhost')->setClient(new \GuzzleHttp\Client(['handler' => $stack]))->build();
    }

    #[DataProvider('unionValues')]
    public function testResponseValueIsSentBackWithItsShape(string $json, string $expected): void
    {
        $log = [];
        $sdk = self::sdk($log, '{"json":'.$json.'}');

        $read = $sdk->unions->collectionOneOfPost(request: []);
        $sdk->unions->collectionOneOfPost(request: $read->res->json);

        self::assertSame($expected, (string) $log[1]['request']->getBody());
    }

    /** @return array<string, array{string}> */
    public static function scalarValues(): array
    {
        return [
            'number' => ['12.5'],
            'numeric string' => ['"12.5"'],
        ];
    }

    #[DataProvider('scalarValues')]
    public function testResponseScalarIsSentBackUnchanged(string $json): void
    {
        $log = [];
        $sdk = self::sdk($log, '{"json":'.$json.'}');

        $read = $sdk->unions->primitiveTypeOneOfPost(request: 'x');
        $sdk->unions->primitiveTypeOneOfPost(request: $read->res->json);

        self::assertSame($json, (string) $log[1]['request']->getBody());
    }

    /** @return array<string, array{string}> */
    public static function absentValues(): array
    {
        return [
            'null' => ['{"json":null}'],
            'omitted' => ['{}'],
        ];
    }

    #[DataProvider('absentValues')]
    public function testAbsentResponseValueIsSentBackWithoutABody(string $responseBody): void
    {
        $log = [];
        $sdk = self::sdk($log, $responseBody);

        $read = $sdk->unions->oneOfCollectionEnum();
        $sdk->unions->oneOfCollectionEnum(request: $read->res?->json);

        self::assertNull($read->res?->json);
        self::assertSame('', (string) $log[1]['request']->getBody());
    }

    /** @return array<string, array{string}> */
    public static function freeFormValues(): array
    {
        return [
            'empty object' => ['{}'],
            'nested empty objects' => ['{"a":{},"b":[],"c":[{},{"d":{}}]}'],
            'list' => ['[{},[]]'],
            'zero-based keys' => ['{"0":1,"1":{"0":{}}}'],
            'zero-keyed objects in a list' => ['[{"0":1},{"a":{"0":"x"}}]'],
            'null' => ['null'],
        ];
    }

    #[DataProvider('freeFormValues')]
    public function testResponseFreeFormValueIsSentBackWithItsShape(string $json): void
    {
        $log = [];
        $sdk = self::sdk($log, '{"json":{"data":'.$json.'}}');

        $read = $sdk->unions->infectedWithAny(request: new InfectedWithAny(data: null));
        $sdk->unions->infectedWithAny(request: $read->res->json);

        self::assertSame('{"data":'.$json.'}', (string) $log[1]['request']->getBody());
    }

    public function testExplicitWritesKeepTheirShape(): void
    {
        $log = [];
        $sdk = self::sdk($log, '{"json":[]}');

        $sdk->unions->collectionOneOfPost(request: []);
        $sdk->unions->collectionOneOfPost(request: new \stdClass());

        self::assertSame('[]', (string) $log[0]['request']->getBody());
        self::assertSame('{}', (string) $log[1]['request']->getBody());
    }

    /**
     * @param  callable(): mixed  $call
     * @return array{mixed, list<string>}
     */
    private static function withWarnings(callable $call): array
    {
        $warnings = [];
        set_error_handler(static function (int $level, string $message) use (&$warnings): bool {
            $warnings[] = $message;

            return true;
        }, E_WARNING);
        try {
            return [$call(), $warnings];
        } finally {
            restore_error_handler();
        }
    }

    /** @return array<string, array{string, string, list<string>}> */
    public static function scalarOrCollectionValues(): array
    {
        return [
            'empty object' => ['{}', '{}', []],
            'empty list' => ['[]', '[]', []],
            'object' => ['{"x":1}', '{"x":1}', []],
            'nested empty object' => ['{"x":{}}', '{"x":{}}', []],
            'deep empty objects' => ['{"a":[{}],"b":{"c":{}}}', '{"a":[{}],"b":{"c":{}}}', []],
            'empty object in list' => ['[{}]', '[{}]', []],
            'empty object before a string' => ['[{},"x"]', '[{},"x"]', []],
            'string list' => ['["x"]', '["x"]', []],
            'empty object after a string' => ['["x",{}]', '["x","Array"]', ['Array to string conversion']],
            'zero-based keys with an empty object after a string' => ['{"0":"x","1":{}}', '{"0":"x","1":{}}', []],
            'zero key holding an empty object' => ['{"0":{}}', '{"0":{}}', []],
            'zero key' => ['{"0":1}', '{"0":1}', []],
            'zero-based keys' => ['{"0":"a","1":"b"}', '{"0":"a","1":"b"}', []],
            'nested zero keys' => ['{"0":{"0":1}}', '{"0":{"0":1}}', []],
            'key one' => ['{"1":1}', '{"1":1}', []],
            'strings' => ['["a","b"]', '["a","b"]', []],
            'zero-based keys with a gap' => ['{"0":1,"2":3}', '{"0":1,"2":3}', []],
            'duplicate zero keys' => ['{"0":1,"0":2}', '{"0":2}', []],
            'escaped zero key' => ['{"\\u0030":1}', '{"0":1}', []],
            'zero-keyed object in list' => ['[{"0":1}]', '[{"0":1}]', []],
            'nested zero-keyed object' => ['{"a":{"0":1}}', '{"a":{"0":1}}', []],
            'zero-keyed object after a string' => ['["x",{"0":1}]', '["x","Array"]', ['Array to string conversion']],
            'zero-keyed numeric string' => ['{"0":"12.5"}', '{"0":"12.5"}', []],
            'named numeric string' => ['{"a":"12.5"}', '{"a":12.5}', []],
            'number' => ['12.5', '12.5', []],
            'numeric string' => ['"12.5"', '"12.5"', []],
        ];
    }

    /** @param list<string> $warnings */
    #[DataProvider('scalarOrCollectionValues')]
    public function testResponseScalarOrCollectionIsSentBackWithItsShape(string $json, string $expected, array $warnings): void
    {
        $log = [];
        $sdk = self::sdk($log, '{"json":{"value":'.$json.'}}');

        $read = $sdk->unions->emptyObjectUnionsPost(request: new EmptyObjectUnions());
        [, $raised] = self::withWarnings(static fn () => $sdk->unions->emptyObjectUnionsPost(request: $read->object->json));

        self::assertSame('{"value":'.$expected.'}', (string) $log[1]['request']->getBody());
        self::assertSame($warnings, $raised);
    }

    /** @return array<string, array{string, string, string}> */
    public static function repeatedListValues(): array
    {
        return [
            'empty object' => ['mapOrRepeatedList', '{}', '{}'],
            'empty list matching both lists' => ['mapOrRepeatedList', '[]', '[]'],
            'integer list matching both lists' => ['mapOrRepeatedList', '[1,2]', '[1,2]'],
            'empty object with distinct lists' => ['mapOrDistinctLists', '{}', '[]'],
            'integer list with distinct lists' => ['mapOrDistinctLists', '[1,2]', '[1,2]'],
            'empty object with equivalent item unions' => ['mapOrEquivalentLists', '{}', '{}'],
            'mixed list with equivalent item unions' => ['mapOrEquivalentLists', '[1,"a"]', '[1,"a"]'],
            'empty object with a nested union first' => ['nestedUnionOrList', '{}', '[]'],
            'empty object with a nested union last' => ['listOrNestedUnion', '{}', '[]'],
        ];
    }

    #[DataProvider('repeatedListValues')]
    public function testListsSharingAWireTypeCountOnce(string $property, string $json, string $expected): void
    {
        $log = [];
        $sdk = self::sdk($log, '{"json":{"'.$property.'":'.$json.'}}');

        $read = $sdk->unions->emptyObjectUnionsPost(request: new EmptyObjectUnions());
        $sdk->unions->emptyObjectUnionsPost(request: $read->object->json);

        self::assertSame('{"'.$property.'":'.$expected.'}', (string) $log[1]['request']->getBody());
    }

    public function testUnionsWithAFreeFormMapAdmitAnEmptyObject(): void
    {
        $log = [];
        $sdk = self::sdk($log, '{"json":{"mapOrRepeatedList":{},"mapOrDistinctLists":{},"mapOrEquivalentLists":{}}}');

        $read = $sdk->unions->emptyObjectUnionsPost(request: new EmptyObjectUnions(
            mapOrRepeatedList: new \stdClass(),
            mapOrEquivalentLists: new \stdClass(),
            nestedUnionOrList: new \stdClass(),
            listOrNestedUnion: new \stdClass(),
        ));

        self::assertSame('{"listOrNestedUnion":{},"mapOrEquivalentLists":{},"mapOrRepeatedList":{},"nestedUnionOrList":{}}', (string) $log[0]['request']->getBody());
        self::assertInstanceOf(\stdClass::class, $read->object->json->mapOrRepeatedList);
        self::assertSame([], $read->object->json->mapOrDistinctLists);
        self::assertInstanceOf(\stdClass::class, $read->object->json->mapOrEquivalentLists);
    }

    /** @return array<string, array{string, string, list<string>}> */
    public static function competingListValues(): array
    {
        return [
            'empty object after a string' => ['["x",{}]', '["x","Array"]', ['Array to string conversion']],
            'empty object before a string' => ['[{},"x"]', '[[],"x"]', []],
        ];
    }

    /** @param list<string> $warnings */
    #[DataProvider('competingListValues')]
    public function testCompetingListsReadEmptyObjectsAsBefore(string $json, string $expected, array $warnings): void
    {
        $serializer = JSON::createSerializer();

        $model = $serializer->deserialize('{"competingLists":'.$json.'}', EmptyObjectHolder::class, 'json');
        [$body, $raised] = self::withWarnings(static fn () => $serializer->serialize($model, 'json'));

        self::assertSame('{"competingLists":'.$expected.'}', $body);
        self::assertSame($warnings, $raised);
    }

    public function testEmptyObjectInAMapOfUnionsIsWrittenAsBefore(): void
    {
        [$body, $warnings] = self::withWarnings(static fn () => JSON::createSerializer()->serialize(new EmptyObjectHolder(amountsLast: ['b' => 12, 'a' => new \stdClass()]), 'json'));

        self::assertSame('{"amountsLast":{"b":12,"a":1}}', $body);
        self::assertSame(['Object of class stdClass could not be converted to int'], $warnings);
    }

    /** @return array<string, array{EmptyObjectHolder, class-string<\Throwable>, string}> */
    public static function failingWrites(): array
    {
        return [
            'empty object before a number in a map of unions' => [new EmptyObjectHolder(amountsLast: ['a' => new \stdClass(), 'b' => 12]), \TypeError::class, 'must be of type stdClass, int given'],
            'empty object after a string in a string list' => [new EmptyObjectHolder(scalarOrCollection: ['x', new \stdClass()]), \Error::class, 'Object of class stdClass could not be converted to string'],
        ];
    }

    /** @param class-string<\Throwable> $exception */
    #[DataProvider('failingWrites')]
    public function testEmptyObjectWritesFailAsBefore(EmptyObjectHolder $model, string $exception, string $message): void
    {
        $this->expectException($exception);
        $this->expectExceptionMessage($message);

        JSON::createSerializer()->serialize($model, 'json');
    }

    /** @return array<string, array{string, string}> */
    public static function modelRoundTrips(): array
    {
        return [
            'union empty object' => ['{"value":{}}', '{"value":{}}'],
            'union empty list' => ['{"value":[]}', '{"value":[]}'],
            'union object' => ['{"value":{"x":1}}', '{"value":{"x":1}}'],
            'union number' => ['{"value":12.5}', '{"value":12.5}'],
            'union numeric string' => ['{"value":"12.5"}', '{"value":"12.5"}'],
            'union null' => ['{"value":null}', '{}'],
            'omitted' => ['{}', '{}'],
            'union nested' => ['{"value":{"x":{},"y":[{}],"z":{"a":{"b":{}}},"0":{}}}', '{"value":{"x":{},"y":[{}],"z":{"a":{"b":{}}},"0":{}}}'],
            'union list' => ['{"value":[{},[],{"a":{}}]}', '{"value":[{},[],{"a":{}}]}'],
            'list member first' => ['{"listFirst":{}}', '{"listFirst":{}}'],
            'nested union' => ['{"nested":{}}', '{"nested":{}}'],
            'nested union with nested empty object' => ['{"nested":{"a":{}}}', '{"nested":{"a":{}}}'],
            'nested union integer' => ['{"nested":12}', '{"nested":12}'],
            'string list member empty object' => ['{"scalarOrCollection":{}}', '{"scalarOrCollection":{}}'],
            'string list member empty object in list' => ['{"scalarOrCollection":[{}]}', '{"scalarOrCollection":[{}]}'],
            'string list member nested empty object' => ['{"scalarOrCollection":{"a":{},"b":"x"}}', '{"scalarOrCollection":{"a":{},"b":"x"}}'],
            'map only empty object' => ['{"map":{}}', '{"map":{}}'],
            'map only nested' => ['{"map":{"x":{},"y":[{}],"z":{"a":{"b":{}}},"0":{}}}', '{"map":{"x":{},"y":[{}],"z":{"a":{"b":{}}},"0":{}}}'],
            'required map nested' => ['{"requiredMap":{"x":{},"y":[]}}', '{"requiredMap":{"x":{},"y":[]}}'],
            'mixed' => ['{"any":{}}', '{"any":{}}'],
            'mixed nested' => ['{"any":[{},{"a":{}},[]]}', '{"any":[{},{"a":{}},[]]}'],
            'union zero-based keys' => ['{"value":{"0":{},"1":{"0":1}}}', '{"value":{"0":{},"1":{"0":1}}}'],
            'union zero-keyed object in list' => ['{"value":[{"0":1},[]]}', '{"value":[{"0":1},[]]}'],
            'list member first zero key' => ['{"listFirst":{"0":1}}', '{"listFirst":{"0":1}}'],
            'list member first zero-based strings' => ['{"listFirst":{"0":"true","1":"123","2":"1e500"}}', '{"listFirst":{"0":"true","1":"123","2":"1e500"}}'],
            'nested union zero key' => ['{"nested":{"0":1}}', '{"nested":{"0":1}}'],
            'map only zero-keyed value' => ['{"map":{"x":{"0":1}}}', '{"map":{"x":{"0":1}}}'],
            'mixed zero key' => ['{"any":{"0":[{"0":1}]}}', '{"any":{"0":[{"0":1}]}}'],
            'map of unions' => ['{"unionMap":{"x":{},"y":[]}}', '{"unionMap":{"x":[],"y":[]}}'],
            'map of unions list first' => ['{"unionMap":{"y":[],"x":{}}}', '{"unionMap":{"y":[],"x":[]}}'],
            'list of unions' => ['{"unionList":[{},[]]}', '{"unionList":[[],[]]}'],
            'map of unions with a number' => ['{"amountsLast":{"a":{},"b":12.5}}', '{"amountsLast":{"a":[],"b":[12.5]}}'],
            'map of unions with an integer first' => ['{"amountsLast":{"b":12,"a":{}}}', '{"amountsLast":{"b":12.0,"a":0.0}}'],
            'union with an enum' => ['{"withEnum":{}}', '{"withEnum":[]}'],
            'union with a model' => ['{"withModel":{}}', '{"withModel":[]}'],
            'union with competing maps' => ['{"competing":{}}', '{"competing":[]}'],
        ];
    }

    #[DataProvider('modelRoundTrips')]
    public function testModelRoundTripKeepsEmptyObjects(string $json, string $expected): void
    {
        $serializer = JSON::createSerializer();

        $model = $serializer->deserialize($json, EmptyObjectHolder::class, 'json');

        self::assertSame($expected, $serializer->serialize($model, 'json'));
    }

    public function testEmptyObjectsAreReturnedAsDistinctObjects(): void
    {
        $serializer = JSON::createSerializer();

        $model = $serializer->deserialize('{"value":{"a":{},"b":{}},"map":{"a":{},"b":{}},"any":{"a":{},"b":{}}}', EmptyObjectHolder::class, 'json');

        foreach ([$model->value, $model->map, $model->any] as $value) {
            self::assertIsArray($value);
            self::assertInstanceOf(\stdClass::class, $value['a']);
            self::assertInstanceOf(\stdClass::class, $value['b']);
            self::assertNotSame($value['a'], $value['b']);
        }
        self::assertInstanceOf(\stdClass::class, $serializer->deserialize('{"value":{}}', EmptyObjectHolder::class, 'json')->value);
        self::assertSame([], $serializer->deserialize('{"map":{}}', EmptyObjectHolder::class, 'json')->map);
    }

    public function testModelReadsAnEmptyObjectAsItsDefaults(): void
    {
        self::assertEquals(new EmptyObjectOptionalFields(), JSON::createSerializer()->deserialize('{}', EmptyObjectOptionalFields::class, 'json'));
    }

    /** @return array<string, array{string, string, mixed}> */
    public static function typedValues(): array
    {
        return [
            'typed map' => ['{}', 'array<string, string>', []],
            'typed list' => ['{}', 'array<string>', []],
            'typed map of maps' => ['{"a":{}}', 'array<string, array<string, string>>', ['a' => []]],
            'list of lists' => ['[{}]', 'array<array<int>>', [[]]],
            'integer' => ['{}', 'int', 0],
            'float' => ['{}', 'float', 0.0],
            'boolean' => ['{}', 'bool', false],
        ];
    }

    #[DataProvider('typedValues')]
    public function testTypedConsumersReadAnEmptyObjectAsAnEmptyArray(string $json, string $type, mixed $expected): void
    {
        self::assertSame($expected, JSON::createSerializer()->deserialize($json, $type, 'json'));
    }

    /** @return array<string, array{string}> */
    public static function typedLists(): array
    {
        return [
            'free-form map first' => ['typedList'],
            'typed list first' => ['typedListFirst'],
        ];
    }

    #[DataProvider('typedLists')]
    public function testTypedListItemReadsAnEmptyObjectAsAnEmptyArray(string $property): void
    {
        $model = JSON::createSerializer()->deserialize('{"'.$property.'":[{"id":1},{}]}', EmptyObjectHolder::class, 'json');

        self::assertIsArray($model->{$property});
        self::assertSame([], $model->{$property}[1]);
        self::assertCount(0, $model->{$property}[1]);
    }

    public function testRequiredMapOfUnionsIsSentBackThroughAnOptionalField(): void
    {
        $serializer = JSON::createSerializer();

        $read = $serializer->deserialize('{"unionMap":{"a":{},"b":[]}}', EmptyObjectRequiredUnionMap::class, 'json');

        self::assertSame(['a' => [], 'b' => []], $read->unionMap);
        self::assertSame('{"unionMap":{"a":[],"b":[]}}', $serializer->serialize(new EmptyObjectHolder(unionMap: $read->unionMap), 'json'));
    }

    public function testNestedUnionTakesAnEmptyObject(): void
    {
        $serializer = JSON::createSerializer();

        $model = $serializer->deserialize('{"nested":{}}', EmptyObjectHolder::class, 'json');

        self::assertInstanceOf(\stdClass::class, $model->nested);
        self::assertSame('{"nested":{}}', $serializer->serialize($model, 'json'));
        self::assertSame('{"nested":{}}', $serializer->serialize(new EmptyObjectHolder(nested: new \stdClass()), 'json'));
    }

    /** @return array<string, array{string, string, string}> */
    public static function zeroKeyedObjectsReadAsLists(): array
    {
        return [
            'typed list' => ['{"0":"a","1":"b"}', '["a","b"]', 'array<string>'],
            'typed map' => ['{"0":"a"}', '["a"]', 'array<string, string>'],
            'free-form map' => ['{"0":{"0":1}}', '[{"0":1}]', 'array<string, mixed>'],
            'string' => ['{"0":"a"}', '["a"]', 'string'],
            'integer' => ['{"0":1}', '[1]', 'int'],
            'enum' => ['{"0":"red"}', '["red"]', '\\'.\OpenAPI\OpenAPI\Models\Shared\Color::class],
            'date' => ['{"0":"2020-01-01"}', '["2020-01-01"]', '\Brick\DateTime\LocalDate'],
            'map field' => ['{"map":{"0":1}}', '{"map":[1]}', EmptyObjectHolder::class],
            'typed list item' => ['{"typedList":[{"id":1},{"0":1}]}', '{"typedList":[{"id":1},[1]]}', EmptyObjectHolder::class],
            'list member first nested' => ['{"listFirst":{"x":{"0":1}}}', '{"listFirst":{"x":[1]}}', EmptyObjectHolder::class],
            'map of unions' => ['{"unionMap":{"x":{"0":{}}}}', '{"unionMap":{"x":[{}]}}', EmptyObjectHolder::class],
            'list of unions' => ['{"unionList":[{"0":1}]}', '{"unionList":[[1]]}', EmptyObjectHolder::class],
            'map of unions with a number' => ['{"amountsLast":{"a":{"0":1},"b":12.5}}', '{"amountsLast":{"a":[1],"b":12.5}}', EmptyObjectHolder::class],
            'union with an enum' => ['{"withEnum":{"0":1}}', '{"withEnum":[1]}', EmptyObjectHolder::class],
            'union with a model' => ['{"withModel":{"0":1}}', '{"withModel":[1]}', EmptyObjectHolder::class],
            'union with competing maps' => ['{"competing":{"0":"a"}}', '{"competing":["a"]}', EmptyObjectHolder::class],
            'discriminated union field' => ['{"id":1,"unionField":{"tag":{"0":"x"}}}', '{"id":1,"unionField":{"tag":["x"]}}', ObjectWithOptionalNullableDiscriminatedUnion::class],
        ];
    }

    #[DataProvider('zeroKeyedObjectsReadAsLists')]
    public function testTypedConsumersReadAZeroKeyedObjectAsAList(string $object, string $list, string $type): void
    {
        $serializer = JSON::createSerializer();

        [$fromObject, $objectFailure] = self::read($serializer, $object, $type);
        [$fromList, $listFailure] = self::read($serializer, $list, $type);

        self::assertSame($listFailure, $objectFailure);
        self::assertEquals($fromList, $fromObject);
        if ($listFailure === null) {
            self::assertSame(self::write($serializer, $fromList, $type), self::write($serializer, $fromObject, $type));
        }
    }

    /** @return array{mixed, string|null} */
    private static function read(\Speakeasy\Serializer\Serializer $serializer, string $json, string $type): array
    {
        try {
            return [$serializer->deserialize($json, $type, 'json'), null];
        } catch (\Throwable $e) {
            return [null, $e::class.': '.$e->getMessage()];
        }
    }

    /** @return array{string|null, list<string>} */
    private static function write(\Speakeasy\Serializer\Serializer $serializer, mixed $value, string $type): array
    {
        return self::withWarnings(static function () use ($serializer, $value, $type): ?string {
            try {
                return $serializer->serialize($value, 'json', null, $type);
            } catch (\Throwable $e) {
                return $e::class.': '.$e->getMessage();
            }
        });
    }

    public function testZeroKeyedObjectsAreReturnedAsObjects(): void
    {
        $model = JSON::createSerializer()->deserialize('{"value":{"0":"a","1":{"0":1}},"map":{"x":{"0":1}},"any":{"0":1}}', EmptyObjectHolder::class, 'json');

        self::assertInstanceOf(\stdClass::class, $model->value);
        self::assertSame('a', $model->value->{'0'});
        self::assertEquals((object) [1], $model->value->{'1'});
        self::assertEquals((object) [1], $model->map['x']);
        self::assertEquals((object) [1], $model->any);
    }

    /** @return array<string, array{string, string, class-string<\Throwable>, string}> */
    public static function typedFailures(): array
    {
        return [
            'string' => ['{}', 'string', NonStringCastableTypeException::class, 'Cannot convert value of type "array" to string'],
            'string with nested empty object' => ['{"a":{}}', 'string', NonStringCastableTypeException::class, 'Cannot convert value of type "array" to string'],
            'enum' => ['{}', '\\'.\OpenAPI\OpenAPI\Models\Shared\Color::class, \TypeError::class, 'array given'],
            'date' => ['{}', '\Brick\DateTime\LocalDate', \TypeError::class, 'array given'],
            'date-time' => ['{}', '\DateTime', \TypeError::class, 'array given'],
            'big integer' => ['{}', '\Brick\Math\BigInteger', \TypeError::class, 'array given'],
            'big decimal' => ['{}', '\Brick\Math\BigDecimal', \TypeError::class, 'array given'],
            'nullable string' => ['{}', 'string|null', RuntimeException::class, 'Could not deserialize into union string|NULL.'],
            'discriminated union container' => ['{"id":1,"unionField":{}}', ObjectWithOptionalNullableDiscriminatedUnion::class, NonVisitableTypeException::class, 'Union Discriminator Field "tag" not found in data'],
            'discriminated union field' => ['{"id":1,"unionField":{"tag":{}}}', ObjectWithOptionalNullableDiscriminatedUnion::class, NonVisitableTypeException::class, 'Union Discriminator Field "tag" not found in data'],
        ];
    }

    /** @param class-string<\Throwable> $exception */
    #[DataProvider('typedFailures')]
    public function testTypedConsumersFailAsForAnEmptyArray(string $json, string $type, string $exception, string $message): void
    {
        try {
            JSON::createSerializer()->deserialize($json, $type, 'json');
            self::fail('Expected '.$exception);
        } catch (\Throwable $e) {
            self::assertInstanceOf($exception, $e);
            self::assertStringContainsString($message, $e->getMessage());
        }
    }

    /** @return array<string, array{string, string, mixed, string|null}> */
    public static function nestedValues(): array
    {
        $empty = new \stdClass();

        return [
            'typed map in a nullable list of lists' => ['[[{}]]', 'array<array<array<string, int>>>|null', [[[]]], '[[{}]]'],
            'typed map in a nullable map of lists' => ['{"a":[{}]}', 'array<string, array<array<string, int>>>|null', ['a' => [[]]], '{"a":[{}]}'],
            'boolean in a nullable list of lists' => ['[[{}]]', 'array<array<bool>>|null', [[false]], '[[false]]'],
            'mixed in a nullable list of lists' => ['[[{}]]', 'array<array<mixed>>|null', [[$empty]], '[[{}]]'],
            'free-form map in a nullable list' => ['[{"x":{}}]', 'array<array<string, mixed>>|null', [['x' => $empty]], '[{"x":{}}]'],
            'model in a nullable list of lists' => ['[[{"extras":{}}]]', 'array<array<\\OpenAPI\\OpenAPI\\Tests\\EmptyObjectRow|string>>|null', [[new EmptyObjectRow(extras: [])]], '[[{"extras":{}}]]'],
            'typed map of maps in a nullable list' => ['[{"x":{}}]', 'array<string|array<string, array<string, int>>>|null', [['x' => []]], '[{"x":[]}]'],
            'free-form model in a nullable list of lists' => ['[[{"data":{}}]]', 'array<array<\\OpenAPI\\OpenAPI\\Tests\\EmptyObjectFreeForm>>|null', [[new EmptyObjectFreeForm(data: $empty)]], '[[{"data":{}}]]'],
            'free-form model in a nullable list' => ['[{"data":{},"map":{"a":{}}}]', 'array<\\OpenAPI\\OpenAPI\\Tests\\EmptyObjectFreeForm>|null', [new EmptyObjectFreeForm(data: $empty, map: ['a' => $empty])], '[{"data":{},"map":{"a":{}}}]'],
            'free-form model in a nullable map' => ['{"k":{"data":{},"map":{}}}', 'array<string, \\OpenAPI\\OpenAPI\\Tests\\EmptyObjectFreeForm>|null', ['k' => new EmptyObjectFreeForm(data: $empty, map: [])], '{"k":{"data":{},"map":{}}}'],
            'typed map at depth four' => ['[[[{}]]]', 'array<array<array<array<string, int>>>>|null', [[[[]]]], '[[[{}]]]'],
            'eligible union in a nullable list of lists' => ['[[{}]]', 'array<array<array<string, mixed>|array<mixed>>>|null', [[[]]], '[[[]]]'],
            'free-form map or typed list' => ['{"x":{}}', 'array<string, mixed>|array<int>', ['x' => []], '{"x":[]}'],
            'free-form map or mixed list' => ['{"x":{}}', 'array<string, mixed>|array<mixed>', ['x' => $empty], '{"x":{}}'],
        ];
    }

    #[DataProvider('nestedValues')]
    public function testNestedEmptyObjectsFollowTheDeclaredType(string $json, string $type, mixed $expected, ?string $written): void
    {
        $serializer = JSON::createSerializer();

        $value = $serializer->deserialize($json, $type, 'json');

        self::assertEquals($expected, $value);
        if ($written !== null) {
            self::assertSame($written, $serializer->serialize($value, 'json', null, $type));
        }
    }

    public function testBooleanInANullableListOfListsKeepsItsLeaf(): void
    {
        $value = JSON::createSerializer()->deserialize('[[{}]]', 'array<array<bool>>|null', 'json');

        self::assertSame(false, $value[0][0]);
    }

    public function testStringFailureCarriesNoEmptyObjects(): void
    {
        try {
            JSON::createSerializer()->deserialize('{"a":{},"b":[{}]}', 'string', 'json');
            self::fail('Expected '.NonStringCastableTypeException::class);
        } catch (NonStringCastableTypeException $e) {
            self::assertSame(['a' => [], 'b' => [[]]], $e->getValue());
        }
    }

    /** @return array<string, array{string}> */
    public static function handlerTypes(): array
    {
        return [
            'enum' => ['\\'.\OpenAPI\OpenAPI\Models\Shared\Color::class],
            'date' => ['\Brick\DateTime\LocalDate'],
            'date-time' => ['\DateTime'],
            'big integer' => ['\Brick\Math\BigInteger'],
            'big decimal' => ['\Brick\Math\BigDecimal'],
        ];
    }

    #[DataProvider('handlerTypes')]
    public function testTypedHandlersReceiveNoEmptyObjects(string $type): void
    {
        $ignoreArgs = ini_set('zend.exception_ignore_args', '0');
        try {
            JSON::createSerializer()->deserialize('{"a":{},"b":[{}]}', $type, 'json');
            self::fail('Expected a TypeError');
        } catch (\TypeError $e) {
            self::assertStringContainsString('array given', $e->getMessage());
            $frames = array_filter($e->getTrace(), static fn (array $frame): bool => str_ends_with($frame['class'] ?? '', 'Handler') || in_array($frame['function'], ['from', 'tryFrom'], true));
            self::assertNotEmpty($frames);
            foreach ($frames as $frame) {
                foreach ($frame['args'] ?? [] as $argument) {
                    if (is_array($argument)) {
                        array_walk_recursive($argument, static fn (mixed $item) => self::assertIsNotObject($item));
                    }
                }
            }
        } finally {
            ini_set('zend.exception_ignore_args', (string) $ignoreArgs);
        }
    }

    /** @return array<string, array{string, mixed}> */
    public static function documents(): array
    {
        $empty = new \stdClass();

        return [
            'root empty object' => ['{}', $empty],
            'root empty object with whitespace' => [" {\t\n\r } ", $empty],
            'root empty list' => ['[]', []],
            'root list' => ['[{},[],{"a":{}}]', [$empty, [], ['a' => $empty]]],
            'duplicate key ending with an empty object' => ['{"a":1,"a":{}}', ['a' => $empty]],
            'duplicate key ending with a value' => ['{"a":{},"a":1}', ['a' => 1]],
            'numeric keys' => ['{"0":{},"1":[]}', (object) [$empty, []]],
            'root zero key' => ['{"0":1}', (object) [1]],
            'zero key with whitespace' => [" {\t\n\r \"0\" \t\n\r : 1 } ", (object) [1]],
            'escaped zero key' => ['{"\\u0030":1,"1":2}', (object) [1, 2]],
            'zero-based keys with a gap' => ['{"0":1,"2":3}', [0 => 1, 2 => 3]],
            'zero-based keys in reverse order' => ['{"1":1,"0":0}', [1 => 1, 0 => 0]],
            'zero-based keys with an extra key' => ['{"0":1,"a":2}', [0 => 1, 'a' => 2]],
            'padded zero key' => ['{"00":1}', ['00' => 1]],
            'nested zero keys' => ['{"0":{"0":1},"1":[{"0":[]}]}', (object) [(object) [1], [(object) [[]]]]],
            'duplicate zero keys' => ['{"0":1,"0":2}', (object) [2]],
            'duplicate zero key replacing a zero-keyed object' => ['{"0":{"0":1},"0":{"a":1}}', (object) [['a' => 1]]],
            'duplicate zero key ending with a zero-keyed object' => ['{"0":{"a":1},"0":{"0":1}}', (object) [(object) [1]]],
            'zero key inside a string' => ['{"s":"{\\"0\\":1}","l":[1]}', ['s' => '{"0":1}', 'l' => [1]]],
            'zero key beside escaped control keys' => ['{"0":"\\u0000","1":{}}', (object) ["\0", $empty]],
            'empty key' => ['{"":{}}', ['' => $empty]],
            'NUL-prefixed key' => ['{"\u0000a":1,"x":{}}', ["\0a" => 1, 'x' => $empty]],
            'braces inside strings' => ['{"s":"{}","t":"{ }","o":{}}', ['s' => '{}', 't' => '{ }', 'o' => $empty]],
            'escaped quotes' => ['{"q":"\"{}\"","r":"\\\\","o":{}}', ['q' => '"{}"', 'r' => '\\', 'o' => $empty]],
            'whitespace inside braces' => ["{\"w\":{ \t\n\r }}", ['w' => $empty]],
            'large integer' => ['{"n":12345678901234567890,"o":{}}', ['n' => '12345678901234567890', 'o' => $empty]],
            'zero fraction' => ['{"f":1.0,"o":{}}', ['f' => 1.0, 'o' => $empty]],
            'null' => ['{"n":null,"o":{}}', ['n' => null, 'o' => $empty]],
            'string' => ['"{}"', []],
            'escaped control keys' => ['{"\u0000":1,"\u0001":{},"o":{}}', ["\0" => 1, "\x01" => $empty, 'o' => $empty]],
            'uppercase escaped control key' => ['{"\u001F":1,"o":{}}', ["\x1f" => 1, 'o' => $empty]],
        ];
    }

    #[DataProvider('documents')]
    public function testDecodedTreeMatchesTheJsonDocument(string $json, mixed $expected): void
    {
        $value = JSON::createSerializer()->deserialize($json, 'mixed', 'json');

        self::assertEquals($expected, $value);
        self::assertSame(json_encode($expected, JSON_PRESERVE_ZERO_FRACTION), json_encode($value, JSON_PRESERVE_ZERO_FRACTION));
    }

    /** @return array<string, array{string, mixed}> */
    public static function objectDocuments(): array
    {
        return array_filter(array_diff_key(self::documents(), ['string' => true]), static fn (array $row): bool => preg_match('/\{\s*"(?:0|\\\\u0030)"\s*:/', $row[0]) === 0);
    }

    #[DataProvider('objectDocuments')]
    public function testDecodedTreeMatchesTheJsonDocumentWhenPcreFails(string $json, mixed $expected): void
    {
        $visitor = new EmptyObjectJsonDeserializationVisitor(JSON_BIGINT_AS_STRING);
        $limit = ini_set('pcre.backtrack_limit', '1');
        try {
            $value = $visitor->prepare($json);
        } finally {
            ini_set('pcre.backtrack_limit', (string) $limit);
        }

        self::assertEquals($expected, $value);
        self::assertSame(json_encode($expected, JSON_PRESERVE_ZERO_FRACTION), json_encode($value, JSON_PRESERVE_ZERO_FRACTION));
    }

    public function testZeroKeyedObjectsAreReadAsListsWhenPcreFails(): void
    {
        $visitor = new EmptyObjectJsonDeserializationVisitor(JSON_BIGINT_AS_STRING);
        $limit = ini_set('pcre.backtrack_limit', '1');
        try {
            $value = $visitor->prepare('[{"0":1},{}]');
        } finally {
            ini_set('pcre.backtrack_limit', (string) $limit);
        }

        self::assertEquals([[1], new \stdClass()], $value);
    }

    public function testEmptyObjectsAreFoundWhenPcreFails(): void
    {
        $document = ['s' => str_repeat("a\n", 200), 'o' => new \stdClass(), 't' => str_repeat('\\"{}', 200), 'l' => [new \stdClass(), []], 'u' => '{ }'];
        $json = json_encode($document);
        $limit = ini_set('pcre.backtrack_limit', '100');
        try {
            self::assertFalse(preg_match_all('/"(?:[^"\\\\]++|\\\\.)*+"/', $json));
            $value = JSON::createSerializer()->deserialize($json, 'mixed', 'json');
        } finally {
            ini_set('pcre.backtrack_limit', (string) $limit);
        }

        self::assertEquals($document, $value);
        self::assertSame($json, json_encode($value));
    }

    /** @return array<string, array{string, string}> */
    public static function escapedControlCharacters(): array
    {
        return [
            'backspace' => ['\\b', "\x08"],
            'tab' => ['\\t', "\t"],
            'line feed' => ['\\n', "\n"],
            'form feed' => ['\\f', "\f"],
            'carriage return' => ['\\r', "\r"],
            'backspace as a unicode escape' => ['\\u0008', "\x08"],
            'vertical tab as an uppercase unicode escape' => ['\\u000B', "\x0B"],
        ];
    }

    #[DataProvider('escapedControlCharacters')]
    public function testOneItemListOfAControlCharacterIsNotTakenForAnEmptyObject(string $escape, string $character): void
    {
        $keys = implode(',', array_map(static fn (int $code): string => sprintf('"\\u%04x":1', $code), range(0, 7)));

        $value = JSON::createSerializer()->deserialize('{'.$keys.',"l":["'.$escape.'"],"o":{}}', 'mixed', 'json');

        self::assertSame([$character], $value['l']);
        self::assertInstanceOf(\stdClass::class, $value['o']);
    }

    #[DataProvider('escapedControlCharacters')]
    public function testKeyOfAControlCharacterIsNotTakenForAZeroKeyMarker(string $escape, string $character): void
    {
        $keys = implode(',', array_map(static fn (int $code): string => sprintf('"\\u%04x":1', $code), range(0, 7)));

        $value = JSON::createSerializer()->deserialize('{'.$keys.',"m":{"0":1,"'.$escape.'":2},"o":{"0":1}}', 'mixed', 'json');

        self::assertSame([0 => 1, $character => 2], $value['m']);
        self::assertEquals((object) [1], $value['o']);
    }

    public function testEmptyObjectsAreReadAsArraysWhenEveryControlKeyIsUsed(): void
    {
        $keys = implode(',', array_map(static fn (int $code): string => sprintf('"\\u%04x":1', $code), range(0, 31)));

        $value = JSON::createSerializer()->deserialize('{'.$keys.',"o":{}}', 'mixed', 'json');

        self::assertSame([], $value['o']);
        self::assertCount(33, $value);
    }

    public function testEmptyObjectIsKeptAtTheMaximumDepth(): void
    {
        $value = JSON::createSerializer()->deserialize(str_repeat('[', 510).'{}'.str_repeat(']', 510), 'mixed', 'json');

        for ($depth = 0; $depth < 510; $depth++) {
            self::assertIsArray($value);
            $value = $value[0];
        }
        self::assertInstanceOf(\stdClass::class, $value);
    }

    /** @return array<string, array{string, string}> */
    public static function malformedDocuments(): array
    {
        return [
            'syntax error' => ['{"a":{}', 'Could not decode JSON, syntax error - malformed JSON.'],
            'syntax error without empty objects' => ['{"a":1', 'Could not decode JSON, syntax error - malformed JSON.'],
            'syntax error inside an empty object' => ['{"a":{ x }}', 'Could not decode JSON, syntax error - malformed JSON.'],
            'depth' => [str_repeat('[', 512).'{}'.str_repeat(']', 512), 'Could not decode JSON, maximum stack depth exceeded.'],
            'depth reached by an empty object' => [str_repeat('[', 511).'{}'.str_repeat(']', 511), 'Could not decode JSON, maximum stack depth exceeded.'],
            'empty object as a key' => ['{{}:1}', 'Could not decode JSON, syntax error - malformed JSON.'],
            'empty object with whitespace as a later key' => ['{"a":1,{ } :2}', 'Could not decode JSON, syntax error - malformed JSON.'],
            'invalid UTF-8' => ["{\"a\":{},\"b\":\"\xB1\x31\"}", 'Could not decode JSON, malformed UTF-8 characters (incorrectly encoded?)'],
        ];
    }

    #[DataProvider('malformedDocuments')]
    public function testMalformedDocumentsFailAsBefore(string $json, string $message): void
    {
        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage($message);

        JSON::createSerializer()->deserialize($json, 'mixed', 'json');
    }

    #[DataProvider('malformedDocuments')]
    public function testMalformedDocumentsFailAsBeforeWhenPcreFails(string $json, string $message): void
    {
        $visitor = new EmptyObjectJsonDeserializationVisitor(JSON_BIGINT_AS_STRING);
        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage($message);

        $limit = ini_set('pcre.backtrack_limit', '1');
        try {
            $visitor->prepare($json);
        } finally {
            ini_set('pcre.backtrack_limit', (string) $limit);
        }
    }

    public function testCallerArraysAreNotChanged(): void
    {
        $object = new \stdClass();
        $input = ['value' => ['a' => $object], 'any' => $object];

        $model = JSON::createSerializer()->fromArray($input, EmptyObjectHolder::class);

        self::assertSame($object, $input['value']['a']);
        self::assertSame($object, $model->any);
        self::assertInstanceOf(\stdClass::class, $model->value['a']);
        self::assertSame('{"value":{"a":{}},"any":{}}', JSON::createSerializer()->serialize($model, 'json'));
    }
}
