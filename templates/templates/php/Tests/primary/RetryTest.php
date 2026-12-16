declare(strict_types=1);

namespace OpenAPI\OpenAPI\Tests;

use OpenAPI\OpenAPI\Tests\CommonHelpers;
use OpenAPI\OpenAPI\Tests\Helpers\Helpers;
use OpenAPI\OpenAPI\Models\Operations;
use OpenAPI\OpenAPI\Models\Errors;
use OpenAPI\OpenAPI\Utils;
use OpenAPI\OpenAPI\Utils\Retry;
use PHPUnit\Framework\TestCase;
use GuzzleHttp\Client;
use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\Exception\RequestException;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Middleware;
use GuzzleHttp\Psr7\Request;
use GuzzleHttp\Psr7\Response;
use PHPUnit\Framework\Attributes\DataProvider;
use Psr\Http\Client\NetworkExceptionInterface;
use Psr\Http\Message\RequestInterface;
use Psr\Http\Message\ResponseInterface;


final class RetryTest extends TestCase
{
    public static int|float|null $hrtime = null;

    function testRetriesSucceeds()
    {
        CommonHelpers::recordTest('retries-succeeds');

        $sdk = \OpenAPI\OpenAPI\SDK::builder()->setServerUrl(Helpers::getHttpBinUrl())->build();

        $this->assertInstanceOf(\OpenAPI\OpenAPI\SDK::class, $sdk);

        $response = $sdk->retries->retriesGet(requestId: uniqid());

        $this->assertNotNull($response);
        $this->assertEquals(200, $response->httpMeta->response->getStatusCode());
        $this->assertEquals(3, $response->retries->retries);
    }

    function testRetriesSuceedWithBody()
    {
        CommonHelpers::recordTest('retries-succeeds-with-body');

        $sdk = \OpenAPI\OpenAPI\SDK::builder()->setServerUrl(Helpers::getHttpBinUrl())->build();

        $this->assertInstanceOf(\OpenAPI\OpenAPI\SDK::class, $sdk);

        $response = $sdk->retries->retriesPost(requestId: uniqid(), requestBody: new Operations\RetriesPostRequestBody(fieldOne: 'one'));

        $this->assertNotNull($response);
        $this->assertEquals(200, $response->httpMeta->response->getStatusCode());
        $this->assertEquals(3, $response->retries->retries);
    }

    function testGlobalRetryConfigDisable()
    {
        CommonHelpers::recordTest('retries-global-config-disable');

        $sdk = \OpenAPI\OpenAPI\SDK::builder()->setServerUrl(Helpers::getHttpBinUrl())->setRetryConfig(new Retry\RetryConfigNone())->build();

        $this->assertInstanceOf(\OpenAPI\OpenAPI\SDK::class, $sdk);

        $this->expectException(Errors\APIException::class);
        $this->expectExceptionMessage('API error occurred');

        $response = $sdk->retries->retriesGet(requestId: uniqid(), numRetries: 2);
    }

    function testPerCallRetryConfigDisablesRetries()
    {
        $mock = new MockHandler([
            new Response(503),
            new Response(200, ['Content-Type' => 'application/json'], '{"retries":1}'),
        ]);
        $sdk = \OpenAPI\OpenAPI\SDK::builder()
            ->setClient(new Client(['handler' => HandlerStack::create($mock)]))
            ->setRetryConfig(new Retry\RetryConfigBackoff(1, 50, 1.1, 1000, false))
            ->build();
        $options = Utils\Options::builder()->setRetryConfig(new Retry\RetryConfigNone())->build();

        try {
            $sdk->retries->retriesGet(requestId: 'per-call-retries', options: $options);
            $this->fail('Expected the first 503 response to surface as an API error.');
        } catch (Errors\APIException $e) {
            $this->assertSame(503, $e->getCode());
        }
        $this->assertCount(1, $mock);
    }

    function testGlobalRetryConfigNoneRethrowsConnectException()
    {
        $connectException = new ConnectException('Connection timed out', new Request('GET', 'http://localhost'));
        $mock = new MockHandler([
            $connectException,
            new Response(200, ['Content-Type' => 'application/json'], '{"retries":1}'),
        ]);
        $sdk = \OpenAPI\OpenAPI\SDK::builder()
            ->setClient(new Client(['handler' => HandlerStack::create($mock)]))
            ->setRetryConfig(new Retry\RetryConfigNone())
            ->build();

        try {
            $sdk->retries->retriesGet(requestId: 'global-none-connect-error');
            $this->fail('Expected the connection error to be rethrown.');
        } catch (ConnectException $e) {
            $this->assertSame($connectException, $e);
        }
        $this->assertCount(1, $mock);
    }

