using System.Text.Json;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace DinoScope;

internal static class BrowserSurface
{
    internal static async Task InitializeAsync(WebView2 browser, Form owner, DinoContext context)
    {
        var environment = await context.EnvironmentAsync();
        if (browser.IsDisposed || owner.IsDisposed) return;
        await browser.EnsureCoreWebView2Async(environment);
        if (browser.IsDisposed || owner.IsDisposed) return;
        context.BrowserCreated();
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
            if (!DesktopPolicy.AllowedDownloadName(name)) { args.Cancel = true; return; }
            using var picker = new SaveFileDialog { FileName = name, Filter = "Berkas DinoScope|*.dinoscope;*.json;*.txt;*.pdf;*.ppt;*.pptx", OverwritePrompt = true };
            if (picker.ShowDialog(owner) != DialogResult.OK) { args.Cancel = true; return; }
            args.ResultFilePath = picker.FileName; args.Handled = true;
        };
        core.WebMessageReceived += async (_, args) =>
        {
            if (!DesktopPolicy.TryMessage(args.Source, args.WebMessageAsJson, out var command) || command is null) return;
            try { await context.HandleAsync(owner, command); }
            catch { Send(browser, new { type = "host-status", message = "Perubahan belum berhasil. Coba lagi." }); }
        };
    }
    internal static void Send(WebView2? browser, object value)
    {
        if (browser is { IsDisposed: false, CoreWebView2: not null } && DesktopPolicy.TrustedDocument(browser.CoreWebView2.Source))
            browser.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(value, DinoContext.Json));
    }
    internal static string FailureMessage(Exception error) => error is WebView2RuntimeNotFoundException
        ? "Panel lengkap memerlukan Microsoft Edge WebView2 Runtime. Jam mini tetap dapat dipakai. Unduh runtime dari situs resmi Microsoft Edge WebView2."
        : "Panel belum dapat dimuat. Periksa folder assets dan buka kembali DinoScope.";
}

internal sealed class WorkspaceWindow : Form
{
    private readonly DinoContext context;
    private readonly WebView2 browser = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.White };
    private string scope;
    internal WorkspaceWindow(DinoContext context, Icon icon, string scope)
    {
        this.context = context; this.scope = scope;
        Text = "DinoScope"; Icon = icon; AutoScaleMode = AutoScaleMode.Dpi;
        Size = new(1260, 850); MinimumSize = new(760, 560); StartPosition = FormStartPosition.CenterScreen;
        Controls.Add(browser); Shown += InitializeBrowser;
        Resize += async (_, _) =>
        {
            var core = browser.CoreWebView2;
            if (core is null || IsDisposed) return;
            if (WindowState == FormWindowState.Minimized)
            {
                browser.Visible = false;
                try { await core.TrySuspendAsync(); } catch { }
            }
            else { core.Resume(); browser.Visible = true; }
        };
    }
    private async void InitializeBrowser(object? sender, EventArgs args)
    {
        try
        {
            await BrowserSurface.InitializeAsync(browser, this, context);
            if (IsDisposed || browser.IsDisposed) return;
            browser.Source = new Uri(DesktopPolicy.Origin + "/index.html?native=1&dashboard=1#" + scope);
        }
        catch (Exception error) { if (!IsDisposed) { MessageBox.Show(this, BrowserSurface.FailureMessage(error), "DinoScope"); Close(); } }
    }
    internal void Navigate(string value)
    {
        scope = value;
        if (browser.CoreWebView2 is not null) { browser.CoreWebView2.Resume(); BrowserSurface.Send(browser, new { type = "navigate", scope }); }
    }
    protected override void Dispose(bool disposing) { if (disposing) browser.Dispose(); base.Dispose(disposing); }
}
