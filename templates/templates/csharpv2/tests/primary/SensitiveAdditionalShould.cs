using Openapi.Models.Shared;
using Xunit;

public class SensitiveAdditionalShould
{
    [Fact]
    public void KeepSensitiveValuesOutOfModelStrings()
    {
        var model = new SensitiveBodyPayload { Name = "sample", Token = "private-token", Password = "private-password" };

        Assert.DoesNotContain("private-token", model.ToString());
        Assert.DoesNotContain("private-password", model.ToString());
    }
}
