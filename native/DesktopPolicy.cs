using System.Text.Json;

namespace DinoScope;

internal sealed record HostCommand(string Type, string? Scope = null, bool Expanded = false, bool Value = false, IslandPreferences? Preferences = null);

internal static class DesktopPolicy
{
    internal const string Origin = "https://dinoscope.example";
    internal static readonly HashSet<string> Sections = new(StringComparer.Ordinal)
    { "home", "tasks", "today", "important", "completed", "schedule", "notes", "finance", "bills", "shopping", "focus" };
    private static readonly HashSet<string> Paths = new(StringComparer.Ordinal)
    {
        "/", "/index.html", "/island.html", "/app.js", "/desktop.js", "/island.js", "/model.js",
        "/styles.css", "/island.css", "/media-model.js", "/media-widget.js", "/notes.css", "/notes.js", "/material-store.js", "/timer-model.js", "/manifest.webmanifest", "/sw.js",
        "/icons/favicon-32.png", "/icons/favicon-64.png",
        "/icons/icon-192.png", "/icons/icon-512.png", "/icons/maskable-512.png"
    };

    internal static bool AllowedDownloadName(string name) => new[] { ".dinoscope", ".json", ".txt", ".pdf", ".ppt", ".pptx" }.Contains(Path.GetExtension(name), StringComparer.OrdinalIgnoreCase);

    internal static bool OwnOrigin(Uri uri) => uri.Scheme == "https" && uri.Host == "dinoscope.example" && uri.Port == 443 && string.IsNullOrEmpty(uri.UserInfo);
    internal static bool TrustedDocument(string value) => Uri.TryCreate(value, UriKind.Absolute, out var uri) && OwnOrigin(uri) && (uri.AbsolutePath is "/" or "/index.html" or "/island.html");
    internal static bool AllowedResource(string value) => Uri.TryCreate(value, UriKind.Absolute, out var uri) && OwnOrigin(uri) && Paths.Contains(uri.AbsolutePath);

    internal static bool TryMessage(string source, string json, out HostCommand? command)
    {
        command = null;
        if (!TrustedDocument(source) || json.Length > 4096) return false;
        var island = new Uri(source).AbsolutePath == "/island.html";
        try
        {
            using var document = JsonDocument.Parse(json, new JsonDocumentOptions { MaxDepth = 3 });
            var root = document.RootElement;
            if (root.ValueKind != JsonValueKind.Object || !root.TryGetProperty("type", out var type) || type.ValueKind != JsonValueKind.String) return false;
            var name = type.GetString();
            var keys = root.EnumerateObject().Select(p => p.Name).ToArray();
            if (keys.Distinct(StringComparer.Ordinal).Count() != keys.Length) return false;
            if (island && name == "resize" && keys.Length == 2 && root.TryGetProperty("expanded", out var expanded) && expanded.ValueKind is JsonValueKind.True or JsonValueKind.False)
                command = new HostCommand(name, Expanded: expanded.GetBoolean());
            else if (name == "workspace" && keys.Length == 2 && root.TryGetProperty("scope", out var scope) && scope.ValueKind == JsonValueKind.String && Sections.Contains(scope.GetString()!))
                command = new HostCommand(name, Scope: scope.GetString());
            else if (keys.Length == 1 && name == "show-island") command = new HostCommand(name);
            else if (island && keys.Length == 1 && name is "drag" or "hide" or "mini" or "activity" or "ready" or "lyrics-import" or "media-retry") command = new HostCommand(name);
            else if (island && keys.Length == 2 && name is "pin" or "ui-lock" or "media-watch" && root.TryGetProperty("value", out var value) && value.ValueKind is JsonValueKind.True or JsonValueKind.False)
                command = new HostCommand(name, Value: value.GetBoolean());
            else if (name == "island-tab" && keys.Length == 2 && root.TryGetProperty("tab", out var tab) && tab.ValueKind == JsonValueKind.String && tab.GetString() is "today" or "tasks" or "focus" or "schedule" or "finance" or "shopping" or "notes" or "media" or "widget")
                command = new HostCommand(name, Scope: tab.GetString());
            else if (island && name == "media-command" && keys.Length == 2 && root.TryGetProperty("action", out var action) && action.ValueKind == JsonValueKind.String && action.GetString() is "toggle" or "next" or "previous")
                command = new HostCommand(name, Scope: action.GetString());
            else if (island && name == "media-session" && keys.Length == 2 && root.TryGetProperty("id", out var id) && id.ValueKind == JsonValueKind.String && (id.GetString() == "auto" || Guid.TryParseExact(id.GetString(), "N", out _)))
                command = new HostCommand(name, Scope: id.GetString());
            else if (island && name == "widget-settings" && keys.Length == 2 && root.TryGetProperty("preferences", out var preferences) && TryPreferences(preferences, out var settings))
                command = new HostCommand(name, Preferences: settings);
            return command is not null;
        }
        catch (JsonException) { return false; }
    }

