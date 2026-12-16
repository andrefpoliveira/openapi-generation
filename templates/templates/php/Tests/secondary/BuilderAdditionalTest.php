declare(strict_types=1);

namespace alphabetically\early\Tests;

use alphabetically\early\Hooks\CustomTestClient;
use alphabetically\early\SDK;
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
            $this->assertInstanceOf(CustomTestClient::class, $client);
            $this->assertNotInstanceOf(CustomTestClient::class, $client->client);
        }
    }
}