    function testPerCallRetryConfigNoneRethrowsConnectException()
    {
        $connectException = new ConnectException('Connection timed out', new Request('GET', 'http://localhost'));
        $mock = new MockHandler([
            $connectException,
            new Response(200, ['Content-Type' => 'application/json'], '{"retries":1}'),
        ]);
        $sdk = \OpenAPI\OpenAPI\SDK::builder()
            ->setClient(new Client(['handler' => HandlerStack::create($mock)]))
            ->setRetryConfig(new Retry\RetryConfigBackoff(1, 50, 1.1, 1000, true))
            ->build();
        $options = Utils\Options::builder()->setRetryConfig(new Retry\RetryConfigNone())->build();

        try {
            $sdk->retries->retriesGet(requestId: 'per-call-none-connect-error', options: $options);
            $this->fail('Expected the connection error to be rethrown.');
        } catch (ConnectException $e) {
            $this->assertSame($connectException, $e);
        }
        $this->assertCount(1, $mock);
    }

    function testPermanentErrorWithoutPreviousIsRethrown()
    {
        $permanentError = new Retry\PermanentError('Permanent failure');

        try {
            Retry\RetryUtils::retryWrapper(fn () => throw $permanentError, new Retry\RetryConfigBackoff(1, 50, 1.1, 1000, true), ['5xx']);
            $this->fail('Expected the permanent error to be rethrown.');
        } catch (Retry\PermanentError $e) {
            $this->assertSame($permanentError, $e);
        }
    }

    function testMaxElapsedTimeStopsAtMillisecondCutoff()
    {
        $this->assertMaxElapsedTimeCutoff(1_000_000_000_000, [400_000_000, 800_000_000, 1_000_000_000, 1_000_999_999, 1_001_000_000]);
    }

    function testMaxElapsedTimeAcceptsFloatClockReadings()
    {
        $this->assertMaxElapsedTimeCutoff(1.0e12, [4.0e8, 8.0e8, 1.0e9, 1_000_999_999.0, 1.001e9]);
    }

    /**
     * @param  array<int|float>  $offsets  nanoseconds after $start reported by the clock after each attempt
     */
    private function assertMaxElapsedTimeCutoff(int|float $start, array $offsets): void
    {
        $attempts = 0;
        self::$hrtime = $start;
        try {
            $response = Retry\RetryUtils::retryWrapper(function () use ($start, $offsets, &$attempts) {
                if ($attempts === count($offsets)) {
                    throw new \Error('Retried past the maxElapsedTime cutoff');
                }
                self::$hrtime = $start + $offsets[$attempts++];

                return new Response(503);
            }, new Retry\RetryConfigBackoff(0, 0, 1.1, 1000, false), ['5xx']);
        } finally {
            self::$hrtime = null;
        }

        $this->assertSame(503, $response->getStatusCode());
        $this->assertSame(count($offsets), $attempts);
    }

    function testPerCallBackoffOverridesSdkNone()
    {
        $mock = new MockHandler([
            new Response(503),
            new Response(200, ['Content-Type' => 'application/json'], '{"retries":1}'),
        ]);
        $sdk = \OpenAPI\OpenAPI\SDK::builder()
            ->setClient(new Client(['handler' => HandlerStack::create($mock)]))
            ->setRetryConfig(new Retry\RetryConfigNone())
            ->build();
        $options = Utils\Options::builder()->setRetryConfig(new Retry\RetryConfigBackoff(1, 50, 1.1, 1000, false))->build();

        $response = $sdk->retries->retriesGet(requestId: 'per-call-backoff', options: $options);

        $this->assertSame(200, $response->httpMeta->response->getStatusCode());
        $this->assertCount(0, $mock);
    }

