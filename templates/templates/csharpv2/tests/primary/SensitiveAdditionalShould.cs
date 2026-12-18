using System.Collections.Generic;
using Openapi.Models.Errors;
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

    [Fact]
    public void KeepSensitiveUnionAndMapValuesOutOfModelStrings()
    {
        var model = new SensitiveModel
        {
            From = "private-source",
            PrivateChoice = PrivateChoice.CreateStr("private-choice"),
            PrivateNotes = new Dictionary<string, string> { ["note"] = "private-note" },
        };

        Assert.DoesNotContain("private-", model.ToString());
        Assert.DoesNotContain("private-", model.PrivateChoice.ToString());
    }

    [Fact]
    public void KeepSensitiveValuesOutOfErrorPayloadStrings()
    {
        var payload = new SensitiveDetailsErrorPayload
        {
            Message = "public-message",
            AdditionalProperties = new Dictionary<string, string> { ["code"] = "private-error" },
        };

        Assert.DoesNotContain("private-error", payload.ToString());
    }
}
