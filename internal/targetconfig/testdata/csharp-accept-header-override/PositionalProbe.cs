using System;
using System.Linq;
using System.Threading;
using Widgets;
using Widgets.Models.Components;
using Widgets.Models.Requests;

using var server = new AcceptServer();
ISDK sdk = new SDK(serverUrl: server.Url);
using var cancellation = new CancellationTokenSource();

const string widgetDefault = "application/json; q=1, text/plain; q=0";
const string listDefault = "application/json; q=1, text/csv; q=0";
const string createDefault = "application/json; q=1, application/xml; q=0";
const string reportDefault = "application/json; q=1, application/pdf; q=0";

var widget = await sdk.GetWidgetAsync("w1");
Expect.That(widget.Widget?.Id == "w1", "default list returns the JSON member");
await sdk.GetWidgetAsync("w1", null);
await sdk.GetWidgetAsync("w1", true);
await sdk.GetWidgetAsync(id: "w1", verbose: null);
await sdk.GetWidgetAsync("w1", cancellationToken: cancellation.Token);
Expect.Accepts(
    server,
    "calls without a selection send the default list",
    widgetDefault,
    widgetDefault,
    widgetDefault,
    widgetDefault,
    widgetDefault);

widget = await sdk.GetWidgetAsync("w1", GetWidgetAcceptEnum.TextPlain);
Expect.That(widget.Res == "plain" && widget.Widget == null, "selection returns the text member");
await sdk.GetWidgetAsync("w1", GetWidgetAcceptEnum.TextPlain, true);
await sdk.GetWidgetAsync(id: "w1", acceptHeaderOverride: GetWidgetAcceptEnum.TextPlain, verbose: null);
await sdk.GetWidgetAsync("w1", GetWidgetAcceptEnum.ApplicationJson, cancellationToken: cancellation.Token);
Expect.That(
    typeof(ISDK).GetMethods().Count(m => m.Name == nameof(ISDK.GetWidgetAsync)) == 2,
    "the selection overload is declared by the interface");
Expect.Accepts(
    server,
    "selection is the only Accept value",
    "text/plain",
    "text/plain",
    "text/plain",
    "application/json");

await sdk.GetWidgetAsync("w1");
Expect.Accepts(server, "a later call returns to the default list", widgetDefault);

server.FailuresBeforeSuccess = 1;
var page = await sdk.ListWidgetsAsync(ListWidgetsAcceptEnum.ApplicationJson, acceptHeaderOverride: "query");
Expect.That(page.WidgetPage?.Items?.Single().Id == "w1", "first page is read");
var pageTwo = await page.Next!();
Expect.That(pageTwo?.WidgetPage?.Items?.Single().Id == "w2", "second page is read");
var listed = server.TakeRequests();
Expect.That(
    listed.Select(r => r.Accept).SequenceEqual(new[] { "application/json", "application/json", "application/json" }),
    $"selection is kept by the retry and the next page: got [{string.Join("; ", listed.Select(r => r.Accept))}]");
Expect.That(
    listed.All(r => r.PathAndQuery.Contains("accept_header_override=query")),
    "the query parameter sharing the argument name is still sent");
Expect.That(listed[2].PathAndQuery.Contains("cursor=page-two"), "the next page uses the cursor");

server.FailuresBeforeSuccess = 1;
page = await sdk.ListWidgetsAsync();
await page.Next!();
await sdk.ListWidgetsAsync(null);
await sdk.ListWidgetsAsync(cursor: null, acceptHeaderOverride: null);
Expect.Accepts(
    server,
    "default list is kept by the retry and the next page",
    listDefault,
    listDefault,
    listDefault,
    listDefault,
    listDefault);

var csv = await sdk.ListWidgetsAsync(acceptHeaderOverride2: ListWidgetsAcceptEnum.TextCsv);
Expect.Accepts(server, "non-JSON selection on a paginated operation", "text/csv");
Expect.That(csv.Res == "id\nw1", "non-JSON selection returns the text member");

var body = CreateWidgetRequest.CreateWidget(new Widget { Id = "w1" });
var created = await sdk.CreateWidgetAsync(body, CreateWidgetAcceptEnum.ApplicationXml);
Expect.That(created.Res == "<widget/>", "selection returns the XML member");
await sdk.CreateWidgetAsync(body);
await sdk.CreateWidgetAsync(new Widget { Id = "w1" });
await sdk.CreateWidgetAsync(new Gadget { Name = "g1" });
Expect.Accepts(
    server,
    "body overloads keep the default list",
    "application/xml",
    createDefault,
    createDefault,
    createDefault);

var stream = await sdk.StreamWidgetsAsync(StreamWidgetsAcceptEnum.TextEventStream);
var events = 0;
await foreach (var widgetEvent in stream.WidgetEvent!)
{
    Expect.That(widgetEvent.Data?.Id == "w1", "event is read");
    events++;
}
Expect.That(events == 1, "selection returns the event stream");
var json = await sdk.StreamWidgetsAsync(StreamWidgetsAcceptEnum.ApplicationJson);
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
    typeof(ISDK).GetMethods().Count(m => m.Name == nameof(ISDK.GetSingleFormatAsync)) == 1,
    "single content type operation has no selection overload");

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
await sdk.GetNamesAsync(GetNamesAcceptEnum.TextJson);
await sdk.GetNamesAsync(GetNamesAcceptEnum.Any);
Expect.Accepts(server, "selection drops media type parameters", "text/json", "*/*");

var report = await sdk.GetReportAsync(GetReportAcceptEnum2.ApplicationJson);
Expect.Accepts(server, "enum named after an existing model", "application/json");
Expect.That(report.GetReportAcceptEnum is GetReportAcceptEnum { Title: "report" }, "existing model keeps its name");

await sdk.GetReportAsync(filter: 0);
await sdk.GetReportAsync(filter: default);
var named = server.TakeRequests();
Expect.That(
    named.Select(r => r.Accept).SequenceEqual(new[] { reportDefault, reportDefault })
        && named[0].PathAndQuery.EndsWith("?filter=0")
        && !named[1].PathAndQuery.Contains("filter"),
    $"a named first optional argument calls the original method: got [{string.Join("; ", named.Select(r => $"{r.PathAndQuery} {r.Accept}"))}]");

Console.WriteLine("OK");
