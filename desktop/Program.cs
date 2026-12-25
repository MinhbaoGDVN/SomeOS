namespace SomeOS;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);

        // The loopback server lives while the window is open; Dispose on exit to release the port.
        using var server = new LocalServer();
        server.Start();

        Application.Run(new MainForm(server.BaseUrl));
    }
}
