using System.Diagnostics;
using System.ComponentModel;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.WinForms;

namespace DinoScope;

internal sealed class NativeIsland : Form
{
    private readonly DinoContext context;
    private readonly Icon appIcon;
    private readonly System.Windows.Forms.Timer minute = new();
    private readonly System.Windows.Forms.Timer idle = new();
    private readonly System.Windows.Forms.Timer hover = new() { Interval = 160 };
    private readonly System.Windows.Forms.Timer animation = new() { Interval = 16 };
    private readonly Stopwatch animationClock = new();
    private WebView2? browser;
    private Rectangle from, target;
    private int centerX, anchorTop, generation;
    private string pendingTab = "today", failure = "", lastCaption = "", lastTrack = "";
    private string? lastArtwork;
    private bool pinned;
    [Browsable(false), DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    internal IslandMode Mode { get; private set; } = IslandMode.Compact;
    [Browsable(false), DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    internal bool PanelBusy { get; set; }
    [Browsable(false), DesignerSerializationVisibility(DesignerSerializationVisibility.Hidden)]
    internal bool Pinned { get => pinned; set { pinned = value; Activity(); } }
    private double PixelScale => DeviceDpi / 96.0 * context.Preferences.Scale;
    private const int Hotkey = 7021;

    internal NativeIsland(DinoContext context, Icon icon)
    {
        this.context = context; appIcon = icon; Icon = icon;
        Text = "DinoScope Island"; AutoScaleMode = AutoScaleMode.None;
        FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; TopMost = true;
        StartPosition = FormStartPosition.Manual; BackColor = Color.FromArgb(16, 17, 18);
        SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.UserPaint | ControlStyles.OptimizedDoubleBuffer, true);
        minute.Tick += (_, _) => { minute.Stop(); if (Visible) { Invalidate(); ScheduleClock(); } };
        idle.Tick += (_, _) =>
        {
            idle.Stop();
            if (Pinned || PanelBusy || !context.IsBenchmark && Mode == IslandMode.Expanded && Bounds.Contains(Cursor.Position)) { Activity(); return; }
            Collapse(true);
        };
        hover.Tick += (_, _) => { hover.Stop(); if (Visible && Bounds.Contains(Cursor.Position)) Expand(); };
        animation.Tick += Animate;
        FormClosing += (_, args) => { if (!context.Closing) { args.Cancel = true; HideToTray(); } };
        VisibleChanged += (_, _) => { if (Visible) { ScheduleClock(); Activity(); } else { minute.Stop(); idle.Stop(); hover.Stop(); } };
        DpiChanged += (_, _) => { SetBoundsForMode(false); if (browser is not null) browser.ZoomFactor = context.Preferences.Scale; };
        ResetPosition();
    }
    protected override bool ShowWithoutActivation => true;
    protected override CreateParams CreateParams
    {
        get { var parameters = base.CreateParams; parameters.ExStyle |= 0x80; return parameters; }
    }
    private void ScheduleClock()
    {
        var now = DateTime.Now;
        minute.Interval = Math.Max(50, 60000 - now.Second * 1000 - now.Millisecond + 20);
        minute.Start();
    }
    internal void Activity()
    {
        if (IsDisposed || context.Closing) return;
        idle.Stop();
        if (Visible && context.Preferences.AutoHide && !Pinned && Mode != IslandMode.Mini)
        { idle.Interval = context.Preferences.IdleSeconds * 1000; idle.Start(); }
    }
    internal void ResetPosition()
    {
        var area = Screen.FromPoint(Cursor.Position).WorkingArea;
        centerX = area.Left + area.Width / 2; anchorTop = area.Top + (int)Math.Round(8 * PixelScale);
        SetBoundsForMode(false);
    }
    private void SetBoundsForMode(bool animate)
    {
        var area = IsHandleCreated ? Screen.FromControl(this).WorkingArea : Screen.FromPoint(Cursor.Position).WorkingArea;
        var bounds = IslandGeometry.Bounds(Mode, area, centerX, anchorTop, PixelScale);
        if (animate && Visible && !SystemInformation.HighContrast)
        {
            from = Bounds; target = bounds; animationClock.Restart(); animation.Start();
        }
        else { animation.Stop(); Bounds = bounds; ApplyRoundRegion(); Invalidate(); }
    }
    internal void Expand(string? tab = null)
    {
        if (context.Closing || IsDisposed) return;
        hover.Stop();
        if (tab is not null) pendingTab = tab;
        else if (Mode != IslandMode.Expanded) pendingTab = context.Media.State.Playing ? "media" : "today";
        if (!Visible) Show();
        Activity();
        if (Mode == IslandMode.Expanded && browser is not null)
        {
            if (tab is not null) BrowserSurface.Send(browser, new { type = "island-navigate", tab });
            return;
        }
        Mode = IslandMode.Expanded; failure = ""; SetBoundsForMode(true); Activity();
        OpenPanel();
    }
    private async void OpenPanel()
    {
        var version = ++generation;
        var view = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = BackColor, Visible = false, ZoomFactor = context.Preferences.Scale };
        browser = view; Controls.Add(view);
        try
        {
            await BrowserSurface.InitializeAsync(view, this, context);
            if (version != generation || view.IsDisposed || IsDisposed) return;
            view.CoreWebView2.NavigationCompleted += (_, args) =>
            {
                if (version != generation || view.IsDisposed || IsDisposed) return;
                if (!args.IsSuccess) { failure = "Panel belum dapat dimuat. Buka kembali widget."; Invalidate(); return; }
                view.Visible = true; view.BringToFront(); SendInitialState();
            };
            view.Source = new Uri(DesktopPolicy.Origin + "/island.html?native=1&expanded=1&tab=" + Uri.EscapeDataString(pendingTab));
        }
        catch (Exception error)
        {
            if (version != generation || IsDisposed) return;
            failure = BrowserSurface.FailureMessage(error); view.Dispose(); browser = null; Invalidate();
        }
    }
    internal void Collapse(bool mini = false)
    {
        if (IsDisposed || context.Closing) return;
        hover.Stop(); idle.Stop(); generation++;
        context.Media.SetVisible(false);
        var view = browser; browser = null;
        if (view is not null) { Controls.Remove(view); view.Dispose(); }
        // Disposing the last WebView releases the browser renderer; the clock is drawn by WinForms.
        lastArtwork = null; lastTrack = ""; PanelBusy = false; pinned = false;
        Mode = mini ? IslandMode.Mini : IslandMode.Compact;
        SetBoundsForMode(true); Activity();
    }
    internal void HideToTray() { Collapse(true); Hide(); }
    internal void PreferencesChanged()
    {
        if (browser is not null) browser.ZoomFactor = context.Preferences.Scale;
        SetBoundsForMode(false); Activity(); SendInitialState();
    }
    internal void SendInitialState()
    {
        if (Mode != IslandMode.Expanded || browser is null) return;
        BrowserSurface.Send(browser, new { type = "widget-preferences", preferences = context.Preferences });
        SendMedia(true);
    }
    internal void MediaChanged(bool includeLyrics)
    {
        if (Mode == IslandMode.Expanded && context.Media.Visible) SendMedia(includeLyrics);
        else if (Mode == IslandMode.Compact)
        {
            var caption = context.Media.State.Playing ? context.Media.State.Title : "DinoScope";
            if (caption != lastCaption) { lastCaption = caption; Invalidate(); }
        }
    }
    private void SendMedia(bool includeLyrics)
    {
        var state = context.Media.State;
        var artworkChanged = lastTrack != state.TrackId || !ReferenceEquals(lastArtwork, state.Artwork);
        BrowserSurface.Send(browser, new { type = "media-state", state = artworkChanged ? state : state with { Artwork = null }, artworkChanged,
            lyrics = includeLyrics ? context.Media.Document : null });
        lastArtwork = state.Artwork; lastTrack = state.TrackId;
    }
    protected override void OnPaint(PaintEventArgs args)
    {
        base.OnPaint(args);
        args.Graphics.Clear(BackColor);
        var scale = (float)PixelScale;
        var accent = Color.FromArgb(213, 236, 171);
        if (Mode == IslandMode.Expanded)
        {
            using var font = new Font("Segoe UI", 12 * scale, FontStyle.Regular, GraphicsUnit.Pixel);
            TextRenderer.DrawText(args.Graphics, failure.Length > 0 ? failure : "Membuka panel…", font,
                new Rectangle((int)(24 * scale), (int)(24 * scale), Width - (int)(48 * scale), Height - (int)(48 * scale)), accent,
                TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.WordBreak | TextFormatFlags.NoPrefix);
            return;
        }
        using var timeFont = new Font("Segoe UI", (Mode == IslandMode.Mini ? 13 : 12) * scale, FontStyle.Bold, GraphicsUnit.Pixel);
        var time = DateTime.Now.ToString("HH:mm", System.Globalization.CultureInfo.InvariantCulture);
        if (Mode == IslandMode.Mini)
        {
            TextRenderer.DrawText(args.Graphics, time, timeFont, ClientRectangle, accent,
                TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding | TextFormatFlags.NoPrefix);
        }
        else
        {
            var iconSize = (int)Math.Round(22 * scale);
            args.Graphics.DrawIcon(appIcon, new Rectangle((int)(11 * scale), (Height - iconSize) / 2, iconSize, iconSize));
            var caption = context.Media.State.Playing ? context.Media.State.Title : "DinoScope";
            using var titleFont = new Font("Segoe UI", 12 * scale, FontStyle.Bold, GraphicsUnit.Pixel);
            TextRenderer.DrawText(args.Graphics, caption, titleFont,
                new Rectangle((int)(41 * scale), 0, Math.Max(1, Width - (int)(105 * scale)), Height), Color.FromArgb(240, 243, 238),
                TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix | TextFormatFlags.SingleLine);
            TextRenderer.DrawText(args.Graphics, time, timeFont, new Rectangle(Width - (int)(61 * scale), 0, (int)(49 * scale), Height), accent,
                TextFormatFlags.Right | TextFormatFlags.VerticalCenter | TextFormatFlags.NoPadding | TextFormatFlags.NoPrefix);
        }
    }
    protected override void OnMouseEnter(EventArgs args) { base.OnMouseEnter(args); if (context.IsBenchmark) return; idle.Stop(); if (Mode != IslandMode.Expanded) { hover.Stop(); hover.Start(); } }
    protected override void OnMouseLeave(EventArgs args) { base.OnMouseLeave(args); hover.Stop(); Activity(); }
    protected override void OnMouseMove(MouseEventArgs args) { base.OnMouseMove(args); Activity(); }
    protected override void OnMouseUp(MouseEventArgs args) { base.OnMouseUp(args); if (args.Button == MouseButtons.Left && Mode != IslandMode.Expanded) Expand(); }
    internal void DragIsland()
    {
        animation.Stop(); ReleaseCapture(); SendMessage(Handle, 0xA1, (IntPtr)2, IntPtr.Zero);
        centerX = Left + Width / 2; anchorTop = Top; Activity();
    }
    private void Animate(object? sender, EventArgs args)
    {
        var progress = Math.Min(1, animationClock.Elapsed.TotalMilliseconds / 180.0); var eased = 1 - Math.Pow(1 - progress, 3);
        static int Mix(int a, int b, double t) => (int)Math.Round(a + (b - a) * t);
        Bounds = new(Mix(from.X, target.X, eased), Mix(from.Y, target.Y, eased), Mix(from.Width, target.Width, eased), Mix(from.Height, target.Height, eased));
        ApplyRoundRegion(); Invalidate(); if (progress >= 1) animation.Stop();
    }
    private void ApplyRoundRegion()
    {
        if (Width <= 0 || Height <= 0) return;
        var radius = Mode == IslandMode.Expanded ? (int)(28 * PixelScale) : Height;
        var handle = CreateRoundRectRgn(0, 0, Width + 1, Height + 1, radius, radius);
        if (handle == IntPtr.Zero) return;
        var old = Region; Region = System.Drawing.Region.FromHrgn(handle); DeleteObject(handle); old?.Dispose();
    }
    protected override void OnHandleCreated(EventArgs args) { base.OnHandleCreated(args); RegisterHotKey(Handle, Hotkey, 0x4003, 0x20); ApplyRoundRegion(); }
    protected override void OnHandleDestroyed(EventArgs args) { UnregisterHotKey(Handle, Hotkey); animation.Stop(); base.OnHandleDestroyed(args); }
    protected override void WndProc(ref Message message)
    {
        if (message.Msg == 0x312 && message.WParam.ToInt32() == Hotkey) context.ShowIsland();
        if (message.Msg == 0x203 && Mode != IslandMode.Expanded) DragIsland();
        base.WndProc(ref message);
    }
    protected override void Dispose(bool disposing)
    {
        if (disposing) { generation++; browser?.Dispose(); minute.Dispose(); idle.Dispose(); hover.Dispose(); animation.Dispose(); }
        base.Dispose(disposing);
    }
    [DllImport("user32.dll")] private static extern bool RegisterHotKey(IntPtr window, int id, uint modifiers, uint key);
    [DllImport("user32.dll")] private static extern bool UnregisterHotKey(IntPtr window, int id);
    [DllImport("user32.dll")] private static extern bool ReleaseCapture();
    [DllImport("user32.dll")] private static extern IntPtr SendMessage(IntPtr window, uint message, IntPtr wParam, IntPtr lParam);
    [DllImport("gdi32.dll")] private static extern IntPtr CreateRoundRectRgn(int left, int top, int right, int bottom, int width, int height);
    [DllImport("gdi32.dll")] private static extern bool DeleteObject(IntPtr handle);
}
