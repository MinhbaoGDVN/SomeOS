namespace SomeOS;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        Application.SetHighDpiMode(HighDpiMode.PerMonitorV2);
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);

        // Máy chủ loopback sống suốt thời gian cửa sổ mở; Dispose khi thoát để giải phóng cổng.
        using var server = new LocalServer();
        server.Start();

        Application.Run(new MainForm(server.BaseUrl));
    }
}
