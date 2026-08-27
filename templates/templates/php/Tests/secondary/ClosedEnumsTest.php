declare(strict_types=1);

namespace alphabetically\early\Tests;

use alphabetically\early\Models\Shared\Theme;
use alphabetically\early\Models\Shared\ThemeColor;
use alphabetically\early\Models\Shared\ThemeHeroWidth;
use alphabetically\early\Models\Shared\ThemeIcon;
use alphabetically\early\Utils\JSON;
use PHPUnit\Framework\TestCase;
use Speakeasy\Serializer\Exception\NotAcceptableException;

final class ClosedEnumsTest extends TestCase
{
    public function testAnnotatedResponseEnumsKeepTheirNativeTypes(): void
    {
        self::assertSame('?'.ThemeColor::class, (string) (new \ReflectionProperty(Theme::class, 'color'))->getType());
        self::assertSame('?'.ThemeHeroWidth::class, (string) (new \ReflectionProperty(Theme::class, 'heroWidth'))->getType());
        self::assertSame('?'.ThemeIcon::class, (string) (new \ReflectionProperty(Theme::class, 'icon'))->getType());
        $this->expectException(NotAcceptableException::class);
        JSON::createSerializer()->deserialize('"future"', ThemeColor::class, 'json');
    }

    public function testRootEnumKeepsItsPreviousJsonRepresentation(): void
    {
        self::assertSame('{"name":"Red","value":"red"}', JSON::createSerializer()->serialize(ThemeColor::Red, 'json'));
    }
}
