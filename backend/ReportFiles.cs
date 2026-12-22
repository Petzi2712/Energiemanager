using System.Globalization;
using ClosedXML.Excel;
using PdfSharp.Drawing;
using PdfSharp.Fonts;
using PdfSharp.Pdf;
namespace Energy;

// Eingebettete Schrift: identische Unicode-Ausgabe unter Linux, Windows und Docker.
public sealed class ReportFontResolver : IFontResolver
{
    public FontResolverInfo ResolveTypeface(string familyName, bool bold, bool italic) => new(bold ? "DejaVuSans-Bold" : "DejaVuSans");
    public byte[] GetFont(string faceName) => File.ReadAllBytes(Path.Combine(AppContext.BaseDirectory, "Fonts", faceName + ".ttf"));
}
public static partial class ReportFiles
{
    static readonly CultureInfo De = CultureInfo.GetCultureInfo("de-DE");
    static string N(decimal? v) => v.HasValue ? v.Value.ToString(v.Value!=0 && Math.Abs(v.Value)<0.000001m ? "0.###E+0" : Math.Abs(v.Value) >= 1 ? "#,0.##" : "#,0.######", De) : "unbekannt";
    static readonly object FontLock = new();
    public static byte[] Pdf(GeneratedReport report, ReportSnapshot s)
    {
        lock (FontLock) { if (GlobalFontSettings.FontResolver == null) GlobalFontSettings.FontResolver = new ReportFontResolver(); }
        using var pdf = new PdfDocument(); pdf.Info.Title = s.Definition.Name; pdf.Info.Author = "sysDATIQ"; pdf.Info.Subject = $"{report.Status} v{report.Sequence} – Datenstand {s.Analysis.AsOf:O}";
        using var pages = new Pages(pdf, report, s.Analysis.AsOf, logo:s.Logo);
        pages.Cover(s);
        var a=s.Analysis;
        bool compare=!a.Input.WithoutComparison;
        pages.Section("Überblick für die Leitung");
        string Amount(decimal? value, string unit) => value.HasValue ? N(value) + " " + unit : "–";
        var highlight = a.Comparisons.Where(c=>c.ChangePercent.HasValue).MaxBy(c=>Math.Abs(c.ChangePercent!.Value));
        if (highlight != null) pages.Highlights(highlight);
        var issues = a.Current.Quality.Count(q=>q.Issues.Count>0);
        pages.Text($"{a.Current.Quality.Count} Messstellen im Bericht · {issues} mit Hinweisen · {a.Comparisons.Count(c=>c.Current == null)} Gruppen ohne vollständigen aktuellen Wert");
        if (a.Comparisons.Count == 0) pages.Text("Für diese Auswahl liegen keine Verbrauchsgruppen vor.");
        else
        {
            if (!compare)
            {
                pages.Table(["Energiefluss","Bericht","Je 24 Stunden"],[211,150,150],
                    a.Comparisons.Select(x=>new[]{Label(x),Amount(x.Current,x.Unit),Amount(x.CurrentPerDay,x.Unit)}));
                pages.Note("Ein Strich kennzeichnet fehlende oder nicht berechenbare Werte.");
            }
            else
            {
            pages.Table(["Energiefluss", "Bericht", "Vergleich", "Änderung"],[156,125,125,105],
                a.Comparisons.Select(x=>new[]{Label(x),Amount(x.Current,x.Unit),Amount(x.Reference,x.Unit),Amount(x.ChangePercent,"%")}));
            pages.Note("Ein Strich kennzeichnet fehlende oder nicht berechenbare Werte. Die Änderung bezieht sich auf die absoluten Mengen. Bei unterschiedlich langen Zeiträumen zusätzlich die Tageswerte prüfen.");
            }
        }
        if (s.Definition.IncludeMeasures)
            pages.Text($"Maßnahmen im Verzeichnis · {s.Measures.Count(m=>m.Implemented)} umgesetzt · {s.Measures.Count(m=>!m.Implemented)} offen");
        if (issues>0) pages.Heading("Nächster Schritt · Hinweise unter Datenqualität prüfen, bevor Sie Einsparungen bewerten.");
        if (!string.IsNullOrWhiteSpace(s.Definition.Notes)) pages.Heading("Einordnung");
        pages.Text(s.Definition.Notes);
        foreach (var x in a.Comparisons)
        {
            pages.Section(Label(x),true);
            var g = a.Current.Groups.SingleOrDefault(g => g.Medium == x.Medium && g.Unit == x.Unit && g.Direction == x.Direction);
            if (g != null) pages.Text($"Abdeckung {Amount(g.Coverage*100,"%")} · Bekannte Teilmenge {Amount(g.Available,x.Unit)} · {(g.Estimated ? "zeitanteilig verteilt" : "ohne Randinterpolation")}");
            var indicators = new (string Name, decimal? Now, decimal? Then)[]{
                ($"Menge ({x.Unit})",x.Current,x.Reference), ($"Je 24 h ({x.Unit})",x.CurrentPerDay,x.ReferencePerDay),
                ("Fläche (kWh/m²)",x.PerArea,x.ReferencePerArea), ("Betriebszeit (kWh/h)",x.PerHour,x.ReferencePerHour),
                ("Produktion (kWh/Einheit)",x.PerProductionUnit,x.ReferencePerProductionUnit)};
            if (!compare)
                pages.Table(["Kennzahl","Bericht"],[251,260],indicators.Where((v,i)=>i<2 || v.Now!=null)
                    .Select(v=>new[]{v.Name,Amount(v.Now,"").Trim()}));
            else pages.Table(["Kennzahl","Bericht","Vergleich"],[221,145,145],indicators.Where((v,i)=>i<2 || v.Now!=null || v.Then!=null)
                .Select(v=>new[]{v.Name,Amount(v.Now,"").Trim(),Amount(v.Then,"").Trim()}));
            pages.Charts(a,x,s.Definition.Charts);
        }
        if (!string.IsNullOrWhiteSpace(s.Analysis.Input.DenominatorSource)) pages.Text("Quelle der Bezugsgrößen: " + s.Analysis.Input.DenominatorSource);
        pages.Section("Datenqualität je Messstelle");
        if (a.Current.Quality.Count==0) pages.Text("Keine Messstellen im Zeitraum.");
        pages.Table(["Messstelle","Medium","Abdeckung","Hinweise"],[230,105,95,81],
            a.Current.Quality.Select(q=>new[]{q.Number+" · "+q.Name,Medium(q.Medium),Amount(q.Coverage*100,"%"),q.Issues.Count.ToString()}));
        foreach (var q in s.Analysis.Current.Quality)
        {
            pages.Heading($"{q.Number} · {q.Name} ({q.Unit})");
            pages.Text($"Letzte Ablesung {q.LatestAt:yyyy-MM-dd HH:mm} UTC · Intervall {q.IntervalDays} Tage · Tagesgrenze {N(q.DailyLimit)}");
            pages.Text(q.Issues.Count == 0 ? "Keine offenen Hinweise im Zeitraum." : string.Join("; ", q.Issues));
            pages.Text("Herkunft: " + string.Join(", ", q.Sources.Select(x => $"{x.Key}: {x.Value}")));
        }
        if (s.Definition.IncludeTheory)
        {
            pages.Section("Theoretische Jahresbilanz");
            pages.Note("Jahresannahmen aus dem Anlagenbestand. Diese Werte sind von Messwerten getrennt.");
            if (s.Theory.Count == 0) pages.Text("Keine Jahresannahmen hinterlegt.");
            foreach (var b in s.Theory)
            {
                pages.Heading(b.Name); foreach (var t in b.Totals) pages.Text($"{Medium(t.Medium)}/{t.Unit}/{t.Role}: {N(t.Value)} pro Jahr");
                pages.Table(["Gebäude und Anlage","Quelle","Pro Jahr"],[228,158,125], b.Entries.Select(e=>new[]{e.Building+" · "+e.Number+" "+e.Name,e.Source,N(e.Value)+" "+e.Unit}));
                pages.Text($"{b.Missing.Count} Komponenten ohne Verbrauchsansatz; {b.Covered} Unteransätze durch Gesamtansätze ersetzt.");
            }
        }
        pages.Section("Berechnung und Quellen"); pages.Note($"Erstellt von {report.CreatedBy} am {report.CreatedAt:dd.MM.yyyy HH:mm} UTC"); pages.Text(s.Analysis.Method);
        if (s.Definition.IncludeReadings)
            pages.Text($"Ablesungen im Datenstand · {a.Current.Readings.Count} aktuell" + (compare ? $" und {a.Reference.Readings.Count} im Vergleich" : "") + " einschließlich erforderlicher Randablesungen. Einzelwerte im Datenstand und im optionalen Excel-Export.");
        else pages.Note("Einzelablesungen sind in dieser Vorlage ausgeblendet.");
        pages.Note("Monatsdiagramme zeigen Abschnitte mit maximal zwölf Monaten. Erster und letzter Monat können Teilmonate sein. Alle Datumsgrenzen gelten einschließlich in Standortzeit.");
        pages.Text($"Berechnungsversion: {s.CalculationVersion} · Vorlage v{s.Definition.Version}"); pages.Text("SHA-256 des unveränderlichen JSON-Datenstands:"); pages.Text(report.SnapshotHash);
        pages.Text("Berichts-ID: " + report.Id);
        pages.Section(s.Definition.IncludeMeasures ? "Empfehlungen und Maßnahmen" : "Empfehlungen");
        if (!string.IsNullOrWhiteSpace(s.Definition.Recommendations))
        {
            pages.Heading("Empfehlungen des Energieteams");
            pages.Text(s.Definition.Recommendations);
        }
        pages.Heading("Prüfpunkte aus der Auswertung");
        if (issues>0 || a.Comparisons.Count==0 || a.Comparisons.Any(x=>x.Current==null))
            pages.Text("Zuerst die Bilanzgrenze und die Ablesungen der betroffenen Messstellen prüfen. Datenlücken vor der Bewertung von Einsparungen schließen.");
        var increases=a.Comparisons.Where(x=>x.Direction=="Import" && x.ReferencePerDay.HasValue && x.CurrentPerDay>x.ReferencePerDay).ToList();
        foreach (var x in increases)
            pages.Text($"{Label(x)} · Tageswert von {Amount(x.ReferencePerDay,x.Unit)} auf {Amount(x.CurrentPerDay,x.Unit)} gestiegen. Betriebszeiten und Auslastung abgleichen, anschließend die Grundlast außerhalb der Nutzungszeiten prüfen.");
        if (increases.Count==0 && a.Comparisons.Count>0)
            pages.Text("Verbrauch je Betriebsstunde oder Produktionseinheit dokumentieren. Wetter und Auslastung vor einer Bewertung der Wirkung berücksichtigen.");
        if (s.Definition.IncludeMeasures && s.Measures.Any(m=>m.Implemented))
            pages.Text("Für umgesetzte Maßnahmen einen Prüfzeitraum festlegen und die Messwerte mit der bereinigten Ausgangsbasis abgleichen.");
        if (s.Definition.IncludeMeasures)
        {
            pages.Heading("Maßnahmen und Nachweise");
            if (s.Measures.Count==0) pages.Text("Keine Maßnahmen im Verzeichnis.");
            foreach (var m in s.Measures) { pages.Heading($"{m.Number} {m.Name} · Annahme {N(m.SavingsPercent)} % · {(m.Implemented ? "umgesetzt" : "offen")}"); pages.Text(m.Notes); pages.Text("PDF-Nachweise (Dateinamen zum Datenstand): " + string.Join(", ", m.EvidenceNames)); }
            if (s.Measures.Count>0) pages.Note("Nachweisdateien werden im Verzeichnis aufgeführt und nicht in diesen Bericht eingebettet. Eine Umsetzung bestätigt keine rechnerisch nachgewiesene Einsparung.");
        }
        pages.Finish(); using var stream = new MemoryStream(); pdf.Save(stream, false); return stream.ToArray();
    }
    public static byte[] IntakePdf(GeneratedReport report, List<string> lines, byte[]? logo = null)
    {
        lock (FontLock) { GlobalFontSettings.FontResolver ??= new ReportFontResolver(); }
        using var pdf = new PdfDocument();
        using var pages = new Pages(pdf, report, report.CreatedAt, "Kundenaufnahme", logo);
        pages.Title(report.Name);
        pages.Section("Auftrag und Betreuung");
        foreach (var line in lines.Take(2)) pages.Text(line);
        string previous = "";
        foreach (var line in lines.Skip(2))
        {
            var group = line.StartsWith("Messstelle ") ? "Messstellen" :
                line.StartsWith("Quelle:") || line.StartsWith("Versorgerbeleg ") ? "Quellen und Belege" :
                line.StartsWith("Übergabe:") || line.StartsWith("Offen:") ? "Übergabe und offene Punkte" : "Standorte und Anlagen";
            if (previous != group) pages.Section(group);
            previous = group;
            pages.Text(line);
        }
        pages.Heading("Prüfsumme des Datenstands");
        pages.Text("SHA-256: " + report.SnapshotHash);
        pages.Finish();
        using var stream = new MemoryStream();
        pdf.Save(stream, false);
        return stream.ToArray();
    }
    public static byte[] Excel(GeneratedReport r, ReportSnapshot s)
    {
        using var wb = new XLWorkbook();
        void Sheet(string name, string[] headers, IEnumerable<object?[]> rows) { var sh = wb.AddWorksheet(name); for (var i = 0; i < headers.Length; i++) sh.Cell(1, i + 1).Value = headers[i]; var n = 2; foreach (var row in rows) { for (var i = 0; i < row.Length; i++) { var cell = sh.Cell(n, i + 1); switch (row[i]) { case null: break; case decimal d: cell.Value = (double)d; cell.Style.NumberFormat.Format = "0.######"; break; case int j: cell.Value = j; break; case bool b: cell.Value = b; break; default: cell.Value = row[i]!.ToString() ?? ""; break; } } n++; } sh.Range(1, 1, 1, headers.Length).Style.Font.Bold = true; sh.SheetView.FreezeRows(1); sh.Range(1, 1, Math.Max(1, n - 1), headers.Length).SetAutoFilter(); sh.Columns().AdjustToContents(10, 65); sh.Rows().Style.Alignment.Vertical = XLAlignmentVerticalValues.Top; }
        bool compare=!s.Analysis.Input.WithoutComparison;
        Sheet("Bericht", ["Merkmal", "Wert"], new List<object?[]> { new[] { "Kunde", s.Customer.Name }, new[] { "Kunden-ID", s.Customer.Number }, new[] { "Adresse", s.Customer.Address }, new[] { "Titel", s.Definition.Name }, new object?[] { "Version", r.Sequence }, new[] { "Status", r.Status }, new[] { "Berichts-ID", r.Id.ToString() }, new[] { "Erstellt UTC", r.CreatedAt.ToString("O") }, new[] { "Datenstand UTC", s.Analysis.AsOf.ToString("O") }, new[] { "SHA256 JSON", r.SnapshotHash }, new[] { "Quelle Bezugsgrößen", s.Analysis.Input.DenominatorSource }, new[] { "Berechnung", s.CalculationVersion }, new[] { "Von", s.Analysis.Current.From.ToString() }, new[] { "Bis einschließlich", s.Analysis.Current.To.ToString() }, new[] { "Vergleich von", s.Analysis.Reference.From.ToString() }, new[] { "Vergleich bis", s.Analysis.Reference.To.ToString() } }.Where(row=>compare || !row[0]!.ToString()!.StartsWith("Vergleich")));
        if (!compare) Sheet("Kennzahlen", ["Medium","Einheit","Richtung","Verbrauch","pro Tag","kWh/m²","kWh/h","kWh/Produktion"],
            s.Analysis.Comparisons.Select(x=>new object?[]{x.Medium,x.Unit,x.Direction,x.Current,x.CurrentPerDay,x.PerArea,x.PerHour,x.PerProductionUnit}));
        else Sheet("Vergleich", ["Medium", "Einheit", "Richtung", "Verbrauch", "Referenz", "Änderung %", "pro Tag", "Referenz pro Tag", "kWh/m²", "Referenz kWh/m²", "kWh/h", "Referenz kWh/h", "kWh/Produktion", "Referenz kWh/Produktion"], s.Analysis.Comparisons.Select(x => new object?[] { x.Medium, x.Unit, x.Direction, x.Current, x.Reference, x.ChangePercent, x.CurrentPerDay, x.ReferencePerDay, x.PerArea, x.ReferencePerArea, x.PerHour, x.ReferencePerHour, x.PerProductionUnit, x.ReferencePerProductionUnit }));
        var periods = new List<(string,AnalysisPeriod)> { ("Aktuell", s.Analysis.Current) };
        if (compare) periods.Add(("Referenz",s.Analysis.Reference));
        Sheet("Bilanz", ["Zeitraum", "Medium", "Einheit", "Richtung", "Vollverbrauch", "Bekannte Teilmenge", "Abdeckung", "Zeitanteilig", "Messstellen", "Tage"], periods.SelectMany(p => p.Item2.Groups.Select(g => new object?[] { p.Item1, g.Medium, g.Unit, g.Direction, g.Value, g.Available, g.Coverage, g.Estimated, g.Meters, g.Days })));
        Sheet("Monate", ["Zeitraum", "Monat", "Medium", "Einheit", "Richtung", "Vollverbrauch", "Teilmenge", "Abdeckung", "Zeitanteilig"], periods.SelectMany(p => p.Item2.Months.SelectMany(m => m.Groups.Select(g => new object?[] { p.Item1, m.Month, g.Medium, g.Unit, g.Direction, g.Value, g.Available, g.Coverage, g.Estimated }))));
        Sheet("Datenqualität", ["Zeitraum", "ID", "Messstelle", "Medium", "Einheit", "Abdeckung", "Letzte Ablesung UTC", "Fällig", "Intervall Tage", "Tagesgrenze", "Offene Prüfungen", "Gerätegrenzstände fehlen", "Hinweise", "Herkunft"], periods.SelectMany(p => p.Item2.Quality.Select(q => new object?[] { p.Item1, q.Number, q.Name, q.Medium, q.Unit, q.Coverage, q.LatestAt?.ToString("O"), q.Overdue, q.IntervalDays, q.DailyLimit, q.OpenChecks, q.IncompleteReplacements, string.Join("; ", q.Issues), string.Join("; ", q.Sources.Select(x => $"{x.Key}: {x.Value}")) })));
        if (s.Definition.IncludeReadings) foreach (var p in periods) Sheet("Rohdaten " + p.Item1, ["ID Ablesung", "ID Messstelle", "ID Gerätinstallation", "Datum UTC", "Zählerstand", "Faktor", "Herkunft", "Status", "Version", "Überlauf", "Registergrenze", "Geprüft", "Prüfvermerk", "Grenzwertprüfung nötig"], p.Item2.Readings.Select(x => new object?[] { x.Id, x.Meter, x.InstallationId, x.At.ToString("O"), x.Value, x.Factor, x.Source, x.Status, x.Version, x.IsRollover, x.RegisterLimit, x.Reviewed, x.ReviewNote, x.NeedsReview }));
        if (s.Definition.IncludeTheory) Sheet("Theorie Jahresannahme", ["Bereich", "Gebäude", "Komponente", "ID", "Medium", "Einheit", "Rolle", "Jahreswert", "Quelle", "Einsparannahme %"], s.Theory.SelectMany(b => b.Entries.Select(e => new object?[] { b.Name, e.Building, e.Name, e.Number, e.Medium, e.Unit, e.Role, e.Value, e.Source, e.SavingsPercent })));
        if (s.Definition.IncludeMeasures) Sheet("Maßnahmen", ["Komponente", "ID", "Annahme %", "Umgesetzt", "Vermerk", "Nachweisverzeichnis"], s.Measures.Select(m => new object?[] { m.Name, m.Number, m.SavingsPercent, m.Implemented, m.Notes, string.Join("; ", m.EvidenceNames) }));
        Sheet("Berechnete Intervalle", ["Zeitraum", "ID Messstelle", "Von UTC", "Bis UTC", "Verbrauch mit Faktor"], periods.SelectMany(p => p.Item2.Segments.Select(x => new object?[] {p.Item1,x.PointId,x.From.ToString("O"),x.To.ToString("O"),x.Value})));
        Sheet("Bilanzzuordnung", ["Zeitraum", "ID Messstelle", "Hauptzählung von UTC", "Hauptzählung bis UTC"], periods.SelectMany(p => p.Item2.RootPeriods.Select(x => new object?[] {p.Item1,x.PointId,x.From.ToString("O"),x.To.ToString("O")})));
        Sheet("Methodik", ["Thema", "Dokumentation"], new[] { new object?[] { "Berechnung", s.Analysis.Method }, new object?[] { "Unbekannt", "Leere numerische Zellen sind unbekannt. Echte Null bleibt 0." }, new object?[] { "Nachweise", "PDF-Nachweise als Dateinamenverzeichnis, nicht eingebettet." }, new object?[] { "Bezugsgrößen", System.Text.Json.JsonSerializer.Serialize(s.Analysis.Input, GeneratedReports.Json) }, new object?[] { "Archiv", "Datei aus eingefrorenem Datenstand. Korrekturen nur in neuen Berichtsversionen." } });
        using var stream = new MemoryStream(); wb.SaveAs(stream); return stream.ToArray();
    }
}