    function testGlobalRetryConfigSuccess()
    {
        CommonHelpers::recordTest('retries-global-config-success');

        $sdk = \OpenAPI\OpenAPI\SDK::builder()->setServerUrl(Helpers::getHttpBinUrl())->setRetryConfig(new Retry\RetryConfigBackoff(1, 50, 1.1, 1000, false))->build();

        $this->assertInstanceOf(\OpenAPI\OpenAPI\SDK::class, $sdk);

        $response = $sdk->retries->retriesGet(requestId: uniqid(), numRetries: 10);

        $this->assertNotNull($response);
        $this->assertEquals(200, $response->httpMeta->response->getStatusCode());
        $this->assertEquals(10, $response->retries->retries);
    }

    function testGlobalRetryConfigTimeout()
    {
        CommonHelpers::recordTest('retries-global-config-timeout');

        $sdk = \OpenAPI\OpenAPI\SDK::builder()->setServerUrl(Helpers::getHttpBinUrl())->setRetryConfig(new Retry\RetryConfigBackoff(1, 50, 1.1, 100, false))->build();

        $this->assertInstanceOf(\OpenAPI\OpenAPI\SDK::class, $sdk);

        $this->expectException(Errors\APIException::class);
        $this->expectExceptionMessage('API error occurred');

        $response = $sdk->retries->retriesGet(requestId: uniqid(), numRetries: 100);
    }

    function testRetriesHeader()
    {
        CommonHelpers::recordTest('retries-header');

        $sdk = \OpenAPI\OpenAPI\SDK::builder()->setServerUrl(Helpers::getHttpBinUrl())->build();

        $this->assertInstanceOf(\OpenAPI\OpenAPI\SDK::class, $sdk);

        $options = Utils\Options::builder()->setRetryCodes(["4xx", "5xx"])->setRetryConfig(new Retry\RetryConfigBackoff(5000, 10000, 1.1, 10000, false))->build();

        $response = $sdk->retries->retriesAfter(requestId: uniqid(), numRetries: 3, options: $options);

        $this->assertNotNull($response);
        $this->assertEquals(200, $response->httpMeta->response->getStatusCode());
        $this->assertEquals(3, $response->retries->retries);
    }

    function testRetriesAttemptCountBackoff()
    {
        CommonHelpers::recordTest('retries-attempt-count-backoff');

        $sdk = \OpenAPI\OpenAPI\SDK::builder()->setServerUrl(Helpers::getHttpBinUrl())->build();

        $this->assertInstanceOf(\OpenAPI\OpenAPI\SDK::class, $sdk);

        $response = $sdk->retries->retriesAttemptCount(
            requestId: uniqid(),
            numRetries: 3,
            retryAfterMsVal: 1
        );

        $this->assertNotNull($response);
        $this->assertEquals(200, $response->httpMeta->response->getStatusCode());
        $this->assertEquals(3, $response->retries->retries);
    }

    function testRetriesAttemptCountBackoffZero()
    {
        CommonHelpers::recordTest('retries-attempt-count-zero');

        $sdk = \OpenAPI\OpenAPI\SDK::builder()->setServerUrl(Helpers::getHttpBinUrl())->build();

        $this->assertInstanceOf(\OpenAPI\OpenAPI\SDK::class, $sdk);

        $this->expectException(Errors\APIException::class);
        $this->expectExceptionMessage('API error occurred');

        $response = $sdk->retries->retriesAttemptCountZero(
            requestId: uniqid(),
            numRetries: 2,
            retryAfterMsVal: 1
        );
    }

    function testRetriesRetryConnectionErrorsReject()
    {
        CommonHelpers::recordTest('retries-retry-connection-errors-reject');

        $this->assertConnectionErrorRetried('{"reject_count": 1}', ConnectException::class);
    }

    function testRetriesRetryConnectionErrorsReset()
    {
        CommonHelpers::recordTest('retries-retry-connection-errors-reset');

        $this->assertConnectionErrorRetried('{"reset_count": 1}', RequestException::class);
    }

