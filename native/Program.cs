using System.Diagnostics;
using System.Text.Json;
using Microsoft.Web.WebView2.Core;

namespace DinoScope;

internal static class Program
{
    [STAThread]
    private static int Main(string[] args)
    {
        if (args.Contains("--self-test", StringComparer.Ordinal))
        {
            if (DesktopPolicy.SelfTest() != 0) return 1;
            try { Lyrics.SelfTest(); return 0; } catch (Exception error) { Console.Error.WriteLine(error.Message); return 1; }
        }
        using var mutex = new Mutex(true, @"Local\DinoScopeIsland", out var first);
        if (!first) { MessageBox.Show("DinoScope sudah berjalan. Buka melalui ikon pada area tray Windows.", "DinoScope"); return 0; }
        ApplicationConfiguration.Initialize();
        var diagnostics = args.Length == 2 && args[0] == "--idle-benchmark" ? args[1] : null;
        using var context = new DinoContext(diagnostics);
        Application.Run(context);
        return context.ExitCode;
    }
}

internal sealed class DinoContext : ApplicationContext
{
    private readonly NotifyIcon tray;
    private readonly Icon icon;
    private readonly NativeIsland island;
    private WorkspaceWindow? workspace;
    private Task<CoreWebView2Environment>? environment;
    internal IslandPreferences Preferences { get; private set; }
    internal MediaController Media { get; }
    internal bool Closing { get; private set; }
    internal int WebViewsCreated { get; private set; }
    internal int ExitCode { get; private set; }
    internal bool IsBenchmark { get; }
    internal static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    internal DinoContext(string? diagnostics)
    {
        IsBenchmark = diagnostics is not null;
        Preferences = diagnostics is null ? IslandPreferences.Load() : new();
        icon = Icon.ExtractAssociatedIcon(Environment.ProcessPath!) ?? SystemIcons.Application;
        island = new NativeIsland(this, icon);
        Media = new MediaController(island, Preferences);
        Media.Changed += include => island.MediaChanged(include);
        var menu = new ContextMenuStrip();
        menu.Items.Add("Tampilkan Dynamic Island", null, (_, _) => ShowIsland());
        menu.Items.Add("Musik & lirik", null, (_, _) => ShowIsland("media"));
        menu.Items.Add("Pengaturan widget", null, (_, _) => ShowIsland("widget"));
        menu.Items.Add("Buka ruang kerja", null, (_, _) => ShowWorkspace("home"));
        var top = new ToolStripMenuItem("Selalu di atas") { Checked = true, CheckOnClick = true };
        top.CheckedChanged += (_, _) => island.TopMost = top.Checked; menu.Items.Add(top);
        menu.Items.Add("Jadikan jam mini", null, (_, _) => island.Collapse(true));
        menu.Items.Add("Sembunyikan ke tray", null, (_, _) => island.HideToTray());
        menu.Items.Add("Kembalikan posisi ke atas layar", null, (_, _) => island.ResetPosition());
        menu.Items.Add(new ToolStripSeparator()); menu.Items.Add("Keluar", null, (_, _) => ExitThread());
        tray = new NotifyIcon { Icon = icon, Text = "DinoScope", ContextMenuStrip = menu, Visible = true };
        tray.DoubleClick += (_, _) => ShowIsland();
        island.Show();
        _ = Media.StartAsync();
        if (diagnostics is not null) _ = BenchmarkAsync(diagnostics);
    }
    internal void ShowIsland(string? tab = null)
    {
        if (Closing) return;
        if (!island.Visible) island.Show();
        if (tab is not null) island.Expand(tab);
        else if (island.Mode == IslandMode.Expanded) island.Collapse();
        else island.Expand();
    }
    internal void ShowWorkspace(string scope)
    {
        if (Closing || !DesktopPolicy.Sections.Contains(scope)) return;
        if (workspace is null || workspace.IsDisposed)
        {
            workspace = new WorkspaceWindow(this, icon, scope);
            workspace.Show();
        }
        else
        {
            workspace.Show(); workspace.WindowState = FormWindowState.Normal;
            workspace.Navigate(scope); workspace.Activate();
        }
    }
    internal Task<CoreWebView2Environment> EnvironmentAsync()
    {
        // No WebView2 process, profile, or runtime is initialized for the native clock.
        if (environment is not null) return environment;
        var assets = Path.Combine(AppContext.BaseDirectory, "assets");
        if (!File.Exists(Path.Combine(assets, "island.html"))) throw new FileNotFoundException("Folder assets belum lengkap. Ekstrak seluruh ZIP.");
        var profile = Path.Combine(System.Environment.GetFolderPath(System.Environment.SpecialFolder.LocalApplicationData), "DinoScope", "WebViewProfile");
        return environment = CoreWebView2Environment.CreateAsync(null, profile);
    }
    internal void BrowserCreated() => WebViewsCreated++;
    internal void UpdatePreferences(IslandPreferences value)
    {
        if (!value.IsValid) return;
        value.Save(); Preferences = value;
        Media.UpdatePreferences(value); island.PreferencesChanged();
    }
    internal async Task HandleAsync(Form owner, HostCommand command)
    {
        if (Closing) return;
        switch (command.Type)
        {
            case "resize": if (command.Expanded) island.Expand(); else island.Collapse(); break;
            case "workspace": ShowWorkspace(command.Scope!); break;
            case "show-island": ShowIsland(); break;
            case "island-tab": ShowIsland(command.Scope); break;
            case "hide": island.HideToTray(); break;
            case "mini": island.Collapse(true); break;
            case "drag": island.DragIsland(); break;
            case "pin": island.Pinned = command.Value; break;
            case "ui-lock": island.PanelBusy = command.Value; break;
            case "activity": island.Activity(); break;
            case "ready": island.SendInitialState(); break;
            case "media-watch": Media.SetVisible(command.Value); break;
            case "media-command": await Media.CommandAsync(command.Scope!); break;
            case "media-session": Media.Select(command.Scope!); break;
            case "media-retry": Media.RetryLyrics(); break;
            case "lyrics-import":
                island.PanelBusy = true;
                try { Media.ImportLyrics(owner); } finally { island.PanelBusy = false; island.Activity(); }
                break;
            case "widget-settings": if (command.Preferences is not null) UpdatePreferences(command.Preferences); break;
        }
    }
    private async Task BenchmarkAsync(string file)
    {
        try
        {
            await Task.Delay(TimeSpan.FromSeconds(16));
            using var process = Process.GetCurrentProcess(); process.Refresh();
            var startCpu = process.TotalProcessorTime; var watch = Stopwatch.StartNew();
            await Task.Delay(TimeSpan.FromSeconds(10)); process.Refresh();
            var cpuMs = (process.TotalProcessorTime - startCpu).TotalMilliseconds;
            var report = new
            {
                mode = island.Mode.ToString(), webViewsCreated = WebViewsCreated, browserEnvironmentRequested = environment is not null,
                workingSetMb = Math.Round(process.WorkingSet64 / 1048576.0, 2), privateMb = Math.Round(process.PrivateMemorySize64 / 1048576.0, 2),
                sampleSeconds = watch.Elapsed.TotalSeconds, cpuMilliseconds = cpuMs,
                cpuPercent = Math.Round(cpuMs / watch.Elapsed.TotalMilliseconds / System.Environment.ProcessorCount * 100, 4),
                oneCoreCpuPercent = Math.Round(cpuMs / watch.Elapsed.TotalMilliseconds * 100, 4),
                logicalProcessors = System.Environment.ProcessorCount,
                notes = "Idle sample on the CI Windows machine, no music session or dashboard. Other devices and active playback differ."
            };
            Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(file))!);
            File.WriteAllText(file, JsonSerializer.Serialize(report, new JsonSerializerOptions(Json) { WriteIndented = true }));
            if (WebViewsCreated != 0 || environment is not null || island.Mode != IslandMode.Mini) ExitCode = 1;
        }
        catch { ExitCode = 1; }
        finally { ExitThread(); }
    }
    protected override void ExitThreadCore()
    {
        if (Closing) return; Closing = true;
        Media.Dispose(); tray.Visible = false; workspace?.Close(); workspace?.Dispose();
        island.Close(); island.Dispose(); tray.Dispose(); icon.Dispose();
        base.ExitThreadCore();
    }
}
