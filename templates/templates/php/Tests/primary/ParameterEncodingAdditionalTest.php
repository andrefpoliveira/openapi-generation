declare(strict_types=1);

namespace OpenAPI\OpenAPI\Tests;

use GuzzleHttp\Psr7\Request;
use OpenAPI\OpenAPI\Models\Operations\PathEncodingRequest;
use OpenAPI\OpenAPI\SDK;
use OpenAPI\OpenAPI\Utils\ParamsMetadata;
use OpenAPI\OpenAPI\Utils\SpeakeasyMetadata;
use OpenAPI\OpenAPI\Utils\Utils;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class SimplePathParamRequest
{
    public function __construct(
        #[SpeakeasyMetadata('pathParam:style=simple,explode=false,name=id')]
        public mixed $id = null,
    ) {
    }
}

final class ExplodedPathParamRequest
{
    public function __construct(
        #[SpeakeasyMetadata('pathParam:style=simple,explode=true,name=id')]
        public mixed $id = null,
    ) {
    }
}

final class ReservedPathParamRequest
{
    public function __construct(
        #[SpeakeasyMetadata('pathParam:allowReserved=true,style=simple,explode=false,name=id')]
        public mixed $id = null,
    ) {
    }
}

final class JsonPathParamRequest
{
    public function __construct(
        #[SpeakeasyMetadata('pathParam:serialization=json,name=id')]
        public mixed $id = null,
    ) {
    }
}

final class ExplodedReservedPathParamRequest
{
    public function __construct(
        #[SpeakeasyMetadata('pathParam:allowReserved=true,style=simple,explode=true,name=id')]
        public mixed $id = null,
    ) {
    }
}

final class ReservedJsonPathParamRequest
{
    public function __construct(
        #[SpeakeasyMetadata('pathParam:allowReserved=true,serialization=json,name=id')]
        public mixed $id = null,
    ) {
    }
}

final class PathParamObject
{
    public function __construct(
        #[SpeakeasyMetadata('pathParam:name=k y')]
        public ?string $first = null,
        #[SpeakeasyMetadata('pathParam:name=n')]
        public ?string $second = null,
    ) {
    }
}

final class SlashNamePathParamObject
{
    public function __construct(
        #[SpeakeasyMetadata('pathParam:name=k/1')]
        public ?string $first = null,
    ) {
    }
}

final class SuffixedTruePathParamRequest
{
    public function __construct(
        #[SpeakeasyMetadata('pathParam:style=simple,explode=false,name=id,allowReserved=true')]
        public mixed $id = null,
    ) {
    }
}

final class SuffixedFalsePathParamRequest
{
    public function __construct(
        #[SpeakeasyMetadata('pathParam:style=simple,explode=false,name=id,allowReserved=false')]
        public mixed $id = null,
    ) {
    }
}

final class DuplicateReservedPathParamRequest
{
    public function __construct(
        #[SpeakeasyMetadata('pathParam:allowReserved=true,style=simple,explode=false,name=id,allowReserved=true')]
        public mixed $id = null,
    ) {
    }
}

final class SuffixedPathParamObject
{
    public function __construct(
        #[SpeakeasyMetadata('pathParam:name=k,allowReserved=true')]
        public ?string $suffixedTrue = null,
        #[SpeakeasyMetadata('pathParam:name=k,allowReserved=false')]
        public ?string $suffixedFalse = null,
    ) {
    }
}

final class EqualsInNamesPathParamsRequest
{
    public function __construct(
        #[SpeakeasyMetadata('pathParam:style=simple,explode=false,name=a=x')]
        public ?string $first = null,
        #[SpeakeasyMetadata('pathParam:style=simple,explode=false,name=b=y')]
        public ?string $second = null,
    ) {
    }
}

final class TwoPathParamsRequest
{
    public function __construct(
        #[SpeakeasyMetadata('pathParam:style=simple,explode=false,name=a')]
        public ?string $a = null,
        #[SpeakeasyMetadata('pathParam:style=simple,explode=false,name=b')]
        public ?string $b = null,
    ) {
    }
}

