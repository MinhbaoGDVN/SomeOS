using System.Diagnostics;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace SomeOS;

/// <summary>Cửa sổ SomeOS: một WebView2 trỏ tới máy chủ loopback nội bộ.</summary>
public sealed class MainForm : Form
{
    private readonly string _url;
    private readonly WebView2 _web = new() { Dock = DockStyle.Fill };

    public MainForm(string url)
    {
        _url = url;
        Text = "SomeOS";
        Width = 1280;
        Height = 720;
        StartPosition = FormStartPosition.CenterScreen;
        WindowState = FormWindowState.Maximized;
        BackColor = Color.FromArgb(11, 18, 32);
        Controls.Add(_web);

        Load += async (_, _) => await InitWebAsync();
        FormClosed += (_, _) => _web.Dispose();
    }

    private async Task InitWebAsync()
    {
        try
        {
            // Dữ liệu WebView2 (cache, localStorage) nằm trong thư mục người dùng, không cạnh exe.
            string dataDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SomeOS", "WebView2");
            var env = await CoreWebView2Environment.CreateAsync(null, dataDir);
            await _web.EnsureCoreWebView2Async(env);

            CoreWebView2 core = _web.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false; // SomeOS tự có menu chuột phải
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
#if DEBUG
            core.Settings.AreDevToolsEnabled = true;
#else
            core.Settings.AreDevToolsEnabled = false;
#endif

            // window.open / target=_blank: mở bằng trình duyệt thật của máy (chỉ http/https).
            core.NewWindowRequested += (_, e) =>
            {
                e.Handled = true;
                OpenExternal(e.Uri);
            };

            // Khung chính không rời khỏi SomeOS (không tự điều hướng sang trang ngoài).
            core.NavigationStarting += (_, e) =>
            {
                bool inside = e.Uri.StartsWith(_url, StringComparison.OrdinalIgnoreCase)
                              || e.Uri.StartsWith("about:", StringComparison.OrdinalIgnoreCase)
                              || e.Uri.StartsWith("blob:", StringComparison.OrdinalIgnoreCase)
                              || e.Uri.StartsWith("data:", StringComparison.OrdinalIgnoreCase);
                if (!inside)
                {
                    e.Cancel = true;
                    OpenExternal(e.Uri);
                }
            };

            core.Navigate(_url);
        }
        catch (WebView2RuntimeNotFoundException)
        {
            MessageBox.Show(
                this,
                "SomeOS cần Microsoft Edge WebView2 Runtime.\nTải tại: https://developer.microsoft.com/microsoft-edge/webview2/",
                "SomeOS",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
            Close();
        }
    }

    private static void OpenExternal(string uri)
    {
        if (!Uri.TryCreate(uri, UriKind.Absolute, out Uri? parsed)) return;
        if (parsed.Scheme != Uri.UriSchemeHttp && parsed.Scheme != Uri.UriSchemeHttps) return;
        Process.Start(new ProcessStartInfo(parsed.AbsoluteUri) { UseShellExecute = true });
    }
}
