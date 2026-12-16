<?php

declare(strict_types=1);

namespace OpenAPI\OpenAPI\Hooks;

use GuzzleHttp\ClientInterface;
use Psr\Http\Message\RequestInterface;
use Psr\Http\Message\ResponseInterface;

class HookRegistration
{
    public static int $registrations = 0;

    /** @var array<string> */
    public static array $trace = [];

    /** @var ?\WeakMap<object, int> */
    private static ?\WeakMap $registrationOf = null;

    public static function initHooks(Hooks $hooks): void
    {
        self::$registrations++;
        $hook = new class implements AfterErrorHook, AfterSuccessHook, BeforeRequestHook, SDKInitHook
        {
            public function sdkInit(string $baseUrl, ClientInterface $client): SDKRequestContext
            {
                HookRegistration::record('sdkInit', $this);

                return new SDKRequestContext($baseUrl, $client);
            }

            public function beforeRequest(BeforeRequestContext $context, RequestInterface $request): RequestInterface
            {
                HookRegistration::record('beforeRequest', $this);

                return $request;
            }

            public function afterSuccess(AfterSuccessContext $context, ResponseInterface $response): ResponseInterface
            {
                HookRegistration::record('afterSuccess', $this);

                return $response;
            }

            public function afterError(AfterErrorContext $context, ?ResponseInterface $response, ?\Throwable $exception): ErrorResponseContext
            {
                HookRegistration::record('afterError', $this);

                return new ErrorResponseContext($response, $exception);
            }
        };
        self::$registrationOf ??= new \WeakMap;
        self::$registrationOf[$hook] = self::$registrations;
        $hooks->registerSDKInitHook($hook);
        $hooks->registerBeforeRequestHook($hook);
        $hooks->registerAfterSuccessHook($hook);
        $hooks->registerAfterErrorHook($hook);
    }

    public static function record(string $kind, object $hook): void
    {
        self::$trace[] = $kind.':P'.(self::$registrationOf[$hook] ?? 0);
    }
}
