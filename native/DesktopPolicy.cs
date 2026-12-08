using System.Text.Json;

namespace DinoScope;

internal sealed record HostCommand(string Type, string? Scope = null, bool Expanded = false);

internal static class DesktopPolicy
{
    internal const string Origin = "https://dinoscope.example";
    internal static readonly HashSet<string> Sections = new(StringComparer.Ordinal)
    { "home", "tasks", "today", "important", "completed", "schedule", "notes", "finance", "bills", "shopping", "focus" };
    private static readonly HashSet<string> Paths = new(StringComparer.Ordinal)
    {
        "/", "/index.html", "/island.html", "/app.js", "/desktop.js", "/island.js", "/model.js",
        "/styles.css", "/island.css", "/notes.css", "/notes.js", "/material-store.js", "/timer-model.js", "/manifest.webmanifest", "/sw.js",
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
        if (!TrustedDocument(source) || json.Length > 1024) return false;
        try
        {
            using var document = JsonDocument.Parse(json, new JsonDocumentOptions { MaxDepth = 3 });
            var root = document.RootElement;
            if (root.ValueKind != JsonValueKind.Object || !root.TryGetProperty("type", out var type) || type.ValueKind != JsonValueKind.String) return false;
            var name = type.GetString();
            var keys = root.EnumerateObject().Select(p => p.Name).ToArray();
            if (keys.Distinct(StringComparer.Ordinal).Count() != keys.Length) return false;
            if (name == "resize" && keys.Length == 2 && root.TryGetProperty("expanded", out var expanded) && expanded.ValueKind is JsonValueKind.True or JsonValueKind.False)
                command = new HostCommand(name, Expanded: expanded.GetBoolean());
            else if (name == "workspace" && keys.Length == 2 && root.TryGetProperty("scope", out var scope) && scope.ValueKind == JsonValueKind.String && Sections.Contains(scope.GetString()!))
                command = new HostCommand(name, Scope: scope.GetString());
            else if (keys.Length == 1 && name is "drag" or "hide" or "show-island") command = new HostCommand(name);
            return command is not null;
        }
        catch (JsonException) { return false; }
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
            return 0;
        }
        catch { return 1; }
    }
}
