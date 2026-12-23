using System.Net;
using System.Net.Sockets;
using System.Reflection;

namespace SomeOS;

/// <summary>
/// HTTP loopback nhẹ (chỉ 127.0.0.1) phục vụ tài nguyên nhúng trong dist/,
/// có fallback SPA về index.html.
/// </summary>
internal sealed class LocalServer : IDisposable
{
    /// <summary>
    /// Cổng ưu tiên cố định: localStorage gắn với origin (gồm cả cổng), nên đổi cổng mỗi lần
    /// mở sẽ làm mất dữ liệu VFS và cài đặt. Chỉ dùng cổng ngẫu nhiên khi cổng này đang bận.
    /// </summary>
    private const int PreferredPort = 47651;

    private static readonly Assembly Asm = Assembly.GetExecutingAssembly();
    private static readonly Dictionary<string, string> Resources = BuildIndex();

    private readonly HttpListener _listener = new();
    private CancellationTokenSource? _cts;
    private Task? _loop;

    public string BaseUrl { get; private set; } = string.Empty;

    public void Start()
    {
        int port = IsPortFree(PreferredPort) ? PreferredPort : GetFreePort();
        BaseUrl = $"http://127.0.0.1:{port}/";
        _listener.Prefixes.Add(BaseUrl);
        _listener.Start();
        _cts = new CancellationTokenSource();
        _loop = Task.Run(() => AcceptLoop(_cts.Token));
    }

    private async Task AcceptLoop(CancellationToken ct)
    {
        while (!ct.IsCancellationRequested && _listener.IsListening)
        {
            HttpListenerContext ctx;
            try
            {
                ctx = await _listener.GetContextAsync();
            }
            catch
            {
                break; // listener đã dừng
            }
            _ = Task.Run(() => Handle(ctx));
        }
    }

    private static void Handle(HttpListenerContext ctx)
    {
        try
        {
            string path = Uri.UnescapeDataString(ctx.Request.Url?.AbsolutePath ?? "/");
            if (path == "/") path = "/index.html";
            string rel = path.TrimStart('/').Replace('\\', '/');

            // Không tìm thấy: tệp có đuôi thì 404; đường dẫn SPA thì trả về index.html.
            string? name = Find(rel) ?? (Path.HasExtension(rel) ? null : Find("index.html"));
            if (name is null)
            {
                Write(ctx, 404, "text/plain; charset=utf-8", "Not Found"u8.ToArray());
                return;
            }

            using var s = Asm.GetManifestResourceStream(name);
            if (s is null)
            {
                Write(ctx, 404, "text/plain; charset=utf-8", "Not Found"u8.ToArray());
                return;
            }
            using var ms = new MemoryStream();
            s.CopyTo(ms);
            Write(ctx, 200, MimeOf(name), ms.ToArray());
        }
        catch
        {
            try { Write(ctx, 500, "text/plain; charset=utf-8", "Internal Error"u8.ToArray()); } catch { /* bỏ qua */ }
        }
    }

    private static void Write(HttpListenerContext ctx, int status, string contentType, byte[] body)
    {
        ctx.Response.StatusCode = status;
        ctx.Response.ContentType = contentType;
        ctx.Response.Headers["Cache-Control"] = "no-cache";
        ctx.Response.ContentLength64 = body.Length;
        ctx.Response.OutputStream.Write(body, 0, body.Length);
        ctx.Response.OutputStream.Close();
    }

    private static string? Find(string rel) =>
        Resources.TryGetValue("dist/" + rel, out var name) ? name : null;

    /// <summary>Tên tài nguyên có thể chứa '\' trên Windows; chuẩn hóa về '/' để tra cứu.</summary>
    private static Dictionary<string, string> BuildIndex()
    {
        var map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        foreach (string n in Asm.GetManifestResourceNames())
        {
            if (!n.StartsWith("dist", StringComparison.OrdinalIgnoreCase)) continue;
            map[n.Replace('\\', '/')] = n;
        }
        return map;
    }

    private static string MimeOf(string name)
    {
        string ext = Path.GetExtension(name).ToLowerInvariant();
        return ext switch
        {
            ".html" or ".htm" => "text/html; charset=utf-8",
            ".js" or ".mjs" => "application/javascript; charset=utf-8",
            ".css" => "text/css; charset=utf-8",
            ".json" => "application/json; charset=utf-8",
            ".svg" => "image/svg+xml",
            ".png" => "image/png",
            ".jpg" or ".jpeg" => "image/jpeg",
            ".gif" => "image/gif",
            ".webp" => "image/webp",
            ".ico" => "image/x-icon",
            ".woff2" => "font/woff2",
            ".woff" => "font/woff",
            ".ttf" => "font/ttf",
            ".txt" => "text/plain; charset=utf-8",
            _ => "application/octet-stream",
        };
    }

    private static bool IsPortFree(int port)
    {
        try
        {
            var l = new TcpListener(IPAddress.Loopback, port);
            l.Start();
            l.Stop();
            return true;
        }
        catch
        {
            return false;
        }
    }

    private static int GetFreePort()
    {
        var l = new TcpListener(IPAddress.Loopback, 0);
        l.Start();
        int port = ((IPEndPoint)l.LocalEndpoint).Port;
        l.Stop();
        return port;
    }

    public void Dispose()
    {
        _cts?.Cancel();
        try { _listener.Stop(); } catch { /* đã dừng */ }
        _listener.Close();
        try { _loop?.Wait(1000); } catch { /* bỏ qua */ }
        _cts?.Dispose();
    }
}