enum PathParamEnum: string
{
    case Slash = 'a/b';
}

final class ParameterEncodingAdditionalTest extends TestCase
{
    /** @var array<RequestLogEntry> */
    private array $log = [];

    public static function setUpBeforeClass(): void
    {
        // Loads the free functions declared alongside Utils, which ParamsMetadata::parse calls.
        class_exists(Utils::class);
    }

    private function recordingSdk(): SDK
    {
        return SDK::builder()
            ->setServerUrl(CommonHelpers::getHttpBinUrl())
            ->setClient(createRequestRecorderClient($this->log))
            ->build();
    }

    private function recordedPath(): string
    {
        $this->assertCount(1, $this->log);

        return (string) parse_url((string) $this->log[0]->requestUri, PHP_URL_PATH);
    }

    /**
     * @param  class-string  $type
     */
    private function sendWithGeneratedUrl(string $path, string $type, mixed $value): void
    {
        $url = Utils::generateUrl(CommonHelpers::getHttpBinUrl(), $path, $type, new $type($value));
        createRequestRecorderClient($this->log)->send(new Request('GET', $url));
    }

    public function testParametersPathEncoding(): void
    {
        CommonHelpers::recordTest('parameters-path-encoding');

        $value = "abc 123:@!$&'()*+,;=";
        $response = $this->recordingSdk()->parameters->pathEncoding($value, $value);

        $this->assertEquals(200, $response->httpMeta->response->getStatusCode());
        $this->assertEquals(
            "/anything/pathencoding/abc%20123%3A%40%21%24%26%27%28%29%2A%2B%2C%3B%3D/abc%20123:@!$&'()*+,;=",
            $this->recordedPath(),
        );
    }

    public function testPathEncodingKeepsSlashWithOverride(): void
    {
        $this->recordingSdk()->parameters->pathEncoding('a/b', 'a/b');

        $this->assertEquals('/anything/pathencoding/a%2Fb/a/b', $this->recordedPath());
    }

    public function testPathEncodingEncodesQueryAndFragmentWithOverride(): void
    {
        $this->recordingSdk()->parameters->pathEncoding('x', 'a?b#c');

        $this->assertEquals('/anything/pathencoding/x/a%3Fb%23c', $this->recordedPath());
        $this->assertNull(parse_url((string) $this->log[0]->requestUri, PHP_URL_QUERY));
        $this->assertNull(parse_url((string) $this->log[0]->requestUri, PHP_URL_FRAGMENT));
    }

    public function testPathEncodingRejectsDotSegmentExposedByOverride(): void
    {
        try {
            $this->recordingSdk()->parameters->pathEncoding('x', 'a/../b');
            $this->fail('expected an InvalidArgumentException');
        } catch (\InvalidArgumentException $e) {
            $this->assertEquals('path parameter "param2" contains a dot segment', $e->getMessage());
        }

        $this->assertSame([], $this->log);
    }

    public function testPathEncodingSendsNoRequestForDotSegment(): void
    {
        try {
            $this->recordingSdk()->parameters->pathEncoding('..', 'x');
            $this->fail('expected an InvalidArgumentException');
        } catch (\InvalidArgumentException $e) {
            $this->assertEquals('path parameter "param1" contains a dot segment', $e->getMessage());
        }

        $this->assertSame([], $this->log);
    }

