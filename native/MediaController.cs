using System.Net;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using Windows.Media.Control;
using Windows.Storage.Streams;

namespace DinoScope;

internal sealed record MediaSource(string Id, string Name);
internal sealed record MediaSnapshot
{
    public bool Available { get; init; }
    public bool Playing { get; init; }
    public string Title { get; init; } = "Belum ada musik";
    public string Artist { get; init; } = "";
    public string Album { get; init; } = "";
    public string App { get; init; } = "";
    public string TrackId { get; init; } = "";
    public string SelectedSession { get; init; } = "auto";
    public MediaSource[] Sources { get; init; } = [];
    public double Position { get; init; }
    public double Duration { get; init; }
    public long UpdatedAt { get; init; }
    public double Rate { get; init; } = 1;
    public bool CanToggle { get; init; }
    public bool CanNext { get; init; }
    public bool CanPrevious { get; init; }
    public string? Artwork { get; init; }
    public string Message { get; init; } = "Putar lagu di Spotify, browser, atau pemutar yang mendukung media Windows.";
}

internal sealed class MediaController : IDisposable
{
    private sealed record Entry(string Id, GlobalSystemMediaTransportControlsSession Session);
    private readonly Control dispatcher;
    private readonly System.Windows.Forms.Timer debounce = new() { Interval = 120 };
    private readonly List<Entry> entries = [];
    private readonly Dictionary<string, LyricDocument> lyricCache = new(StringComparer.Ordinal);
    private readonly Queue<string> lyricKeys = [];
    private GlobalSystemMediaTransportControlsSessionManager? manager;
    private GlobalSystemMediaTransportControlsSession? session;
    private GlobalSystemMediaTransportControlsSessionMediaProperties? metadata;
    private IslandPreferences preferences;
    private CancellationTokenSource? lyricsRequest;
    private string selected = "auto", trackKey = "", artist = "", title = "", album = "";
    private string? loadingKey;
    private bool disposed, visible, reading, dirty, sessionsDirty = true, metadataDirty = true, starting, artworkLoaded;
    private HttpClient? http;
    internal MediaSnapshot State { get; private set; } = new();
    internal LyricDocument Document { get; private set; } = new("idle", "", []);
    internal event Action<bool>? Changed;
    internal bool Visible => visible;

