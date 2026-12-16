declare(strict_types=1);

namespace OpenAPI\OpenAPI\Tests;

use OpenAPI\OpenAPI\Hooks\TestClient;
use OpenAPI\OpenAPI\SDK;
use PHPUnit\Framework\TestCase;

final class BuilderAdditionalTest extends TestCase
{
    public function testSdkInitHookOfLaterBuildDoesNotChangeEarlierSdk(): void
    {
        $builder = SDK::builder()->setServerUrl('http://first.example.test');
        $first = $builder->build();
        $firstClient = $first->sdkConfiguration->client;

        $second = $builder->setServerUrl('http://second.example.test')->build();

        $this->assertNotSame($first->sdkConfiguration->hooks, $second->sdkConfiguration->hooks);
        $this->assertSame($firstClient, $first->sdkConfiguration->client);
        $this->assertSame('http://first.example.test', $first->sdkConfiguration->serverUrl);
        $this->assertSame('http://second.example.test', $second->sdkConfiguration->serverUrl);
        foreach ([$first, $second] as $sdk) {
            $client = $sdk->sdkConfiguration->client;
            $this->assertInstanceOf(TestClient::class, $client);
            $this->assertNotInstanceOf(TestClient::class, $client->client);
        }
    }
}
