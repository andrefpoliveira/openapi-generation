declare(strict_types=1);

namespace OpenAPI\OpenAPI\Tests;

use GuzzleHttp\Client;
use GuzzleHttp\ClientInterface;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\Psr7\Response;
use OpenAPI\OpenAPI\Hooks\AfterErrorContext;
use OpenAPI\OpenAPI\Hooks\AfterErrorHook;
use OpenAPI\OpenAPI\Hooks\AfterSuccessContext;
use OpenAPI\OpenAPI\Hooks\AfterSuccessHook;
use OpenAPI\OpenAPI\Hooks\BeforeRequestContext;
use OpenAPI\OpenAPI\Hooks\BeforeRequestHook;
use OpenAPI\OpenAPI\Hooks\ErrorResponseContext;
use OpenAPI\OpenAPI\Hooks\HookRegistration;
use OpenAPI\OpenAPI\Hooks\SDKInitHook;
use OpenAPI\OpenAPI\Hooks\SDKRequestContext;
use OpenAPI\OpenAPI\Models\Errors\APIException;
use OpenAPI\OpenAPI\SDK;
use OpenAPI\OpenAPI\SDKBuilder;
use OpenAPI\OpenAPI\SDKConfiguration;
use OpenAPI\OpenAPI\Utils\SecurityClient;
use PHPUnit\Framework\TestCase;
use Psr\Http\Message\RequestInterface;
use Psr\Http\Message\ResponseInterface;

final class BuilderAdditionalTest extends TestCase
{
    private function mockHandler(int $responses): MockHandler
    {
        return new MockHandler(array_fill(0, $responses, new Response(
            200,
            ['Content-Type' => 'application/json'],
            '{"args":{"globalQueryParam":"value"}}'
        )));
    }

    private function sendGlobalsQuery(SDK $sdk, MockHandler $mock): RequestInterface
    {
        $sdk->globals->globalsQueryParameterGet();

        return $mock->getLastRequest();
    }

    private function innerClient(SecurityClient $client): object
    {
        return (new \ReflectionProperty(SecurityClient::class, 'client'))->getValue($client);
    }

    public function testBuildsDoNotShareConfiguration(): void
    {
        $builder = SDK::builder()->setServerUrl('http://example.test')->setSecurity('key');

        $first = $builder->build();
        $second = $builder->build();

        $this->assertNotSame($first->sdkConfiguration, $second->sdkConfiguration);
        $this->assertSame($first->sdkConfiguration, $first->globals->sdkConfig);
        $this->assertNotSame($first->sdkConfiguration->hooks, $second->sdkConfiguration->hooks);
    }

    public function testDefaultBuilderRegistersHooksOncePerBuiltSdk(): void
    {
        $registrations = HookRegistration::$registrations;
        $builder = SDK::builder();

        $first = $builder->build();
        $this->assertSame($registrations + 1, HookRegistration::$registrations);

        $second = $builder->build();
        $this->assertSame($registrations + 2, HookRegistration::$registrations);
        $this->assertNotSame($first->sdkConfiguration->hooks, $second->sdkConfiguration->hooks);
    }

    public function testBuilderClonedBeforeFirstBuildRegistersItsOwnHooks(): void
    {
        $registrations = HookRegistration::$registrations;
        $builder = SDK::builder();
        $clone = clone $builder;

        $first = $builder->build();
        $second = $clone->build();

        $this->assertSame($registrations + 2, HookRegistration::$registrations);
        $this->assertNotSame($first->sdkConfiguration->hooks, $second->sdkConfiguration->hooks);
    }

    public function testBuildersClonedBeforeSourceBuildRegisterTheirOwnHooks(): void
    {
        $registrations = HookRegistration::$registrations;
        $builder = SDK::builder();
        $firstClone = clone $builder;
        $secondClone = clone $builder;

        $hooks = [$firstClone->build()->sdkConfiguration->hooks];
        $this->assertSame($registrations + 2, HookRegistration::$registrations);

        $hooks[] = $secondClone->build()->sdkConfiguration->hooks;
        $this->assertSame($registrations + 3, HookRegistration::$registrations);

        $hooks[] = $builder->build()->sdkConfiguration->hooks;
        $this->assertSame($registrations + 3, HookRegistration::$registrations);
        $this->assertCount(3, array_unique(array_map(spl_object_id(...), $hooks)));
    }

    public function testDefaultBuilderReinitializedWithConfigurationGetsItsOwnHooks(): void
    {
        $first = SDK::builder()->build();
        $builder = SDK::builder();
        $builder->__construct(clone $first->sdkConfiguration);

        $second = $builder->build();
        $this->assertNotSame($first->sdkConfiguration->hooks, $second->sdkConfiguration->hooks);
    }