    /**
     * @param  class-string<\Exception>  $transportError
     */
    private function assertConnectionErrorRetried(string $faultSettings, string $transportError): void
    {
        $transactions = [];
        $handlerStack = HandlerStack::create();
        $handlerStack->push(Middleware::history($transactions));
        $sdk = \OpenAPI\OpenAPI\SDK::builder()
            ->setServerUrl(Helpers::getHttpBinUrl())
            ->setClient(new Client(['handler' => $handlerStack]))
            ->build();
        $requestId = uniqid();

        $response = $sdk->retries->retriesGetRetryConnectionErrors(faultSettings: $faultSettings, numRetries: 2, requestId: $requestId, requestIdQueryParameter: $requestId);

        $this->assertSame(200, $response->httpMeta->response->getStatusCode());
        $this->assertNotNull($response->retries);
        $this->assertSame(2, $response->retries->retries);

        $attempts = array_map(
            fn (array $transaction) => $transaction['error'] !== null ? get_class($transaction['error']) : $transaction['response']->getStatusCode(),
            $transactions,
        );
        $this->assertSame([$transportError, 503, 200], $attempts);
        if ($transactions[0]['error'] instanceof RequestException) {
            $this->assertFalse($transactions[0]['error']->hasResponse());
        }
    }

    function testRetriesTimeout()
    {
        CommonHelpers::recordTest('retries-timeout');

        $sdk = \OpenAPI\OpenAPI\SDK::builder()->setServerUrl(Helpers::getHttpBinUrl())->build();

        $this->assertInstanceOf(\OpenAPI\OpenAPI\SDK::class, $sdk);

        $options = Utils\Options::builder()->setRetryCodes(["4xx", "5xx"])->setRetryConfig(new Retry\RetryConfigBackoff(1, 50, 1.1, 100, false))->build();
        $this->expectException(Errors\APIException::class);
        $this->expectExceptionMessage('API error occurred');

        $response = $sdk->retries->retriesGet(requestId: uniqid(), numRetries: 1000000000, options: $options);
    }

    function testRetriesConnectError()
    {
        CommonHelpers::recordTest('retries-connect-error');

        $transactions = [];
        $handlerStack = HandlerStack::create();
        $handlerStack->push(Middleware::history($transactions));

        $sdk = \OpenAPI\OpenAPI\SDK::builder()
            ->setServerUrl(Helpers::getHttpBinUrl())
            ->setClient(new Client(['handler' => $handlerStack]))
            ->setRetryConfig(new Retry\RetryConfigBackoff(1, 50, 1.1, 1000, false))
            ->build();

        $this->assertInstanceOf(\OpenAPI\OpenAPI\SDK::class, $sdk);

        try {
            $sdk->retries->retriesConnectErrorGet();
            $this->fail('Expected the connection error to be thrown.');
        } catch (ConnectException $e) {
            $this->assertStringContainsString('Failed to connect', $e->getMessage());
        }
        $this->assertCount(1, $transactions);
    }

    /**
     * @return array<string, array{Retry\RetryStrategy, \Exception}>
     */
    public static function connectionErrors(): array
    {
        $cases = [];
        foreach (self::backoffStrategies() as $name => [$strategy]) {
            $request = new Request('GET', 'http://localhost');
            $cases["{$name}, guzzle connect exception"] = [$strategy, new ConnectException('Connection refused', $request)];
            $cases["{$name}, custom network exception"] = [$strategy, new StubNetworkException('Network unreachable', $request)];
            $cases["{$name}, connection reset before response"] = [$strategy, new RequestException('Connection reset by peer', $request, null, null, ['errno' => 56])];
        }

        return $cases;
    }

    #[DataProvider('connectionErrors')]
    function testConnectionErrorRetriedWhenRetryConnectionErrorsEnabled(Retry\RetryStrategy $strategy, \Exception $connectionError)
    {
        $sends = 0;
        $response = null;
        $thrown = null;
        try {
            $response = Retry\RetryUtils::retryWrapper(
                $this->sendSequence([$connectionError, new Response(200)], $sends),
                $this->backoffConfig($strategy, true),
                ['503'],
            );
        } catch (\Exception $e) {
            $thrown = $e;
        }

        $this->assertSame(2, $sends);
        $this->assertNull($thrown);
        $this->assertSame(200, $response->getStatusCode());
    }

    #[DataProvider('connectionErrors')]
    function testConnectionErrorNotRetriedWhenRetryConnectionErrorsDisabled(Retry\RetryStrategy $strategy, \Exception $connectionError)
    {
        $sends = 0;
        $thrown = null;
        try {
            Retry\RetryUtils::retryWrapper(
                $this->sendSequence([$connectionError, new Response(200)], $sends),
                $this->backoffConfig($strategy, false),
                ['503'],
            );
        } catch (\Exception $e) {
            $thrown = $e;
        }
        $this->assertSame(1, $sends);
        $this->assertSame($connectionError, $thrown);
    }