    private static bool TryPreferences(JsonElement root, out IslandPreferences? preferences)
    {
        preferences = null;
        if (root.ValueKind != JsonValueKind.Object) return false;
        var properties = root.EnumerateObject().ToArray();
        var allowed = new[] { "scale", "idleSeconds", "autoHide", "mediaEnabled", "lyricsOnline", "lyricOffsetMs" };
        if (properties.Length != allowed.Length || properties.Select(p => p.Name).Distinct(StringComparer.Ordinal).Count() != allowed.Length || properties.Any(p => !allowed.Contains(p.Name))) return false;
        if (root.GetProperty("scale").ValueKind != JsonValueKind.Number || root.GetProperty("idleSeconds").ValueKind != JsonValueKind.Number || root.GetProperty("lyricOffsetMs").ValueKind != JsonValueKind.Number) return false;
        if (!root.GetProperty("scale").TryGetDouble(out var scale) || !root.GetProperty("idleSeconds").TryGetInt32(out var idle) || !root.GetProperty("lyricOffsetMs").TryGetInt32(out var offset)) return false;
        var auto = root.GetProperty("autoHide"); var media = root.GetProperty("mediaEnabled"); var online = root.GetProperty("lyricsOnline");
        if (auto.ValueKind is not (JsonValueKind.True or JsonValueKind.False) || media.ValueKind is not (JsonValueKind.True or JsonValueKind.False) || online.ValueKind is not (JsonValueKind.True or JsonValueKind.False)) return false;
        preferences = new(scale, idle, auto.GetBoolean(), media.GetBoolean(), online.GetBoolean(), offset);
        return preferences.IsValid;
    }

    internal static int SelfTest()
    {
        try
        {
            static void Check(bool value) { if (!value) throw new InvalidOperationException("Desktop security policy test failed."); }
            Check(TrustedDocument(Origin + "/island.html?native=1"));
            Check(!TrustedDocument("https://dinoscope.example.evil.test/island.html"));
            Check(!TrustedDocument("http://dinoscope.example/island.html"));
            Check(!TrustedDocument("file:///C:/Windows/System32/cmd.exe"));
            Check(!TrustedDocument("https://dinoscope.example:444/island.html"));
            Check(AllowedResource(Origin + "/icons/icon-192.png"));
            Check(AllowedResource(Origin + "/material-store.js"));
            Check(AllowedDownloadName("kuliah.pptx"));
            Check(AllowedDownloadName("cadangan.dinoscope"));
            Check(AllowedDownloadName("materi.PDF"));
            Check(!AllowedDownloadName("materi.pdf.exe"));
            Check(!AllowedResource(Origin + "/../native/DesktopPolicy.cs"));
            Check(!AllowedResource("https://external.test/tracker.js"));
            Check(TryMessage(Origin + "/island.html", "{\"type\":\"resize\",\"expanded\":true}", out _));
            Check(!TryMessage(Origin + "/island.html", "{\"type\":\"resize\",\"expanded\":\"true\"}", out _));
            Check(TryMessage(Origin + "/island.html", "{\"type\":\"workspace\",\"scope\":\"tasks\"}", out _));
            Check(!TryMessage(Origin + "/island.html", "{\"type\":\"workspace\",\"scope\":\"../../secret\"}", out _));
            Check(!TryMessage("https://evil.test/", "{\"type\":\"hide\"}", out _));
            Check(!TryMessage(Origin + "/island.html", "{\"type\":\"shell\",\"command\":\"anything\"}", out _));
            Check(!TryMessage(Origin + "/island.html", "{\"type\":\"hide\",\"path\":\"C:/\"}", out _));
            Check(!TryMessage(Origin + "/island.html", "{\"type\":\"hide\",\"type\":\"drag\"}", out _));
            Check(TryMessage(Origin + "/island.html", "{\"type\":\"media-command\",\"action\":\"next\"}", out _));
            Check(!TryMessage(Origin + "/island.html", "{\"type\":\"media-command\",\"action\":\"shell\"}", out _));
            Check(!TryMessage(Origin + "/index.html", "{\"type\":\"media-command\",\"action\":\"next\"}", out _));
            Check(!TryMessage(Origin + "/island.html", "{\"type\":\"media-session\",\"id\":\"C:/private\"}", out _));
            Check(TryMessage(Origin + "/island.html", "{\"type\":\"media-watch\",\"value\":false}", out _));
            Check(!TryMessage(Origin + "/island.html", "{\"type\":\"media-watch\",\"value\":\"false\"}", out _));
            const string valid = "{\"type\":\"widget-settings\",\"preferences\":{\"scale\":0.85,\"idleSeconds\":12,\"autoHide\":true,\"mediaEnabled\":true,\"lyricsOnline\":false,\"lyricOffsetMs\":500}}";
            Check(TryMessage(Origin + "/island.html", valid, out _));
            Check(!TryMessage(Origin + "/island.html", valid.Replace("0.85", "50"), out _));
            Check(!TryMessage(Origin + "/island.html", valid.Replace("\"idleSeconds\":12", "\"idleSeconds\":0"), out _));
            Check(!TryMessage(Origin + "/island.html", valid.Replace("\"scale\":0.85", "\"scale\":\"0.85\""), out _));
            Check(!TryMessage(Origin + "/island.html", valid.Replace("\"scale\":0.85", "\"scale\":0.85,\"scale\":1"), out _));
            Check(!AllowedResource("https://lrclib.net/api/get"));
            return 0;
        }
        catch { return 1; }
    }
}