    public function testSubclassWithNonPublicCloneBuilds(): void
    {
        $this->assertFalse(method_exists(SDKBuilder::class, '__clone'));
        $builder = new class extends SDKBuilder {
            private function __clone()
            {
            }
        };

        $this->assertInstanceOf(SDK::class, $builder->build());
    }

    public function testUnbuiltDefaultBuildersCompareByConfiguration(): void
    {
        $first = SDK::builder();
        $second = SDK::builder();

        $this->assertTrue($first == $second);

        $second->setServerUrl('http://other.example.test');
        $this->assertFalse($first == $second);
    }

    public function testSettersAfterBuildDoNotReachEarlierSdk(): void
    {
        $mock = $this->mockHandler(2);
        $builder = SDK::builder()
            ->setClient(new Client(['handler' => $mock]))
            ->setServerUrl('http://first.example.test')
            ->setGlobalQueryParam('first')
            ->setSecurity('first-key');
        $first = $builder->build();

        $builder->setServerUrl('http://second.example.test')->setGlobalQueryParam('second')->setSecurity('second-key');
        $second = $builder->build();

        $request = $this->sendGlobalsQuery($first, $mock);
        $this->assertSame('first.example.test', $request->getUri()->getHost());
        $this->assertSame('globalQueryParam=first', $request->getUri()->getQuery());
        $this->assertSame(['first-key'], $request->getHeader('Authorization'));

        $request = $this->sendGlobalsQuery($second, $mock);
        $this->assertSame('second.example.test', $request->getUri()->getHost());
        $this->assertSame('globalQueryParam=second', $request->getUri()->getQuery());
        $this->assertSame(['second-key'], $request->getHeader('Authorization'));
    }

    public function testRepeatedBuildsWrapClientOnce(): void
    {
        $mock = $this->mockHandler(3);
        $transport = new Client(['handler' => $mock]);
        $builder = SDK::builder()
            ->setClient($transport)
            ->setServerUrl('http://example.test')
            ->setGlobalQueryParam('value')
            ->setSecurity('key');

        foreach ([$builder->build(), $builder->build(), $builder->build()] as $sdk) {
            $client = $sdk->sdkConfiguration->client;
            $this->assertInstanceOf(SecurityClient::class, $client);
            $this->assertSame($transport, $this->innerClient($client));
            $this->assertSame($transport, $sdk->sdkConfiguration->defaultClient);

            $request = $this->sendGlobalsQuery($sdk, $mock);
            $this->assertSame(['key'], $request->getHeader('Authorization'));
        }
    }

    public function testBuildLeavesBuilderConfigurationUntouched(): void
    {
        $config = new SDKConfiguration();
        $hooks = $config->hooks;
        $builder = (new SDKBuilder($config))->setServerUrl('http://example.test')->setSecurity('key');

        $sdk = $builder->build();
        $this->assertNull($config->client);
        $this->assertNull($config->defaultClient);
        $this->assertSame($hooks, $config->hooks);
        $this->assertNotSame($hooks, $sdk->sdkConfiguration->hooks);

        $transport = new Client(['handler' => $this->mockHandler(0)]);
        $builder->setClient($transport)->build();
        $this->assertSame($transport, $config->client);
        $this->assertNull($config->defaultClient);
    }

    public function testHooksRegisteredOnBuilderConfigurationAreCarriedIntoSdk(): void
    {
        $config = new SDKConfiguration();
        $hook = $this->headerHook('x-registered-on-config');
        $config->hooks->registerBeforeRequestHook($hook);
        $mock = $this->mockHandler(1);
        $sdk = $this->configure(new SDKBuilder($config), $mock)->build();

        $request = $this->sendGlobalsQuery($sdk, $mock);
        $this->assertSame(['true'], $request->getHeader('x-registered-on-config'));
        $this->assertSame(1, $hook->calls);
    }

    public function testSdksBuiltFromPassedConfigurationEachRunHandRegisteredHooks(): void
    {
        $config = new SDKConfiguration();
        $hook = $this->headerHook('x-registered-on-config');
        $config->hooks->registerBeforeRequestHook($hook);
        $mock = $this->mockHandler(2);
        $builder = $this->configure(new SDKBuilder($config), $mock);

        $first = $builder->build();
        $second = $builder->build();

        $this->assertNotSame($first->sdkConfiguration->hooks, $second->sdkConfiguration->hooks);
        $this->assertNotSame($config->hooks, $first->sdkConfiguration->hooks);
        $this->assertSame(['true'], $this->sendGlobalsQuery($first, $mock)->getHeader('x-registered-on-config'));
        $this->assertSame(['true'], $this->sendGlobalsQuery($second, $mock)->getHeader('x-registered-on-config'));
        $this->assertSame(2, $hook->calls);
    }

