declare(strict_types=1);

namespace OpenAPI\OpenAPI\Tests;

use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Middleware;
use GuzzleHttp\Psr7\Response;
use OpenAPI\OpenAPI\SDK;
use OpenAPI\OpenAPI\Utils\JSON;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class EmptyObjectsLegacyAdditionalTest extends TestCase
{
    /** @return array<string, array{string, string}> */
    public static function unionValues(): array
    {
        return [
            'empty object' => ['{}', '[]'],
            'empty list' => ['[]', '[]'],
            'nested empty object' => ['{"x":{}}', '{"x":[]}'],
            'empty object in list' => ['[{}]', '[[]]'],
        ];
    }

    #[DataProvider('unionValues')]
    public function testResponseEmptyObjectIsReadAsAnEmptyArray(string $json, string $expected): void
    {
        $log = [];
        $stack = HandlerStack::create(new MockHandler([
            new Response(200, ['Content-Type' => 'application/json'], '{"json":'.$json.'}'),
            new Response(200, ['Content-Type' => 'application/json'], '{"json":[]}'),
        ]));
        $stack->push(Middleware::history($log));
        $sdk = SDK::builder()->setServerUrl('http://localhost')->setClient(new \GuzzleHttp\Client(['handler' => $stack]))->build();

        $read = $sdk->unions->collectionOneOfPost(request: []);
        $sdk->unions->collectionOneOfPost(request: $read->res->json);

        self::assertIsArray($read->res->json);
        self::assertSame($expected, (string) $log[1]['request']->getBody());
    }

    public function testMixedEmptyObjectIsReadAsAnEmptyArray(): void
    {
        self::assertSame(['a' => []], JSON::createSerializer()->deserialize('{"a":{}}', 'mixed', 'json'));
        self::assertFalse(class_exists('OpenAPI\OpenAPI\Utils\EmptyObjectJsonDeserializationVisitor'));
    }
}
