using System.Text.Json;

namespace DinoScope;

internal sealed record IslandPreferences(double Scale = 1, int IdleSeconds = 12, bool AutoHide = true,
    bool MediaEnabled = true, bool LyricsOnline = false, int LyricOffsetMs = 0)
{
    internal static readonly string SettingsPath = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "DinoScope", "island-settings.json");
    internal bool IsValid => double.IsFinite(Scale) && Scale is >= .65 and <= 1.25 && IdleSeconds is >= 5 and <= 300 && LyricOffsetMs is >= -30000 and <= 30000;
    internal static IslandPreferences Load()
    {
        try
        {
            if (new FileInfo(SettingsPath).Length > 8192) return new();
            var value = JsonSerializer.Deserialize<IslandPreferences>(File.ReadAllText(SettingsPath), new JsonSerializerOptions(JsonSerializerDefaults.Web));
            return value is { IsValid: true } ? value : new();
        }
        catch { return new(); }
    }
    internal void Save()
    {
        if (!IsValid) throw new InvalidOperationException("Pengaturan widget tidak valid.");
        Directory.CreateDirectory(Path.GetDirectoryName(SettingsPath)!);
        var temporary = SettingsPath + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            File.WriteAllText(temporary, JsonSerializer.Serialize(this, new JsonSerializerOptions(JsonSerializerDefaults.Web)));
            File.Move(temporary, SettingsPath, true);
        }
        finally { if (File.Exists(temporary)) File.Delete(temporary); }
    }
}

internal enum IslandMode { Compact, Mini, Expanded }

internal static class IslandGeometry
{
    internal static Size LogicalSize(IslandMode mode) => mode switch
    {
        IslandMode.Mini => new(78, 26),
        IslandMode.Expanded => new(420, 540),
        _ => new(248, 40)
    };
    internal static Rectangle Bounds(IslandMode mode, Rectangle workArea, int centerX, int top, double scale)
    {
        var size = LogicalSize(mode);
        var width = Math.Min((int)Math.Round(size.Width * scale), Math.Max(1, workArea.Width - 12));
        var height = Math.Min((int)Math.Round(size.Height * scale), Math.Max(1, workArea.Height - 12));
        return new(Math.Clamp(centerX - width / 2, workArea.Left + 6, workArea.Right - width - 6),
            Math.Clamp(top, workArea.Top + 6, workArea.Bottom - height - 6), width, height);
    }
}