    public function testSdkInitHookRegisteredOnPassedConfigurationRunsForBuiltSdk(): void
    {
        $config = new SDKConfiguration();
        $hook = new class implements SDKInitHook {
            public int $calls = 0;

            public function sdkInit(string $baseUrl, ClientInterface $client): SDKRequestContext
            {
                $this->calls++;

                return new SDKRequestContext('http://init.example.test', $client);
            }
        };
        $config->hooks->registerSDKInitHook($hook);
        $mock = $this->mockHandler(1);
        $sdk = $this->configure(new SDKBuilder($config), $mock)->build();
        $this->assertSame(1, $hook->calls);

        $request = $this->sendGlobalsQuery($sdk, $mock);
        $this->assertSame('init.example.test', $request->getUri()->getHost());
        $this->assertSame(1, $hook->calls);
    }

    public function testHookRegisteredOnConfigurationBetweenBuildsReachesOnlyLaterSdk(): void
    {
        $config = new SDKConfiguration();
        $mock = $this->mockHandler(2);
        $builder = $this->configure(new SDKBuilder($config), $mock);

        $first = $builder->build();
        $config->hooks->registerBeforeRequestHook($this->headerHook('x-registered-between-builds'));
        $second = $builder->build();

        $this->assertFalse($this->sendGlobalsQuery($first, $mock)->hasHeader('x-registered-between-builds'));
        $this->assertSame(['true'], $this->sendGlobalsQuery($second, $mock)->getHeader('x-registered-between-builds'));
    }

    public function testHookRegisteredOnSdkBuiltFromPassedConfigurationStaysOnThatSdk(): void
    {
        $this->assertHookRegisteredOnFirstSdkStaysOnIt(new SDKBuilder(new SDKConfiguration()));
    }

    public function testHookRegisteredOnFirstSdkOfDefaultBuilderStaysOnThatSdk(): void
    {
        $this->assertHookRegisteredOnFirstSdkStaysOnIt(SDK::builder());
    }

    public function testBuildersGivenDifferentConfigurationsKeepTheirHooksApart(): void
    {
        $firstConfig = new SDKConfiguration();
        $firstConfig->hooks->registerBeforeRequestHook($this->headerHook('x-first'));
        $secondConfig = new SDKConfiguration();
        $secondConfig->hooks->registerBeforeRequestHook($this->headerHook('x-second'));
        $mock = $this->mockHandler(2);

        $first = $this->configure(new SDKBuilder($firstConfig), $mock)->build();
        $second = $this->configure(new SDKBuilder($secondConfig), $mock)->build();

        $request = $this->sendGlobalsQuery($first, $mock);
        $this->assertSame(['true'], $request->getHeader('x-first'));
        $this->assertFalse($request->hasHeader('x-second'));

        $request = $this->sendGlobalsQuery($second, $mock);
        $this->assertSame(['true'], $request->getHeader('x-second'));
        $this->assertFalse($request->hasHeader('x-first'));
    }

    public function testHooksRegisteredByInitHooksRunOncePerRequestWithPassedConfiguration(): void
    {
        $registrations = HookRegistration::$registrations;
        $config = new SDKConfiguration();
        $config->hooks->registerBeforeRequestHook($this->headerHook('x-registered-on-config'));
        $mock = $this->mockHandler(1);
        $builder = $this->configure(new SDKBuilder($config), $mock);
        $this->assertSame($registrations + 1, HookRegistration::$registrations);

        $trace = count(HookRegistration::$trace);
        $sdk = $builder->build();
        $this->assertSame($registrations + 2, HookRegistration::$registrations);
        $this->sendGlobalsQuery($sdk, $mock);

        $own = 'P'.($registrations + 2);
        $this->assertSame(
            ["sdkInit:{$own}", "beforeRequest:{$own}", "afterSuccess:{$own}"],
            array_slice(HookRegistration::$trace, $trace)
        );
    }

