using System.Diagnostics;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace SomeOS;

/// <summary>SomeOS window: one WebView2 pointing at the internal loopback server.</summary>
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
            // WebView2 data (cache, localStorage) lives in the user folder, not next to the exe.
            string dataDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SomeOS", "WebView2");
            var env = await CoreWebView2Environment.CreateAsync(null, dataDir);
            await _web.EnsureCoreWebView2Async(env);

            CoreWebView2 core = _web.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled = false; // SomeOS has its own right-click menu
            core.Settings.AreBrowserAcceleratorKeysEnabled = false;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsZoomControlEnabled = false;
#if DEBUG
            core.Settings.AreDevToolsEnabled = true;
#else
            core.Settings.AreDevToolsEnabled = false;
#endif

            // window.open / target=_blank: opens in the machine's real browser (http/https only).
            core.NewWindowRequested += (_, e) =>
            {
                e.Handled = true;
                OpenExternal(e.Uri);
            };

            // The main frame does not leave SomeOS (no self-navigation to external pages).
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
                "SomeOS requires the Microsoft Edge WebView2 Runtime.\nDownload at: https://developer.microsoft.com/microsoft-edge/webview2/",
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