    internal MediaController(Control dispatcher, IslandPreferences preferences)
    {
        this.dispatcher = dispatcher; this.preferences = preferences;
        debounce.Tick += async (_, _) => { debounce.Stop(); await RefreshAsync(); };
    }
    private void Dispatch(Action action)
    {
        if (disposed || dispatcher.IsDisposed || !dispatcher.IsHandleCreated) return;
        try { dispatcher.BeginInvoke((Action)(() => { if (!disposed) action(); })); } catch (InvalidOperationException) { }
    }
    internal async Task StartAsync()
    {
        if (disposed || manager is not null || starting || !preferences.MediaEnabled) return;
        starting = true;
        try
        {
            var value = await GlobalSystemMediaTransportControlsSessionManager.RequestAsync();
            if (disposed || !preferences.MediaEnabled) return;
            manager = value;
            manager.SessionsChanged += SessionsChanged;
            manager.CurrentSessionChanged += CurrentChanged;
            sessionsDirty = true; QueueRefresh();
        }
        catch { State = new() { Message = "Windows belum menyediakan akses sesi media. Coba buka ulang pemutar musik atau aplikasi." }; Changed?.Invoke(true); }
        finally { starting = false; }
    }
    private void SessionsChanged(GlobalSystemMediaTransportControlsSessionManager sender, SessionsChangedEventArgs args) => Dispatch(() => { sessionsDirty = true; QueueRefresh(); });
    private void CurrentChanged(GlobalSystemMediaTransportControlsSessionManager sender, CurrentSessionChangedEventArgs args) => Dispatch(QueueRefresh);
    private void MediaChanged(GlobalSystemMediaTransportControlsSession sender, MediaPropertiesChangedEventArgs args) => Dispatch(() => { metadataDirty = true; QueueRefresh(); });
    private void PlaybackChanged(GlobalSystemMediaTransportControlsSession sender, PlaybackInfoChangedEventArgs args) => Dispatch(QueueRefresh);
    private void TimelineChanged(GlobalSystemMediaTransportControlsSession sender, TimelinePropertiesChangedEventArgs args) { if (visible) Dispatch(QueueRefresh); }
    private void QueueRefresh() { if (!disposed && preferences.MediaEnabled) { dirty = true; debounce.Stop(); debounce.Start(); } }
    private void DetachSession()
    {
        if (session is null) return;
        session.MediaPropertiesChanged -= MediaChanged; session.PlaybackInfoChanged -= PlaybackChanged; session.TimelinePropertiesChanged -= TimelineChanged;
        session = null; metadata = null; metadataDirty = true;
    }
    private static string AppName(string value)
    {
        if (value.Contains("spotify", StringComparison.OrdinalIgnoreCase)) return "Spotify";
        if (value.Contains("chrome", StringComparison.OrdinalIgnoreCase)) return "Chrome";
        if (value.Contains("msedge", StringComparison.OrdinalIgnoreCase)) return "Microsoft Edge";
        if (value.Contains("firefox", StringComparison.OrdinalIgnoreCase)) return "Firefox";
        if (value.Contains("vlc", StringComparison.OrdinalIgnoreCase)) return "VLC";
        var name = Path.GetFileNameWithoutExtension(value);
        return name.Length > 80 ? name[..80] : name;
    }
    private static string Bounded(string? value, int length = 300) => value is null ? "" : value.Length > length ? value[..length] : value;
    private async Task RefreshAsync()
    {
        if (disposed || manager is null || !preferences.MediaEnabled) return;
        if (reading) { dirty = true; return; }
        reading = true; dirty = false;
        try
        {
            if (sessionsDirty)
            {
                var selectedSource = entries.FirstOrDefault(e => e.Id == selected)?.Session.SourceAppUserModelId;
                entries.Clear();
                entries.AddRange(manager.GetSessions().Take(32).Select(item => new Entry(Guid.NewGuid().ToString("N"), item)));
                if (selected != "auto") selected = entries.FirstOrDefault(e => e.Session.SourceAppUserModelId == selectedSource)?.Id ?? "auto";
                sessionsDirty = false;
            }
            var next = selected == "auto" ? manager.GetCurrentSession() : entries.FirstOrDefault(e => e.Id == selected)?.Session;
            if (!ReferenceEquals(next, session))
            {
                DetachSession(); session = next;
                if (session is not null)
                {
                    session.MediaPropertiesChanged += MediaChanged; session.PlaybackInfoChanged += PlaybackChanged; session.TimelinePropertiesChanged += TimelineChanged;
                }
            }
            var sources = entries.Select(e => new MediaSource(e.Id, AppName(e.Session.SourceAppUserModelId))).ToArray();
            if (session is null)
            {
                CancelLyrics(); trackKey = ""; Document = new("idle", "", []);
                State = new() { Sources = sources, SelectedSession = selected }; Changed?.Invoke(true); return;
            }
            var active = session;
            if (metadataDirty || metadata is null) { metadataDirty = false; metadata = await active.TryGetMediaPropertiesAsync(); }
            var properties = metadata;
            if (disposed || !preferences.MediaEnabled || !ReferenceEquals(active, session)) return;
            var playback = active.GetPlaybackInfo();
            var timeline = active.GetTimelineProperties();
            title = Bounded(properties.Title); artist = Bounded(properties.Artist); album = Bounded(properties.AlbumTitle);
            var duration = Math.Clamp((timeline.EndTime - timeline.StartTime).TotalSeconds, 0, 86400);
            var playing = playback.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;
            var rate = playback.PlaybackRate ?? 1;
            if (!double.IsFinite(rate) || rate is <= 0 or > 8) rate = 1;
            var now = DateTimeOffset.UtcNow;
            var age = (now - timeline.LastUpdatedTime).TotalSeconds;
            var position = (timeline.Position - timeline.StartTime).TotalSeconds + (playing && age is >= 0 and < 86400 ? age * rate : 0);
            position = Math.Clamp(position, 0, duration > 0 ? duration : 86400);
            var key = active.SourceAppUserModelId + "\u001f" + title + "\u001f" + artist + "\u001f" + album + "\u001f" + Math.Round(duration);
            var changedTrack = key != trackKey;
            if (changedTrack)
            {
                CancelLyrics(); trackKey = key; artworkLoaded = false;
                Document = lyricCache.GetValueOrDefault(key) ?? new("idle", "", []);
            }
            string? artwork = changedTrack ? null : State.Artwork;
            if (visible && !artworkLoaded)
            {
                artworkLoaded = true;
                try
                {
                    if (properties.Thumbnail is not null)
                    {
                        using var stream = await properties.Thumbnail.OpenReadAsync();
                        if (stream.Size is > 0 and <= 262144 && stream.ContentType is "image/png" or "image/jpeg" or "image/webp" or "image/bmp")
                        {
                            using var reader = new DataReader(stream);
                            var loaded = await reader.LoadAsync((uint)stream.Size);
                            var bytes = new byte[loaded]; reader.ReadBytes(bytes);
                            artwork = "data:" + stream.ContentType + ";base64," + Convert.ToBase64String(bytes);
                        }
                    }
                }
                catch { artwork = null; }
            }
            if (disposed || !ReferenceEquals(active, session)) return;
            State = new()
            {
                Available = true, Playing = playing, Title = title.Length > 0 ? title : "Media tanpa judul", Artist = artist, Album = album,
                App = AppName(active.SourceAppUserModelId), TrackId = key, Sources = sources, SelectedSession = selected,
                Position = position, Duration = duration, UpdatedAt = now.ToUnixTimeMilliseconds(), Rate = rate,
                CanToggle = playback.Controls.IsPlayPauseToggleEnabled || playback.Controls.IsPlayEnabled || playback.Controls.IsPauseEnabled,
                CanNext = playback.Controls.IsNextEnabled, CanPrevious = playback.Controls.IsPreviousEnabled,
                Artwork = artwork, Message = ""
            };
            Changed?.Invoke(changedTrack);
            // Network latency must never block playback, pause, or timeline events.
            _ = EnsureLyricsAsync();
        }
        catch { State = State with { Message = "Sesi media berubah atau tidak lagi tersedia." }; Changed?.Invoke(false); }
        finally { reading = false; if (dirty) QueueRefresh(); }
    }
    internal void SetVisible(bool value)
    {
        visible = value;
        if (!visible) CancelLyrics();
        else { QueueRefresh(); Changed?.Invoke(true); }
    }
    internal void Select(string id)
    {
        if (id != "auto" && !entries.Any(e => e.Id == id)) return;
        selected = id; QueueRefresh();
    }
    internal async Task CommandAsync(string action)
    {
        var active = session;
        if (active is null || !preferences.MediaEnabled) return;
        try
        {
            var controls = active.GetPlaybackInfo().Controls;
            var ok = action switch
            {
                "toggle" when controls.IsPlayPauseToggleEnabled => await active.TryTogglePlayPauseAsync(),
                "toggle" when State.Playing && controls.IsPauseEnabled => await active.TryPauseAsync(),
                "toggle" when !State.Playing && controls.IsPlayEnabled => await active.TryPlayAsync(),
                "next" when controls.IsNextEnabled => await active.TrySkipNextAsync(),
                "previous" when controls.IsPreviousEnabled => await active.TrySkipPreviousAsync(),
                _ => false
            };
            if (!ok) { State = State with { Message = "Kontrol ini belum didukung oleh pemutar yang dipilih." }; Changed?.Invoke(false); }
            QueueRefresh();
        }
        catch { State = State with { Message = "Perintah media belum berhasil. Periksa pemutar musik." }; Changed?.Invoke(false); }
    }
    internal void UpdatePreferences(IslandPreferences value)
    {
        preferences = value;
        if (!value.LyricsOnline) CancelLyrics();
        if (!value.MediaEnabled)
        {
            debounce.Stop(); CancelLyrics(); DetachSession();
            if (manager is not null) { manager.SessionsChanged -= SessionsChanged; manager.CurrentSessionChanged -= CurrentChanged; manager = null; }
            entries.Clear(); trackKey = ""; State = new() { Message = "Kontrol media dimatikan di Pengaturan widget." }; Document = new("idle", "", []);
            Changed?.Invoke(true);
        }
        else { _ = StartAsync(); QueueRefresh(); Changed?.Invoke(true); }
    }
    private void CancelLyrics()
    {
        var request = lyricsRequest; lyricsRequest = null; loadingKey = null;
        request?.Cancel(); request?.Dispose();
        if (Document.Status == "loading") Document = new("idle", "", []);
    }
    private void Cache(string key, LyricDocument document)
    {
        if (!lyricKeys.Contains(key)) lyricKeys.Enqueue(key);
        lyricCache[key] = document;
        while (lyricKeys.Count > 8) lyricCache.Remove(lyricKeys.Dequeue());
    }
    private async Task EnsureLyricsAsync()
    {
        if (!visible || !preferences.MediaEnabled || !State.Available || string.IsNullOrWhiteSpace(title) || string.IsNullOrWhiteSpace(artist)) return;
        if (lyricCache.TryGetValue(trackKey, out var cached)) { if (!ReferenceEquals(Document, cached)) { Document = cached; Changed?.Invoke(true); } return; }
        if (!preferences.LyricsOnline || loadingKey == trackKey) return;
        CancelLyrics(); var key = trackKey;
        var request = new CancellationTokenSource(TimeSpan.FromSeconds(9)); lyricsRequest = request; loadingKey = key;
        var token = request.Token;
        Document = new("loading", "LRCLIB", []); Changed?.Invoke(true);
        try
        {
            http ??= new HttpClient(new HttpClientHandler { AllowAutoRedirect = false, AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate | DecompressionMethods.Brotli }) { Timeout = TimeSpan.FromSeconds(10) };
            var url = "https://lrclib.net/api/get?track_name=" + Uri.EscapeDataString(title) + "&artist_name=" + Uri.EscapeDataString(artist) + "&album_name=" + Uri.EscapeDataString(album);
            if (State.Duration is >= 1 and <= 3600) url += "&duration=" + Math.Round(State.Duration).ToString(System.Globalization.CultureInfo.InvariantCulture);
            using var message = new HttpRequestMessage(HttpMethod.Get, url);
            message.Headers.UserAgent.ParseAdd("DinoScope/1.6 (+https://github.com/dinnnnosaurs/DinoScope)");
            using var response = await http.SendAsync(message, HttpCompletionOption.ResponseHeadersRead, token);
            LyricDocument result;
            if (response.StatusCode == HttpStatusCode.NotFound) result = new("notfound", "LRCLIB", []);
            else
            {
                response.EnsureSuccessStatusCode();
                if (response.Content.Headers.ContentLength > 524288) throw new InvalidDataException("Lyrics response too large.");
                await using var input = await response.Content.ReadAsStreamAsync(token);
                using var output = new MemoryStream(); var buffer = new byte[8192];
                int count; while ((count = await input.ReadAsync(buffer, token)) > 0)
                {
                    if (output.Length + count > 524288) throw new InvalidDataException("Lyrics response too large.");
                    output.Write(buffer, 0, count);
                }
                using var json = JsonDocument.Parse(output.ToArray(), new JsonDocumentOptions { MaxDepth = 12 });
                var root = json.RootElement;
                if (root.TryGetProperty("instrumental", out var instrumental) && instrumental.ValueKind == JsonValueKind.True) result = new("instrumental", "LRCLIB", []);
                else
                {
                    var synced = root.TryGetProperty("syncedLyrics", out var lrc) && lrc.ValueKind == JsonValueKind.String ? lrc.GetString() ?? "" : "";
                    var lines = Lyrics.Parse(synced);
                    var plain = root.TryGetProperty("plainLyrics", out var p) && p.ValueKind == JsonValueKind.String ? Bounded(p.GetString(), Lyrics.MaxCharacters) : "";
                    result = new(lines.Length > 0 ? "synced" : plain.Length > 0 ? "plain" : "notfound", "LRCLIB", lines, plain);
                }
            }
            if (!disposed && visible && preferences.LyricsOnline && key == trackKey && !token.IsCancellationRequested)
            { Cache(key, result); Document = result; Changed?.Invoke(true); }
        }
        catch (OperationCanceledException)
        {
            if (!disposed && key == trackKey && ReferenceEquals(lyricsRequest, request)) { Document = new("error", "LRCLIB", []); Cache(key, Document); Changed?.Invoke(true); }
        }
        catch { if (!disposed && key == trackKey && visible) { Document = new("error", "LRCLIB", []); Cache(key, Document); Changed?.Invoke(true); } }
        finally
        {
            if (ReferenceEquals(lyricsRequest, request)) { lyricsRequest = null; loadingKey = null; }
            request.Dispose();
        }
    }
    internal void ImportLyrics(IWin32Window owner)
    {
        if (!State.Available) return;
        var key = trackKey;
        using var dialog = new OpenFileDialog { Filter = "Lirik sinkron LRC (*.lrc)|*.lrc", Multiselect = false, CheckFileExists = true, Title = "Pilih LRC untuk lagu yang sedang diputar" };
        if (dialog.ShowDialog(owner) != DialogResult.OK) return;
        try
        {
            if (new FileInfo(dialog.FileName).Length > 524288) throw new InvalidDataException("Berkas LRC terlalu besar.");
            using var reader = new StreamReader(dialog.FileName, Encoding.UTF8, true);
            var characters = new char[Lyrics.MaxCharacters + 1]; var length = reader.ReadBlock(characters, 0, characters.Length);
            if (length > Lyrics.MaxCharacters) throw new InvalidDataException("LRC maksimal 128 ribu karakter.");
            var lines = Lyrics.Parse(new string(characters, 0, length));
            if (lines.Length == 0) throw new InvalidDataException("Berkas ini tidak memiliki waktu LRC yang valid.");
            if (key != trackKey) throw new InvalidDataException("Lagu sudah berubah. Impor LRC kembali untuk lagu baru.");
            CancelLyrics(); Document = new("synced", "LRC lokal", lines); Cache(trackKey, Document); Changed?.Invoke(true);
        }
        catch (Exception error) when (error is IOException or UnauthorizedAccessException or InvalidDataException)
        { State = State with { Message = error is InvalidDataException ? error.Message : "Berkas LRC belum dapat dibaca." }; Changed?.Invoke(false); }
    }
    internal void RetryLyrics() { lyricCache.Remove(trackKey); CancelLyrics(); _ = StartAsync(); QueueRefresh(); }
    public void Dispose()
    {
        if (disposed) return; disposed = true; debounce.Stop(); debounce.Dispose(); CancelLyrics(); DetachSession();
        if (manager is not null) { manager.SessionsChanged -= SessionsChanged; manager.CurrentSessionChanged -= CurrentChanged; }
        entries.Clear(); lyricCache.Clear(); lyricKeys.Clear(); http?.Dispose(); Changed = null;
    }
}