    /**
     * @return array<string, array{class-string, mixed, string}>
     */
    public static function encodedValues(): array
    {
        return [
            'scalar slash' => [SimplePathParamRequest::class, 'a/b', 'a%2Fb'],
            'scalar delimiters' => [SimplePathParamRequest::class, 'x y?#%', 'x%20y%3F%23%25'],
            'scalar pre-encoded' => [SimplePathParamRequest::class, 'a%2Fb', 'a%252Fb'],
            'scalar parent prefix' => [SimplePathParamRequest::class, '../x', '..%2Fx'],
            'list' => [SimplePathParamRequest::class, ['a/b', 'c d'], 'a%2Fb,c%20d'],
            'map' => [SimplePathParamRequest::class, ['k/1' => 'a b'], 'k%2F1,a%20b'],
            'map exploded' => [ExplodedPathParamRequest::class, ['k/1' => 'a b'], 'k%2F1=a%20b'],
            'object' => [SimplePathParamRequest::class, new PathParamObject('a/b', 'c d'), 'k%20y,a%2Fb,n,c%20d'],
            'object exploded' => [ExplodedPathParamRequest::class, new PathParamObject('a/b', 'c d'), 'k%20y=a%2Fb,n=c%20d'],
            'backed enum' => [SimplePathParamRequest::class, PathParamEnum::Slash, 'a%2Fb'],
            'json' => [JsonPathParamRequest::class, ['k' => 'a b'], '%7B%22k%22%3A%22a%20b%22%7D'],
            'json with override' => [ReservedJsonPathParamRequest::class, ['k' => 'a b'], '%7B%22k%22%3A%22a%20b%22%7D'],
            'override scalar' => [ReservedPathParamRequest::class, 'a/b c:d?#%', 'a/b%20c:d%3F%23%25'],
            'override map key' => [ReservedPathParamRequest::class, ['k/1' => 'a/b'], 'k%2F1,a/b'],
            'override map exploded' => [ExplodedReservedPathParamRequest::class, ['k/1' => 'a/b'], 'k%2F1=a/b'],
            'override list' => [ReservedPathParamRequest::class, ['a/b', 'c d'], 'a/b,c%20d'],
            'override object' => [ReservedPathParamRequest::class, new SlashNamePathParamObject('a/b'), 'k%2F1,a/b'],
            'override object exploded' => [ExplodedReservedPathParamRequest::class, new SlashNamePathParamObject('a/b'), 'k%2F1=a/b'],
            'override backed enum' => [ReservedPathParamRequest::class, PathParamEnum::Slash, 'a/b'],
        ];
    }

    /**
     * @param  class-string  $type
     */
    #[DataProvider('encodedValues')]
    public function testGenerateUrlEncodesValues(string $type, mixed $value, string $expected): void
    {
        $this->assertEquals(
            'http://localhost/items/'.$expected,
            Utils::generateUrl('http://localhost', '/items/{id}', $type, new $type($value)),
        );
    }

    public function testGenerateUrlLeavesPlaceholdersForUnsupportedNames(): void
    {
        $this->assertEquals(
            'http://localhost/items/{a=x}/{b=y}',
            Utils::generateUrl('http://localhost', '/items/{a=x}/{b=y}', EqualsInNamesPathParamsRequest::class, new EqualsInNamesPathParamsRequest('alpha', 'beta')),
        );
    }

    public function testGenerateUrlEncodesGlobalPathParameter(): void
    {
        $globals = ['parameters' => ['pathParam' => ['id' => 'a/b']]];

        $this->assertEquals(
            'http://localhost/items/a%2Fb',
            Utils::generateUrl('http://localhost', '/items/{id}', SimplePathParamRequest::class, new SimplePathParamRequest(), $globals),
        );
    }

    /**
     * @return array<string, array{class-string, mixed, ?array<string, mixed>}>
     */
    public static function dotSegmentValues(): array
    {
        return [
            'scalar dot' => [SimplePathParamRequest::class, '.', null],
            'scalar dot dot' => [SimplePathParamRequest::class, '..', null],
            'list' => [SimplePathParamRequest::class, ['..'], null],
            'override parent' => [ReservedPathParamRequest::class, 'a/../b', null],
            'override current' => [ReservedPathParamRequest::class, 'a/./b', null],
            'global' => [SimplePathParamRequest::class, null, ['parameters' => ['pathParam' => ['id' => '..']]]],
        ];
    }

