using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Widgets;
using Widgets.Models.Components;
using Widgets.Models.Requests;

using var server = new AcceptServer();
var sdk = new SDK(serverUrl: server.Url);

const string widgetDefault = "application/json; q=1, text/plain; q=0";
const string listDefault = "application/json; q=1, text/csv; q=0";

var widget = await sdk.GetWidgetAsync("w1");
Expect.Accepts(server, "omitted options send the default list", widgetDefault);
Expect.That(widget.Widget?.Id == "w1", "default list returns the JSON member");

await sdk.GetWidgetAsync("w1", null);
await sdk.GetWidgetAsync("w1", new());
await sdk.GetWidgetAsync("w1", new GetWidgetOptions { Verbose = true });
Expect.Accepts(server, "null and unset options send the default list", widgetDefault, widgetDefault, widgetDefault);

widget = await sdk.GetWidgetAsync("w1", new() { AcceptHeaderOverride = GetWidgetAcceptEnum.TextPlain });
Expect.Accepts(server, "selection is the only Accept value", "text/plain");
Expect.That(widget.Res == "plain" && widget.Widget == null, "selection returns the text member");

await sdk.GetWidgetAsync("w1");
Expect.Accepts(server, "a later call returns to the default list", widgetDefault);

server.FailuresBeforeSuccess = 1;
var page = await sdk.ListWidgetsAsync(new()
{
    AcceptHeaderOverride = "query",
    AcceptHeaderOverrideParam = ListWidgetsAcceptEnum.ApplicationJson,
});
Expect.That(page.WidgetPage?.Items?.Single().Id == "w1", "first page is read");
var pageTwo = await page.Next!();
Expect.That(pageTwo?.WidgetPage?.Items?.Single().Id == "w2", "second page is read");
var listed = server.TakeRequests();
Expect.That(
    listed.Select(r => r.Accept).SequenceEqual(new[] { "application/json", "application/json", "application/json" }),
    $"selection is kept by the retry and the next page: got [{string.Join("; ", listed.Select(r => r.Accept))}]");
Expect.That(
    listed.All(r => r.PathAndQuery.Contains("accept_header_override=query")),
    "the query parameter sharing the member name is still sent");
Expect.That(listed[2].PathAndQuery.Contains("cursor=page-two"), "the next page uses the cursor");

server.FailuresBeforeSuccess = 1;
page = await sdk.ListWidgetsAsync();
await page.Next!();
Expect.Accepts(server, "default list is kept by the retry and the next page", listDefault, listDefault, listDefault);

var csv = await sdk.ListWidgetsAsync(new() { AcceptHeaderOverrideParam = ListWidgetsAcceptEnum.TextCsv });
Expect.Accepts(server, "non-JSON selection on a paginated operation", "text/csv");
Expect.That(csv.Res == "id\nw1", "non-JSON selection returns the text member");

var xml = new CreateWidgetOptions { AcceptHeaderOverride = CreateWidgetAcceptEnum.ApplicationXml };
var created = await sdk.CreateWidgetAsync(new Widget { Id = "w1" }, xml);
Expect.That(created.Res == "<widget/>", "selection returns the XML member");
await sdk.CreateWidgetAsync(new Gadget { Name = "g1" }, xml);
await sdk.CreateWidgetAsync(CreateWidgetRequest.CreateGadget(new Gadget { Name = "g1" }), xml);
await sdk.CreateWidgetAsync(new Widget { Id = "w1" });
Expect.Accepts(
    server,
    "every body overload forwards the selection",
    "application/xml",
    "application/xml",
    "application/xml",
    "application/json; q=1, application/xml; q=0");

var stream = await sdk.StreamWidgetsAsync(new() { AcceptHeaderOverride = StreamWidgetsAcceptEnum.TextEventStream });
var events = 0;
await foreach (var widgetEvent in stream.WidgetEvent!)
{
    Expect.That(widgetEvent.Data?.Id == "w1", "event is read");
    events++;
}
Expect.That(events == 1, "selection returns the event stream");
var json = await sdk.StreamWidgetsAsync(new() { AcceptHeaderOverride = StreamWidgetsAcceptEnum.ApplicationJson });
Expect.That(json.Widget?.Id == "w1" && json.WidgetEvent == null, "selection returns the JSON member");
await sdk.StreamWidgetsAsync();
Expect.Accepts(
    server,
    "JSON and event stream operation",
    "text/event-stream",
    "application/json",
    "application/json; q=1, text/event-stream; q=0");

await sdk.GetSingleFormatAsync();
Expect.Accepts(server, "single content type operation", "application/json");
Expect.That(
    typeof(GetSingleFormatOptions).GetProperty("AcceptHeaderOverride") == null,
    "single content type operation has no selection member");

Expect.That(
    Enum.GetValues<GetNamesAcceptEnum>().Select(v => v.Value()).SequenceEqual(new[]
    {
        "text/json",
        "application/x-data",
        "application/x.data",
        "application/*",
        "*/*",
    }),
    "media type parameters are dropped and duplicates collapse");
Expect.That(
    Enum.GetNames<GetNamesAcceptEnum>().SequenceEqual(new[]
    {
        "TextJson",
        "ApplicationXData",
        "ApplicationXData2",
        "ApplicationAny",
        "Any",
    }),
    "member names are unique");
await sdk.GetNamesAsync(new() { AcceptHeaderOverride = GetNamesAcceptEnum.TextJson });
await sdk.GetNamesAsync(new() { AcceptHeaderOverride = GetNamesAcceptEnum.Any });
Expect.Accepts(server, "selection drops media type parameters", "text/json", "*/*");

var report = await sdk.GetReportAsync(new() { AcceptHeaderOverride = GetReportAcceptEnum2.ApplicationJson });
Expect.Accepts(server, "enum named after an existing model", "application/json");
Expect.That(report.GetReportAcceptEnum is GetReportAcceptEnum { Title: "report" }, "existing model keeps its name");

Console.WriteLine("OK");

internal sealed class HandwrittenSdk : ISDK
{
    public Task<GetWidgetResponse> GetWidgetAsync(string id, GetWidgetOptions? options = null, CancellationToken cancellationToken = default) => throw new NotImplementedException();

    public Task<ListWidgetsResponse> ListWidgetsAsync(ListWidgetsOptions? options = null, CancellationToken cancellationToken = default) => throw new NotImplementedException();

    public Task<CreateWidgetResponse> CreateWidgetAsync(CreateWidgetRequest body, CreateWidgetOptions? options = null, CancellationToken cancellationToken = default) => throw new NotImplementedException();

    public Task<CreateWidgetResponse> CreateWidgetAsync(Widget widget, CreateWidgetOptions? options = null, CancellationToken cancellationToken = default) => throw new NotImplementedException();

    public Task<CreateWidgetResponse> CreateWidgetAsync(Gadget gadget, CreateWidgetOptions? options = null, CancellationToken cancellationToken = default) => throw new NotImplementedException();

    public Task<StreamWidgetsResponse> StreamWidgetsAsync(StreamWidgetsOptions? options = null, CancellationToken cancellationToken = default) => throw new NotImplementedException();

    public Task<GetSingleFormatResponse> GetSingleFormatAsync(GetSingleFormatOptions? options = null, CancellationToken cancellationToken = default) => throw new NotImplementedException();

    public Task<GetNamesResponse> GetNamesAsync(GetNamesOptions? options = null, CancellationToken cancellationToken = default) => throw new NotImplementedException();

    public Task<GetReportResponse> GetReportAsync(GetReportOptions? options = null, CancellationToken cancellationToken = default) => throw new NotImplementedException();
}