    /**
     * @return array<string, array{Retry\RetryStrategy, bool, \Exception}>
     */
    public static function nonConnectionErrors(): array
    {
        $cases = [];
        foreach (self::backoffStrategies() as $name => [$strategy]) {
            foreach ([true, false] as $retryConnectionErrors) {
                $flag = $retryConnectionErrors ? 'enabled' : 'disabled';
                $request = new Request('GET', 'http://localhost');
                $cases["{$name}, {$flag}, connection reset after response"] = [$strategy, $retryConnectionErrors, new RequestException('Connection reset by peer', $request, new Response(503), null, ['errno' => 56])];
                $cases["{$name}, {$flag}, request exception with another error number"] = [$strategy, $retryConnectionErrors, new RequestException('Malformed URL', $request, null, null, ['errno' => 3])];
                $cases["{$name}, {$flag}, request exception without handler context"] = [$strategy, $retryConnectionErrors, new RequestException('Request failed', $request)];
                $cases["{$name}, {$flag}, runtime exception"] = [$strategy, $retryConnectionErrors, new \RuntimeException('Unexpected failure')];
            }
        }

        return $cases;
    }

    #[DataProvider('nonConnectionErrors')]
    function testNonConnectionErrorNotRetried(Retry\RetryStrategy $strategy, bool $retryConnectionErrors, \Exception $exception)
    {
        $sends = 0;
        $thrown = null;
        try {
            Retry\RetryUtils::retryWrapper(
                $this->sendSequence([$exception, new Response(200)], $sends),
                $this->backoffConfig($strategy, $retryConnectionErrors),
                ['503'],
            );
        } catch (\Exception $e) {
            $thrown = $e;
        }
        $this->assertSame(1, $sends);
        $this->assertSame($exception, $thrown);
    }

    /**
     * @return array<string, array{Retry\RetryStrategy, bool}>
     */
    public static function backoffStrategiesWithRetryConnectionErrors(): array
    {
        $cases = [];
        foreach (self::backoffStrategies() as $name => [$strategy]) {
            $cases["{$name}, enabled"] = [$strategy, true];
            $cases["{$name}, disabled"] = [$strategy, false];
        }

        return $cases;
    }

    #[DataProvider('backoffStrategiesWithRetryConnectionErrors')]
    function testRetryableStatusRetriedRegardlessOfRetryConnectionErrors(Retry\RetryStrategy $strategy, bool $retryConnectionErrors)
    {
        $sends = 0;
        $response = Retry\RetryUtils::retryWrapper(
            $this->sendSequence([new Response(503), new Response(200)], $sends),
            $this->backoffConfig($strategy, $retryConnectionErrors),
            ['503'],
        );

        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(2, $sends);
    }

    /**
     * @return array<string, array{int, array<string>, bool}>
     */
    public static function retryableStatusCodes(): array
    {
        return [
            'uppercase range' => [503, ['5XX'], true],
            'lowercase range' => [503, ['5xx'], true],
            'mixed case range' => [503, ['5xX'], true],
            'other range' => [503, ['4XX'], false],
            'exact code' => [503, ['503'], true],
            'status outside range' => [404, ['5XX'], false],
        ];
    }

    /**
     * @param  array<string>  $statusCodes
     */
    #[DataProvider('retryableStatusCodes')]
    function testIsRetryableResponse(int $status, array $statusCodes, bool $expected)
    {
        $this->assertSame($expected, Retry\RetryUtils::isRetryableResponse(new Response($status), $statusCodes));
    }

    function testUppercaseRangeRetried()
    {
        $sends = 0;
        $response = Retry\RetryUtils::retryWrapper(
            $this->sendSequence([new Response(503), new Response(200)], $sends),
            new Retry\RetryConfigBackoff(1, 1, 1.1, 1000, false),
            ['5XX'],
        );

        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(2, $sends);
    }