    public function testHandRegisteredHooksRunAfterProviderHooksInRegistrationOrder(): void
    {
        $config = new SDKConfiguration();
        foreach ([$this->traceHook('A'), $this->traceHook('B')] as $hook) {
            $config->hooks->registerSDKInitHook($hook);
            $config->hooks->registerBeforeRequestHook($hook);
            $config->hooks->registerAfterSuccessHook($hook);
            $config->hooks->registerAfterErrorHook($hook);
        }
        $mock = new MockHandler([
            new Response(200, ['Content-Type' => 'application/json'], '{"args":{"globalQueryParam":"value"}}'),
            new Response(500),
        ]);
        $trace = count(HookRegistration::$trace);
        $sdk = $this->configure(new SDKBuilder($config), $mock)->build();
        $own = 'P'.HookRegistration::$registrations;

        $sdk->globals->globalsQueryParameterGet();
        try {
            $sdk->globals->globalsQueryParameterGet();
            $this->fail('Expected an API error');
        } catch (APIException) {
        }

        $this->assertSame([
            "sdkInit:{$own}", 'sdkInit:A', 'sdkInit:B',
            "beforeRequest:{$own}", 'beforeRequest:A', 'beforeRequest:B',
            "afterSuccess:{$own}", 'afterSuccess:A', 'afterSuccess:B',
            "beforeRequest:{$own}", 'beforeRequest:A', 'beforeRequest:B',
            "afterError:{$own}", 'afterError:A', 'afterError:B',
        ], array_slice(HookRegistration::$trace, $trace));
    }

    public function testReferenceToConfigurationHooksIsNotWrittenThrough(): void
    {
        $config = new SDKConfiguration();
        $hook = $this->headerHook('x-registered-on-config');
        $config->hooks->registerBeforeRequestHook($hook);
        $registry = $config->hooks;
        $alias = &$config->hooks;
        $mock = $this->mockHandler(2);
        $builder = $this->configure(new SDKBuilder($config), $mock);

        $first = $builder->build();
        $second = $builder->build();

        $this->assertSame($registry, $config->hooks);
        $this->assertSame($registry, $alias);
        $this->assertNotSame($first->sdkConfiguration->hooks, $second->sdkConfiguration->hooks);
        $this->assertNotSame($registry, $first->sdkConfiguration->hooks);
        $this->assertNotSame($registry, $second->sdkConfiguration->hooks);
        $this->assertSame(['true'], $this->sendGlobalsQuery($first, $mock)->getHeader('x-registered-on-config'));
        $this->assertSame(['true'], $this->sendGlobalsQuery($second, $mock)->getHeader('x-registered-on-config'));
        $this->assertSame(2, $hook->calls);
    }

    private function assertHookRegisteredOnFirstSdkStaysOnIt(SDKBuilder $builder): void
    {
        $mock = $this->mockHandler(2);
        $this->configure($builder, $mock);

        $first = $builder->build();
        $first->sdkConfiguration->hooks->registerBeforeRequestHook($this->headerHook('x-registered-on-sdk'));
        $second = $builder->build();

        $this->assertSame(['true'], $this->sendGlobalsQuery($first, $mock)->getHeader('x-registered-on-sdk'));
        $this->assertFalse($this->sendGlobalsQuery($second, $mock)->hasHeader('x-registered-on-sdk'));
    }

    private function configure(SDKBuilder $builder, MockHandler $mock): SDKBuilder
    {
        return $builder
            ->setClient(new Client(['handler' => $mock]))
            ->setServerUrl('http://example.test')
            ->setGlobalQueryParam('value')
            ->setSecurity('key');
    }

    private function headerHook(string $header): BeforeRequestHook
    {
        return new class ($header) implements BeforeRequestHook {
            public int $calls = 0;

            public function __construct(private string $header)
            {
            }

            public function beforeRequest(BeforeRequestContext $context, RequestInterface $request): RequestInterface
            {
                $this->calls++;

                return $request->withAddedHeader($this->header, 'true');
            }
        };
    }

    private function traceHook(string $label): AfterErrorHook&AfterSuccessHook&BeforeRequestHook&SDKInitHook
    {
        return new class ($label) implements AfterErrorHook, AfterSuccessHook, BeforeRequestHook, SDKInitHook {
            public function __construct(private string $label)
            {
            }

            public function sdkInit(string $baseUrl, ClientInterface $client): SDKRequestContext
            {
                HookRegistration::$trace[] = "sdkInit:{$this->label}";

                return new SDKRequestContext($baseUrl, $client);
            }

            public function beforeRequest(BeforeRequestContext $context, RequestInterface $request): RequestInterface
            {
                HookRegistration::$trace[] = "beforeRequest:{$this->label}";

                return $request;
            }

            public function afterSuccess(AfterSuccessContext $context, ResponseInterface $response): ResponseInterface
            {
                HookRegistration::$trace[] = "afterSuccess:{$this->label}";

                return $response;
            }

            public function afterError(AfterErrorContext $context, ?ResponseInterface $response, ?\Throwable $exception): ErrorResponseContext
            {
                HookRegistration::$trace[] = "afterError:{$this->label}";

                return new ErrorResponseContext($response, $exception);
            }
        };
    }
}
