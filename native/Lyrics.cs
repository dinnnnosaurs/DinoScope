using System.Globalization;
using System.Text.RegularExpressions;

namespace DinoScope;

internal sealed record LyricLine(double At, string Text);
internal sealed record LyricDocument(string Status, string Source, LyricLine[] Lines, string Plain = "");

internal static partial class Lyrics
{
    internal const int MaxCharacters = 131072;
    internal const int MaxLines = 2000;
    [GeneratedRegex(@"\[(\d{1,3}):([0-5]\d)(?:[.:](\d{1,3}))?\]", RegexOptions.CultureInvariant)]
    private static partial Regex Stamp();
    [GeneratedRegex(@"\[offset:([+-]?\d{1,7})\]", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex Offset();
    [GeneratedRegex(@"<\d{1,3}:[0-5]\d(?:[.:]\d{1,3})?>", RegexOptions.CultureInvariant)]
    private static partial Regex WordStamp();

    internal static LyricLine[] Parse(string text)
    {
        if (text.Length > MaxCharacters) throw new InvalidDataException("LRC maksimal 128 ribu karakter.");
        var offsetMatch = Offset().Match(text);
        var offset = offsetMatch.Success ? int.Parse(offsetMatch.Groups[1].Value, CultureInfo.InvariantCulture) / 1000.0 : 0;
        var lines = new List<LyricLine>();
        foreach (var raw in text.Replace("\r", "").Split('\n'))
        {
            var matches = Stamp().Matches(raw);
            if (matches.Count == 0) continue;
            var end = matches[^1].Index + matches[^1].Length;
            var value = WordStamp().Replace(raw[end..], "").Trim();
            if (value.Length > 600) value = value[..600];
            foreach (Match match in matches)
            {
                if (lines.Count >= MaxLines) throw new InvalidDataException("LRC maksimal 2.000 baris waktu.");
                var fraction = match.Groups[3].Success ? double.Parse("0." + match.Groups[3].Value, CultureInfo.InvariantCulture) : 0;
                var at = int.Parse(match.Groups[1].Value, CultureInfo.InvariantCulture) * 60 + int.Parse(match.Groups[2].Value, CultureInfo.InvariantCulture) + fraction - offset;
                lines.Add(new(Math.Max(0, at), value));
            }
        }
        return lines.OrderBy(line => line.At).ToArray();
    }
    internal static int ActiveIndex(IReadOnlyList<LyricLine> lines, double seconds, int delayMs = 0)
    {
        var target = seconds - delayMs / 1000.0;
        int low = 0, high = lines.Count - 1, result = -1;
        while (low <= high)
        {
            var middle = low + (high - low) / 2;
            if (lines[middle].At <= target) { result = middle; low = middle + 1; }
            else high = middle - 1;
        }
        return result;
    }
    internal static void SelfTest()
    {
        static void Check(bool value) { if (!value) throw new InvalidOperationException("Lyrics synchronization test failed."); }
        var lines = Parse("[offset:+500]\n[00:01.25][00:05.250]Baris buatan untuk pengujian\n[00:03.5]Baris kedua\n[00:08.000]\n[00:72.0]tidak valid");
        Check(lines.Length == 4 && lines[0].At == .75 && lines[1].At == 3 && lines[2].At == 4.75);
        Check(ActiveIndex(lines, .5) == -1 && ActiveIndex(lines, .75) == 0);
        Check(ActiveIndex(lines, 4.8) == 2 && ActiveIndex(lines, 4.8, 1000) == 1);
        Check(ActiveIndex(lines, 3.5) == 1 && ActiveIndex(lines, .5, -500) == 0);
        Check(Parse("[ar:Contoh]\nTidak diberi waktu").Length == 0);
        Check(Parse("[00:01.1]<00:01.1>Kata <00:01.5>lain")[0].Text == "Kata lain");
        Check(IslandGeometry.LogicalSize(IslandMode.Compact) == new Size(248, 40));
        Check(IslandGeometry.LogicalSize(IslandMode.Mini) == new Size(78, 26));
        var area = new Rectangle(-1920, 0, 1920, 1080);
        Check(area.Contains(IslandGeometry.Bounds(IslandMode.Expanded, area, 0, 1000, 1.5)));
        Check(!new IslandPreferences(Scale: double.NaN).IsValid && !new IslandPreferences(IdleSeconds: 0).IsValid);
        Check(new IslandPreferences().IsValid);
    }
}