    /**
     * @param  class-string  $type
     * @param  ?array<string, mixed>  $globals
     */
    #[DataProvider('dotSegmentValues')]
    public function testGenerateUrlRejectsDotSegments(string $type, mixed $value, ?array $globals): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('path parameter "id" contains a dot segment');

        Utils::generateUrl('http://localhost', '/items/{id}', $type, new $type($value), $globals);
    }

    /**
     * @return array<string, array{class-string, string, string}>
     */
    public static function dottedValues(): array
    {
        return [
            'inner dot' => [SimplePathParamRequest::class, 'a.b', 'a.b'],
            'dot dot prefix' => [SimplePathParamRequest::class, '..a', '..a'],
            'three dots' => [SimplePathParamRequest::class, '...', '...'],
            'encoded dots' => [SimplePathParamRequest::class, '%2e%2e', '%252e%252e'],
            'override dotted segment' => [ReservedPathParamRequest::class, 'a/..b/c', 'a/..b/c'],
        ];
    }

    /**
     * @param  class-string  $type
     */
    #[DataProvider('dottedValues')]
    public function testGenerateUrlAcceptsDottedValues(string $type, string $value, string $expected): void
    {
        $this->assertEquals(
            'http://localhost/items/'.$expected,
            Utils::generateUrl('http://localhost', '/items/{id}', $type, new $type($value)),
        );
    }

    /**
     * @return array<string, array{string, class-string, string, string}>
     */
    public static function expandedSegmentValues(): array
    {
        return [
            'dot before literal suffix' => ['/anything/items/{id}.json', SimplePathParamRequest::class, '.', '/anything/items/..json'],
            'slash in own segment' => ['/anything/items/{id}/details', SimplePathParamRequest::class, 'a/b', '/anything/items/a%2Fb/details'],
            'dot segment only in fragment' => ['/anything/items/x#{id}', ReservedPathParamRequest::class, 'a/../b', '/anything/items/x'],
            'dot segment only in query' => ['/anything/items/x?view={id}', ReservedPathParamRequest::class, 'a/../b', '/anything/items/x'],
            'dot segment only in fragment before literal query' => ['/anything/items/x#{id}?view=full', ReservedPathParamRequest::class, 'a/../b', '/anything/items/x'],
            'value after literal encoded dot' => ['/anything/items/%2e{id}/details', SimplePathParamRequest::class, 'x', '/anything/items/%2ex/details'],
            'encoded dot value in own segment' => ['/anything/items/{id}/details', SimplePathParamRequest::class, '%2e', '/anything/items/%252e/details'],
        ];
    }

    /**
     * @param  class-string  $type
     */
    #[DataProvider('expandedSegmentValues')]
    public function testGeneratedUrlSendsExpandedSegment(string $path, string $type, string $value, string $expected): void
    {
        $this->sendWithGeneratedUrl($path, $type, $value);

        $this->assertEquals($expected, $this->recordedPath());
    }

    /**
     * @return array<string, array{string, class-string, string}>
     */
    public static function expandedDotSegmentValues(): array
    {
        return [
            'empty value after literal dot' => ['/anything/items/.{id}/details', SimplePathParamRequest::class, ''],
            'override slash after literal dots' => ['/anything/items/..{id}/details', ReservedPathParamRequest::class, '/x'],
            'dot in own segment' => ['/anything/items/{id}/details', SimplePathParamRequest::class, '.'],
            'dot dot in own segment' => ['/anything/items/{id}/details', SimplePathParamRequest::class, '..'],
            'dot dot before literal fragment' => ['/anything/items/{id}#tag', SimplePathParamRequest::class, '..'],
            'dot dot before literal query' => ['/anything/items/{id}?view=full', SimplePathParamRequest::class, '..'],
            'dot dot before literal query and fragment' => ['/anything/items/{id}?view=full#tag', SimplePathParamRequest::class, '..'],
            'dot after literal lowercase encoded dot' => ['/anything/items/%2e{id}/details', SimplePathParamRequest::class, '.'],
            'dot before literal uppercase encoded dot' => ['/anything/items/{id}%2E/details', SimplePathParamRequest::class, '.'],
        ];
    }

    /**
     * @param  class-string  $type
     */
    #[DataProvider('expandedDotSegmentValues')]
    public function testGeneratedUrlRejectsExpandedDotSegment(string $path, string $type, string $value): void
    {
        try {
            $this->sendWithGeneratedUrl($path, $type, $value);
            $this->fail('expected an InvalidArgumentException');
        } catch (\InvalidArgumentException $e) {
            $this->assertEquals('path parameter "id" contains a dot segment', $e->getMessage());
        }

        $this->assertSame([], $this->log);
    }

    public function testGenerateUrlNamesEveryPlaceholderOfDotSegment(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        $this->expectExceptionMessage('path parameters "a", "b" contain a dot segment');

        Utils::generateUrl('http://localhost', '/items/{a}{b}', TwoPathParamsRequest::class, new TwoPathParamsRequest('.', '.'));
    }

    public function testGenerateUrlChecksOnlyOperationPathSegmentsWithResolvedPlaceholders(): void
    {
        $this->assertEquals(
            'http://localhost/./base/items/./.{missing}/x',
            Utils::generateUrl('http://localhost/./base', '/items/./.{missing}/{id}', SimplePathParamRequest::class, new SimplePathParamRequest('x')),
        );
    }

    public function testPathEncodingRequestMetadata(): void
    {
        $metadata = fn (string $property) => SpeakeasyMetadata::find(
            (new \ReflectionProperty(PathEncodingRequest::class, $property))->getAttributes(SpeakeasyMetadata::class),
            'pathParam',
        );

        $this->assertSame('pathParam:style=simple,explode=false,name=param1', $metadata('param1'));
        $this->assertSame('pathParam:allowReserved=true,style=simple,explode=false,name=param2', $metadata('param2'));
    }

    public function testParseAcceptsLeadingAllowReservedOnPathMetadata(): void
    {
        $metadata = ParamsMetadata::parse('pathParam:allowReserved=true,style=simple,explode=false,name=id');

        $this->assertTrue($metadata?->allowReserved);
        $this->assertSame('id', $metadata?->name);
    }

    /**
     * @return array<string, array{class-string, mixed}>
     */
    public static function misplacedAllowReservedValues(): array
    {
        return [
            'parameter suffix true' => [SuffixedTruePathParamRequest::class, 'v/1'],
            'parameter suffix false' => [SuffixedFalsePathParamRequest::class, 'v/1'],
            'duplicate after leading option' => [DuplicateReservedPathParamRequest::class, 'v/1'],
            'property suffix true' => [ExplodedPathParamRequest::class, new SuffixedPathParamObject(suffixedTrue: 'v/1')],
            'property suffix false' => [ExplodedPathParamRequest::class, new SuffixedPathParamObject(suffixedFalse: 'v/1')],
        ];
    }

    /**
     * @param  class-string  $type
     */
    #[DataProvider('misplacedAllowReservedValues')]
    public function testGenerateUrlRejectsMisplacedAllowReserved(string $type, mixed $value): void
    {
        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('Failed to parse options');

        Utils::generateUrl('http://localhost', '/items/{id}', $type, new $type($value));
    }

    /**
     * @return array<string, array{string}>
     */
    public static function nonPathAllowReservedMetadata(): array
    {
        return [
            'query' => ['queryParam:allowReserved=true,style=form,explode=true,name=id'],
            'header' => ['header:allowReserved=true,style=simple,explode=false,name=id'],
        ];
    }

    #[DataProvider('nonPathAllowReservedMetadata')]
    public function testParseRejectsAllowReservedOutsidePathMetadata(string $metadata): void
    {
        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('Failed to parse options');

        ParamsMetadata::parse($metadata);
    }
}
