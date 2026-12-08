using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace DinoScope;

internal static class Program
{
    [STAThread]
    private static int Main(string[] args)
    {
        if (args.Contains("--self-test", StringComparer.Ordinal)) return DesktopPolicy.SelfTest();
        using var mutex = new Mutex(true, @"Local\DinoScopeIsland", out var first);
        if (!first) { MessageBox.Show("DinoScope sudah berjalan. Buka melalui ikon pada area tray Windows.", "DinoScope"); return 0; }
        ApplicationConfiguration.Initialize();
        Application.Run(new DinoContext());
        return 0;
    }
}

internal sealed class DinoContext : ApplicationContext
{
    private readonly NotifyIcon tray;
    private readonly Icon appIcon;
    private CoreWebView2Environment? environment;
    private DesktopWindow? island;
    private DesktopWindow? workspace;
    internal bool Closing { get; private set; }

    internal DinoContext()
    {
        appIcon = Icon.ExtractAssociatedIcon(Environment.ProcessPath!) ?? SystemIcons.Application;
        var menu = new ContextMenuStrip();
        menu.Items.Add("Tampilkan Dynamic Island", null, (_, _) => ShowIsland());
        menu.Items.Add("Buka ruang kerja", null, (_, _) => ShowWorkspace("home"));
        var top = new ToolStripMenuItem("Selalu di atas", null, (_, _) => { if (island is not null) island.TopMost = !island.TopMost; }) { Checked = true };
        top.CheckOnClick = true; menu.Items.Add(top);
        menu.Items.Add("Kembalikan posisi ke atas layar", null, (_, _) => island?.ResetPosition());
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Keluar", null, (_, _) => ExitThread());
        tray = new NotifyIcon { Icon = appIcon, Text = "DinoScope Island", ContextMenuStrip = menu, Visible = true };
        tray.DoubleClick += (_, _) => ShowIsland();
        Initialize();
    }
    private async void Initialize()
    {
        try
        {
            var assets = Path.Combine(AppContext.BaseDirectory, "assets");
            if (!File.Exists(Path.Combine(assets, "island.html"))) throw new FileNotFoundException("Folder assets belum lengkap. Ekstrak seluruh isi paket sebelum membuka aplikasi.");
            var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "DinoScope", "WebViewProfile");
            environment = await CoreWebView2Environment.CreateAsync(null, profile);
            if (Closing) return;
            island = new DesktopWindow(this, environment, true, appIcon, "home");
            island.Show();
        }
        catch (Exception error)
        {
            var text = "DinoScope belum dapat dibuka. " + error.Message;
            if (error is WebView2RuntimeNotFoundException)
            {
                if (MessageBox.Show(text + "\n\nBuka halaman Microsoft untuk WebView2 Runtime?", "DinoScope", MessageBoxButtons.YesNo, MessageBoxIcon.Information) == DialogResult.Yes)
                    Process.Start(new ProcessStartInfo("https://developer.microsoft.com/microsoft-edge/webview2/") { UseShellExecute = true });
            }
            else MessageBox.Show(text, "DinoScope", MessageBoxButtons.OK, MessageBoxIcon.Information);
            ExitThread();
        }
    }
    internal void ShowIsland()
    {
        if (island is null || island.IsDisposed) return;
        island.Show(); island.Activate(); island.Send(new { type = "toggle" });
    }
    internal void ShowWorkspace(string scope)
    {
        if (environment is null || !DesktopPolicy.Sections.Contains(scope)) return;
        if (workspace is null || workspace.IsDisposed)
        {
            workspace = new DesktopWindow(this, environment, false, appIcon, scope);
            workspace.Show();
        }
        else
        {
            workspace.Show();
            if (workspace.WindowState == FormWindowState.Minimized) workspace.WindowState = FormWindowState.Normal;
            workspace.Send(new { type = "navigate", scope });
            workspace.Activate();
        }
    }
    protected override void ExitThreadCore()
    {
        if (Closing) return;
        Closing = true; tray.Visible = false;
        workspace?.Close(); island?.Close(); tray.Dispose(); appIcon.Dispose();
        base.ExitThreadCore();
    }
}

internal sealed class DesktopWindow : Form
{
    private readonly DinoContext context;
    private readonly CoreWebView2Environment environment;
    private readonly WebView2 browser;
    private readonly bool isIsland;
    private readonly string initialScope;
    private readonly System.Windows.Forms.Timer animation = new() { Interval = 15 };
    private readonly Stopwatch clock = new();
    private Rectangle from, target;
    private int anchorX, anchorTop;
    private bool expanded;
    private const int Hotkey = 7021;

