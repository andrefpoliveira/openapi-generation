declare(strict_types=1);

namespace OpenAPI\OpenAPI\Tests;

use OpenAPI\OpenAPI\Models\Operations\PathEncodingRequest;
use OpenAPI\OpenAPI\SDK;
use OpenAPI\OpenAPI\Utils\ParamsMetadata;
use OpenAPI\OpenAPI\Utils\SpeakeasyMetadata;
use OpenAPI\OpenAPI\Utils\Utils;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class LegacySimplePathParamRequest
{
    public function __construct(
        #[SpeakeasyMetadata('pathParam:style=simple,explode=false,name=id')]
        public mixed $id = null,
    ) {
    }
}

final class LegacyJsonPathParamRequest
{
    public function __construct(
        #[SpeakeasyMetadata('pathParam:serialization=json,name=id')]
        public mixed $id = null,
    ) {
    }
}

final class ParameterEncodingLegacyAdditionalTest extends TestCase
{
    public static function setUpBeforeClass(): void
    {
        // Loads the free functions declared alongside Utils, which ParamsMetadata::parse calls.
        class_exists(Utils::class);
    }

    public function testParametersPathEncodingLegacy(): void
    {
        CommonHelpers::recordTest('parameters-path-encoding');

        $log = [];
        $sdk = SDK::builder()
            ->setServerUrl(CommonHelpers::getHttpBinUrl())
            ->setClient(createRequestRecorderClient($log))
            ->build();

        $value = "abc 123:@!$&'()*+,;=";
        $response = $sdk->parameters->pathEncoding($value, $value);

        $this->assertEquals(200, $response->statusCode);
        $this->assertCount(1, $log);
        $this->assertEquals(
            "/anything/pathencoding/abc%20123:@!$&'()*+,;=/abc%20123:@!$&'()*+,;=",
            parse_url((string) $log[0]->requestUri, PHP_URL_PATH),
        );
    }

    public function testGenerateUrlLegacy(): void
    {
        $url = fn (string $type, mixed $value) => Utils::generateUrl('http://localhost', '/items/{id}', $type, new $type($value));

        $this->assertEquals('http://localhost/items/a/b', $url(LegacySimplePathParamRequest::class, 'a/b'));
        $this->assertEquals('http://localhost/items/a%2Fb', $url(LegacySimplePathParamRequest::class, 'a%2Fb'));
        $this->assertEquals('http://localhost/items/..', $url(LegacySimplePathParamRequest::class, '..'));
        $this->assertEquals('http://localhost/items/%7B%22k%22%3A%22a+b%22%7D', $url(LegacyJsonPathParamRequest::class, ['k' => 'a b']));
    }

    public function testLegacyMetadataHasNoAllowReserved(): void
    {
        foreach (['param1', 'param2'] as $property) {
            $metadata = SpeakeasyMetadata::find(
                (new \ReflectionProperty(PathEncodingRequest::class, $property))->getAttributes(SpeakeasyMetadata::class),
                'pathParam',
            );

            $this->assertStringNotContainsString('allowReserved', (string) $metadata);
        }
    }

    /**
     * @return array<string, array{string}>
     */
    public static function allowReservedMetadata(): array
    {
        return [
            'path leading' => ['pathParam:allowReserved=true,style=simple,explode=false,name=id'],
            'path suffix' => ['pathParam:style=simple,explode=false,name=id,allowReserved=true'],
            'query leading' => ['queryParam:allowReserved=true,style=form,explode=true,name=id'],
            'query suffix' => ['queryParam:style=form,explode=true,name=id,allowReserved=true'],
            'header leading' => ['header:allowReserved=true,style=simple,explode=false,name=id'],
            'header suffix' => ['header:style=simple,explode=false,name=id,allowReserved=true'],
        ];
    }

    #[DataProvider('allowReservedMetadata')]
    public function testParseRejectsAllowReservedLegacy(string $metadata): void
    {
        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('Failed to parse options');

        ParamsMetadata::parse($metadata);
    }
}
