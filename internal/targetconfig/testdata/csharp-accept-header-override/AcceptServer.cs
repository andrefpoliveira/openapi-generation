using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading.Tasks;

internal sealed record ReceivedRequest(string Method, string PathAndQuery, string Accept);

internal sealed class AcceptServer : IDisposable
{
    private readonly HttpListener _listener = new();
    private readonly List<ReceivedRequest> _requests = new();

    public AcceptServer()
    {
        var probe = new TcpListener(IPAddress.Loopback, 0);
        probe.Start();
        var port = ((IPEndPoint)probe.LocalEndpoint).Port;
        probe.Stop();

        Url = $"http://127.0.0.1:{port}";
        _listener.Prefixes.Add(Url + "/");
        _listener.Start();
        _ = Task.Run(ServeAsync);
    }

    public string Url { get; }

    public int FailuresBeforeSuccess { get; set; }

    public List<ReceivedRequest> TakeRequests()
    {
        lock (_requests)
        {
            var taken = _requests.ToList();
            _requests.Clear();
            return taken;
        }
    }

    public void Dispose() => _listener.Close();

    private async Task ServeAsync()
    {
        while (_listener.IsListening)
        {
            HttpListenerContext context;
            try
            {
                context = await _listener.GetContextAsync();
            }
            catch (Exception e) when (e is HttpListenerException or ObjectDisposedException)
            {
                return;
            }

            var request = context.Request;
            var accept = request.Headers["Accept"] ?? "";
            lock (_requests)
            {
                _requests.Add(new ReceivedRequest(request.HttpMethod, request.Url!.PathAndQuery, accept));
            }

            if (FailuresBeforeSuccess > 0)
            {
                FailuresBeforeSuccess--;
                Respond(context, 503, "text/plain", "unavailable");
                continue;
            }

            var path = request.Url.AbsolutePath;
            switch (accept)
            {
                case "text/plain":
                    Respond(context, 200, "text/plain", "plain");
                    break;
                case "text/csv":
                    Respond(context, 200, "text/csv", "id\nw1");
                    break;
                case "application/xml":
                    Respond(context, 200, "application/xml", "<widget/>");
                    break;
                case "application/pdf":
                    Respond(context, 200, "application/pdf", "%PDF");
                    break;
                case "text/event-stream":
                    Respond(context, 200, "text/event-stream", "data: {\"id\":\"w1\"}\n\n");
                    break;
                default:
                    var body = path switch
                    {
                        "/widgets" when request.HttpMethod == "GET" && request.QueryString["cursor"] == null
                            => "{\"next\":\"page-two\",\"items\":[{\"id\":\"w1\"}]}",
                        "/widgets" when request.HttpMethod == "GET" => "{\"items\":[{\"id\":\"w2\"}]}",
                        "/widgets/report" => "{\"title\":\"report\"}",
                        _ => "{\"id\":\"w1\"}",
                    };
                    Respond(context, 200, path == "/widgets/names" ? "text/json" : "application/json", body);
                    break;
            }
        }
    }

    private static void Respond(HttpListenerContext context, int status, string contentType, string body)
    {
        var bytes = Encoding.UTF8.GetBytes(body);
        context.Response.StatusCode = status;
        context.Response.ContentType = contentType;
        context.Response.ContentLength64 = bytes.Length;
        context.Response.OutputStream.Write(bytes, 0, bytes.Length);
        context.Response.Close();
    }
}

internal static class Expect
{
    public static void Accepts(AcceptServer server, string expectation, params string[] accepts)
    {
        var received = server.TakeRequests().Select(r => r.Accept).ToArray();
        That(received.SequenceEqual(accepts), $"{expectation}: got [{string.Join("; ", received)}]");
    }

    public static void That(bool condition, string expectation)
    {
        if (!condition)
        {
            Console.Error.WriteLine($"FAIL: {expectation}");
            Environment.Exit(1);
        }
    }
}