    function testSdkRetriesConnectExceptionWhenRetryConnectionErrorsEnabled()
    {
        $mock = new MockHandler([
            new ConnectException('Connection refused', new Request('GET', 'http://localhost')),
            new Response(200, ['Content-Type' => 'application/json'], '{"retries":1}'),
        ]);
        $sdk = \OpenAPI\OpenAPI\SDK::builder()
            ->setClient(new Client(['handler' => HandlerStack::create($mock)]))
            ->setRetryConfig(new Retry\RetryConfigBackoff(1, 1, 1.1, 1000, true))
            ->build();

        $response = $sdk->retries->retriesGet(requestId: 'connect-error-retried');

        $this->assertSame(200, $response->httpMeta->response->getStatusCode());
        $this->assertCount(0, $mock);
    }

    function testSdkRethrowsConnectExceptionWhenRetryConnectionErrorsDisabled()
    {
        $connectException = new ConnectException('Connection refused', new Request('GET', 'http://localhost'));
        $mock = new MockHandler([
            $connectException,
            new Response(200, ['Content-Type' => 'application/json'], '{"retries":1}'),
        ]);
        $sdk = \OpenAPI\OpenAPI\SDK::builder()
            ->setClient(new Client(['handler' => HandlerStack::create($mock)]))
            ->setRetryConfig(new Retry\RetryConfigBackoff(1, 1, 1.1, 1000, false))
            ->build();

        try {
            $sdk->retries->retriesGet(requestId: 'connect-error-not-retried');
            $this->fail('Expected the connection error to be thrown.');
        } catch (ConnectException $e) {
            $this->assertSame($connectException, $e);
        }
        $this->assertCount(1, $mock);
    }

    /**
     * @return array<string, array{Retry\RetryStrategy}>
     */
    private static function backoffStrategies(): array
    {
        return [
            'backoff' => [Retry\RetryStrategy::BACKOFF],
            'attempt count backoff' => [Retry\RetryStrategy::ATTEMPT_COUNT_BACKOFF],
        ];
    }

    private function backoffConfig(Retry\RetryStrategy $strategy, bool $retryConnectionErrors): Retry\RetryConfigBackoff
    {
        return new Retry\RetryConfigBackoff(1, 1, 1.1, 1000, $retryConnectionErrors, $strategy, 3);
    }

    /**
     * @param  array<\Exception|ResponseInterface>  $outcomes
     */
    private function sendSequence(array $outcomes, int &$sends): callable
    {
        return function () use (&$outcomes, &$sends): ResponseInterface {
            $sends++;
            $outcome = array_shift($outcomes);
            if ($outcome instanceof \Exception) {
                throw $outcome;
            }

            return $outcome;
        };
    }

    function testPaginationWithRetries()
    {
        CommonHelpers::recordTest('pagination-with-retries');

        $container = [];
        $history = Middleware::history($container);

        $handlerStack = HandlerStack::create();
        $handlerStack->push($history);

        $client = new \GuzzleHttp\Client([
            'handler' => $handlerStack
        ]);

        $sdk = \OpenAPI\OpenAPI\SDK::builder()->setServerUrl(Helpers::getHttpBinUrl())->setClient($client)->build();

        $result = $sdk->pagination->PaginationWithRetries();
        $count = 0;
        foreach ($result as $page) {
            $count += $page->res->resultArray ? count($page->res->resultArray) : 0;
        }

        $this->assertEquals(20, $count);
        $i = 0;
        foreach ($container as $transaction) {
            $this->assertEquals("/pagination/cursor_non_numeric", $transaction['request']->getUri()->getPath());
            $this->assertEquals("GET", $transaction['request']->getMethod());
            if ($i > 3) {
                $this->assertEquals(503, $transaction['response']->getStatusCode());    
            } else {
                $this->assertEquals(200, $transaction['response']->getStatusCode());
            }
        }
    }

}

final class StubNetworkException extends \RuntimeException implements NetworkExceptionInterface
{
    public function __construct(string $message, private RequestInterface $request)
    {
        parent::__construct($message);
    }

    public function getRequest(): RequestInterface
    {
        return $this->request;
    }
}

namespace OpenAPI\OpenAPI\Utils\Retry;

use OpenAPI\OpenAPI\Tests\RetryTest;

// Shadows hrtime() for the unqualified calls in RetryUtils; must be declared before RetryUtils first runs in the process.
function hrtime(bool $as_number = false): array|int|float|false
{
    if (! $as_number || RetryTest::$hrtime === null) {
        return \hrtime($as_number);
    }

    return RetryTest::$hrtime;
}
