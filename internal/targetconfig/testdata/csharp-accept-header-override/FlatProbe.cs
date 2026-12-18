using System;
using System.Linq;
using System.Text;
using Widgets;
using Widgets.Models.Requests;

using var server = new AcceptServer();
ISDK sdk = new SDK(serverUrl: server.Url);

var widget = await sdk.GetWidgetAsync("w1");
Expect.That(widget.Widget?.Id == "w1" && widget.Str == null, "default list returns the JSON member");
widget = await sdk.GetWidgetAsync("w1", GetWidgetAcceptEnum.TextPlain);
Expect.That(widget.Str == "plain" && widget.Widget == null, "text selection returns the string member");
var report = await sdk.GetReportAsync(GetReportAcceptEnum.ApplicationPdf);
Expect.That(
    report.Bytes != null && Encoding.UTF8.GetString(report.Bytes) == "%PDF" && report.Report == null,
    "binary selection returns the bytes member");
Expect.Accepts(
    server,
    "flat responses",
    "application/json; q=1, text/plain; q=0",
    "text/plain",
    "application/pdf");

Console.WriteLine("OK");
