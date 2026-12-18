using System.Collections.Generic;
using System.Threading.Tasks;
using Xunit;
using HoistedSecurity;

public class ErrorsAdditionalShould
{
    [Fact]
    public async Task DecodeComponentNamedAfterPayloadType()
    {
        var sdk = new SDK();

        var ex = await Assert.ThrowsAsync<HoistedSecurity.Models.Errors.PayloadRefError>(() =>
            sdk.Errors.ErrorPayloadComponentNamePostAsync(new Dictionary<string, object>
            {
                ["message"] = "failed",
                ["detail"] = new Dictionary<string, object> { ["code"] = 42 },
            }));

        var detail = ex.Payload.Detail!;
        Assert.Equal(42L, detail.Code);
        Assert.NotEqual(typeof(HoistedSecurity.Models.Errors.PayloadRefError).Namespace, detail.GetType().Namespace);
        Assert.Equal("failed", ex.Payload.Message);
    }
}