    internal DesktopWindow(DinoContext context, CoreWebView2Environment environment, bool isIsland, Icon icon, string scope)
    {
        this.context = context; this.environment = environment; this.isIsland = isIsland; initialScope = scope;
        Text = isIsland ? "DinoScope Island" : "DinoScope"; Icon = icon;
        AutoScaleMode = AutoScaleMode.Dpi;
        if (isIsland)
        {
            FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; TopMost = true;
            StartPosition = FormStartPosition.Manual; BackColor = Color.FromArgb(16, 17, 18);
            ResetPosition();
            animation.Tick += Animate;
            FormClosing += (_, e) => { if (!context.Closing) { e.Cancel = true; Hide(); } };
            DpiChanged += (_, _) => ResizeIsland(expanded);
        }
        else { Size = new Size(1260, 850); MinimumSize = new Size(760, 560); StartPosition = FormStartPosition.CenterScreen; }
        browser = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = isIsland ? Color.Transparent : Color.White };
        Controls.Add(browser);
        Shown += InitializeBrowser;
    }
    protected override bool ShowWithoutActivation => isIsland;
    protected override CreateParams CreateParams
    {
        get { var parameters = base.CreateParams; if (isIsland) parameters.ExStyle |= 0x80; return parameters; }
    }
    private async void InitializeBrowser(object? sender, EventArgs e)
    {
        if (browser.CoreWebView2 is not null) return;
        try
        {
            await browser.EnsureCoreWebView2Async(environment);
            if (IsDisposed) return;
            var core = browser.CoreWebView2;
            var settings = core.Settings;
            settings.AreHostObjectsAllowed = false; settings.AreDevToolsEnabled = false;
            settings.AreDefaultContextMenusEnabled = false; settings.AreDefaultScriptDialogsEnabled = false;
            settings.IsStatusBarEnabled = false; settings.IsWebMessageEnabled = true;
            settings.IsPasswordAutosaveEnabled = false; settings.IsGeneralAutofillEnabled = false;
            core.SetVirtualHostNameToFolderMapping("dinoscope.example", Path.Combine(AppContext.BaseDirectory, "assets"), CoreWebView2HostResourceAccessKind.Deny);
            core.NavigationStarting += (_, args) => { if (!DesktopPolicy.TrustedDocument(args.Uri)) args.Cancel = true; };
            core.FrameNavigationStarting += (_, args) => args.Cancel = true;
            core.NewWindowRequested += (_, args) => args.Handled = true;
            core.PermissionRequested += (_, args) => args.State = CoreWebView2PermissionState.Deny;
            core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += (_, args) =>
            {
                if (!DesktopPolicy.AllowedResource(args.Request.Uri))
                    args.Response = environment.CreateWebResourceResponse(new MemoryStream(), 403, "Forbidden", "Content-Type: text/plain");
            };
            core.DownloadStarting += (_, args) =>
            {
                if (!DesktopPolicy.TrustedDocument(core.Source)) { args.Cancel = true; return; }
                var name = Path.GetFileName(args.ResultFilePath);
                if (!name.EndsWith(".json", StringComparison.OrdinalIgnoreCase) && !name.EndsWith(".txt", StringComparison.OrdinalIgnoreCase)) { args.Cancel = true; return; }
                using var picker = new SaveFileDialog { FileName = name, Filter = "Cadangan JSON (*.json)|*.json|Berkas teks (*.txt)|*.txt", OverwritePrompt = true };
                if (picker.ShowDialog(this) != DialogResult.OK) { args.Cancel = true; return; }
                args.ResultFilePath = picker.FileName; args.Handled = true;
            };
            core.WebMessageReceived += (_, args) =>
            {
                if (!DesktopPolicy.TryMessage(args.Source, args.WebMessageAsJson, out var command) || command is null) return;
                switch (command.Type)
                {
                    case "resize": if (isIsland) ResizeIsland(command.Expanded); break;
                    case "workspace": context.ShowWorkspace(command.Scope!); break;
                    case "show-island": context.ShowIsland(); break;
                    case "hide": if (isIsland) Hide(); break;
                    case "drag": if (isIsland) DragIsland(); break;
                }
            };
            browser.Source = new Uri(DesktopPolicy.Origin + (isIsland ? "/island.html?native=1" : "/index.html?native=1&dashboard=1#" + initialScope));
        }
        catch (Exception error) { MessageBox.Show("Tampilan DinoScope belum dapat dimuat. " + error.Message, "DinoScope"); Close(); }
    }
    internal void Send(object value)
    {
        if (browser.CoreWebView2 is not null && DesktopPolicy.TrustedDocument(browser.CoreWebView2.Source)) browser.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(value));
    }
    internal void ResetPosition()
    {
        var area = Screen.FromPoint(Cursor.Position).WorkingArea;
        anchorX = area.Left + area.Width / 2; anchorTop = area.Top + 12;
        var width = (int)(360 * DeviceDpi / 96.0); var height = (int)(58 * DeviceDpi / 96.0);
        Bounds = new Rectangle(anchorX - width / 2, anchorTop, width, height);
        if (IsHandleCreated) ResizeIsland(expanded);
    }
    internal void ResizeIsland(bool value)
    {
        if (!isIsland) return; expanded = value;
        var area = Screen.FromControl(this).WorkingArea; var scale = DeviceDpi / 96.0;
        var width = Math.Min((int)((value ? 620 : 360) * scale), area.Width - 20);
        var height = Math.Min((int)((value ? 570 : 58) * scale), area.Height - 24);
        var left = Math.Clamp(anchorX - width / 2, area.Left + 6, area.Right - width - 6);
        var top = Math.Clamp(anchorTop, area.Top + 6, area.Bottom - height - 6);
        from = Bounds; target = new Rectangle(left, top, width, height); clock.Restart(); animation.Start();
    }
    private void Animate(object? sender, EventArgs e)
    {
        var progress = Math.Min(1, clock.Elapsed.TotalMilliseconds / 230.0); var eased = 1 - Math.Pow(1 - progress, 3);
        static int Mix(int a, int b, double t) => (int)Math.Round(a + (b - a) * t);
        Bounds = new Rectangle(Mix(from.X, target.X, eased), Mix(from.Y, target.Y, eased), Mix(from.Width, target.Width, eased), Mix(from.Height, target.Height, eased));
        ApplyRoundRegion(); if (progress >= 1) animation.Stop();
    }
    private void ApplyRoundRegion()
    {
        if (!isIsland || Width <= 0 || Height <= 0) return;
        var radius = (int)(58 * DeviceDpi / 96.0);
        var handle = CreateRoundRectRgn(0, 0, Width + 1, Height + 1, radius, radius);
        if (handle == IntPtr.Zero) return;
        var previous = Region; Region = System.Drawing.Region.FromHrgn(handle); DeleteObject(handle); previous?.Dispose();
    }
    private void DragIsland()
    {
        animation.Stop(); ReleaseCapture(); SendMessage(Handle, 0xA1, (IntPtr)2, IntPtr.Zero);
        anchorX = Left + Width / 2; anchorTop = Top;
    }
    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        if (isIsland) { RegisterHotKey(Handle, Hotkey, 0x4003, 0x20); ApplyRoundRegion(); }
    }
    protected override void OnHandleDestroyed(EventArgs e)
    {
        if (isIsland) UnregisterHotKey(Handle, Hotkey);
        animation.Stop(); base.OnHandleDestroyed(e);
    }
    protected override void WndProc(ref Message message)
    {
        if (message.Msg == 0x312 && message.WParam.ToInt32() == Hotkey) context.ShowIsland();
        base.WndProc(ref message);
    }
    protected override void Dispose(bool disposing) { if (disposing) animation.Dispose(); base.Dispose(disposing); }
    [DllImport("user32.dll")] private static extern bool RegisterHotKey(IntPtr window, int id, uint modifiers, uint key);
    [DllImport("user32.dll")] private static extern bool UnregisterHotKey(IntPtr window, int id);
    [DllImport("user32.dll")] private static extern bool ReleaseCapture();
    [DllImport("user32.dll")] private static extern IntPtr SendMessage(IntPtr window, uint message, IntPtr wParam, IntPtr lParam);
    [DllImport("gdi32.dll")] private static extern IntPtr CreateRoundRectRgn(int left, int top, int right, int bottom, int width, int height);
    [DllImport("gdi32.dll")] private static extern bool DeleteObject(IntPtr handle);
}
