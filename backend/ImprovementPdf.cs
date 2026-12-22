using System.Globalization;
using System.Text.Json;
using PdfSharp.Fonts;
using PdfSharp.Pdf;

namespace Energy;

public static partial class ReportFiles
{
    public static byte[] ImprovementPdf(Improvement row, string customer, byte[]? logo = null)
    {
        lock (FontLock) { GlobalFontSettings.FontResolver ??= new ReportFontResolver(); }
        var fields = JsonSerializer.Deserialize<Dictionary<string,string>>(row.Payload)!;
        string Read(string k) => fields.GetValueOrDefault(k,"").Trim();
        decimal? Number(string key) => decimal.TryParse(Read(key),NumberStyles.AllowDecimalPoint,CultureInfo.InvariantCulture,out var n) ? n : null;
        string Display(string key)
        {
            if (DateOnly.TryParseExact(Read(key),"yyyy-MM-dd",out var date)) return date.ToString("dd.MM.yyyy");
            return Read(key);
        }
        using var pdf = new PdfDocument();
        pdf.Info.Title = Read("title");
        pdf.Info.Author = "sysDATIQ";
        using var p = new Pages(pdf,new GeneratedReport { Sequence=row.Revision, Status=Read("state") },row.Saved,"Maßnahmenblatt · PDCA",logo);
        p.Title(Read("title"));
        p.Heading(customer + " · " + Read("siteLabel"));
        p.Note($"Bearbeitung · {row.Editor}   /   Maßnahme {row.Id}");
        var delta = Number("reference") - Number("actual");
        string Amount(decimal? n,string unit) => n.HasValue ? N(n)+" "+unit : "–";
        decimal? Ratio(decimal? n, decimal? d)
        {
            if (d is null or <= 0 || !n.HasValue) return null;
            try { return n / d; }
            catch (OverflowException) { return null; }
        }
        void Block(string title, params (string Label,string Value)[] rows)
        {
            p.Section(title, title.StartsWith("Prüfen"));
            p.Table(["Prüfpunkt","Dokumentierter Stand"],[175,336],
                rows.Select(r=>new[]{r.Label,string.IsNullOrEmpty(r.Value) ? "–" : r.Value}));
        }
        Block("Planen · Energieeinsatz und Ziel",
            ("Anlage oder Messpunkt",Read("point")),("Quelle und Bezugsjahr",Read("source")),
            ("Jahresverbrauch",Amount(Number("annual"),"kWh")),("Vorjahr",Amount(Number("prior"),"kWh")),
            ("Standort gesamt",Amount(Number("total"),"kWh/Jahr")),
            ("Anteil am Standort",Amount(Ratio(Number("annual")*100,Number("total")),"%")),
            ("Produktion",Amount(Number("output"),"kg/Jahr")),
            ("Energiekennzahl (EnPI)",Amount(Ratio(Number("annual"),Number("output")),"kWh/kg")),
            ("Wesentlicher Einsatz",Read("use")),("Begründung",Read("reason")),
            ("Ausgangsbasis",Read("basis")),("Ziel",Amount(Number("target"),"kWh/Jahr")),
            ("Arbeitspreis",Amount(Number("price"),"€/kWh")),
            ("Prognose",Amount(Number("target")*Number("price"),"€/Jahr")));
        Block("Umsetzen · Verantwortung und Nachweis",
            ("Lösung",Read("solution")),("Tagsoll",Amount(Number("day"),"bar")),
            ("Nacht und Wochenende",Amount(Number("night"),"bar")),("Priorität",Read("priority")),
            ("Verantwortlich",Read("owner")),("Zieltermin",Display("due")),("Freigabe",Read("approval")),
            ("Firma",Read("company")),("Budget",Amount(Number("budget"),"€")),
            ("Kosten",Amount(Number("cost"),"€")),("Umsetzung",Display("done")),
            ("Nachweis",Read("evidence")),("Abweichungen",Read("deviation")));
        Block("Prüfen · Wirkung im Prüfzeitraum",
            ("Referenz von / bis",Display("start")+" – "+Display("end")),
            ("Prüfung von / bis",Display("from")+" – "+Display("to")),
            ("Erwartet ohne Maßnahme",Amount(Number("reference"),"kWh")),
            ("Gemessen",Amount(Number("actual"),"kWh")),
            ("Differenz",Amount(delta,"kWh")),("Relative Einsparung",Amount(Ratio(delta*100,Number("reference")),"%")),
            ("Kostenwirkung",Amount(delta*Number("price"),"€")),("Einflüsse",Read("review")),
            ("Prüfurteil",Read("state")=="Bewertet" ? Read("result") : "Offen"));
        p.Note("Differenz = Erwartung minus Messung. Negative Werte bedeuten Mehrverbrauch. Keine Hochrechnung auf ein Jahr. Das Prüfurteil stammt aus der gespeicherten Bewertung.");
        Block("Handeln · Managementbewertung",("Entscheidung",Read("decision")),
            ("Folgeverantwortung",Read("followOwner")),("Wiedervorlage",Display("followDue")));
        p.Note("Ein Strich bedeutet fehlende Angaben oder eine nicht berechenbare Kennzahl.");
        p.Finish();
        using var stream = new MemoryStream();
        pdf.Save(stream,false);
        return stream.ToArray();
    }
}
