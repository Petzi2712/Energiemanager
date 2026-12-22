using System.Globalization;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using static Energy.TechnicalAccess;
namespace Energy;

public static class ImprovementEndpoints
{
    public record Input(int Revision, Dictionary<string, string> Fields);
    static readonly string[] Numbers = "annual prior total output target price budget cost reference actual day night".Split();
    static readonly string[] Dates = "due done start end from to followDue".Split();
    static readonly HashSet<string> Keys = new(Numbers.Concat(Dates).Concat(
        "title site siteLabel point source use reason basis solution owner priority approval company evidence deviation review result decision followOwner csv state".Split()));

    static async Task Access(Guid customer, AppDbContext db, HttpContext c)
    {
        Admin(c);
        Require(await Security.AccessibleCustomers(db, c).AnyAsync(x => x.Id == customer), "Kunde nicht gefunden.", 404);
    }

    public static void Map(RouteGroupBuilder api)
    {
        var g = api.MapGroup("/improvements/{customer:guid}").RequireAuthorization();
        g.MapGet("/", async (Guid customer, AppDbContext db, HttpContext c) =>
        {
            await Access(customer, db, c);
            var sites = await db.Nodes.Where(x => x.CustomerId == customer && x.Kind == "Site" && x.IsActive)
                .Select(x => new { x.Id, x.Name, x.Number }).ToArrayAsync();
            var all = db.Improvements.Where(x => x.CustomerId == customer);
            var latest = await all.Where(x => !all.Any(y => y.Id == x.Id && y.Revision > x.Revision))
                .OrderByDescending(x => x.Saved).ToArrayAsync();
            return Results.Ok(new
            {
                sites,
                items = latest.Select(x =>
                {
                    var f = JsonSerializer.Deserialize<Dictionary<string, string>>(x.Payload)!;
                    return new { x.Id, x.Revision, x.Saved, title = f["title"], site = f["site"], state = f["state"], due = f.GetValueOrDefault("due") };
                })
            });
        });
        g.MapGet("/{id:guid}/{revision:int}", async (Guid customer, Guid id, int revision, AppDbContext db, HttpContext c) =>
        {
            await Access(customer, db, c);
            var row = await db.Improvements.FindAsync(customer, id, revision);
            return row == null ? Results.NotFound() : Results.Ok(row);
        });
        g.MapGet("/{id:guid}/{revision:int}/pdf", async (Guid customer, Guid id, int revision, AppDbContext db, HttpContext c) =>
        {
            await Access(customer, db, c);
            var row = await db.Improvements.FindAsync(customer, id, revision);
            if (row == null) return Results.NotFound();
            var name = await db.Customers.Where(x=>x.Id==customer).Select(x=>x.Name).SingleAsync();
            return Results.File(ReportFiles.ImprovementPdf(row,name, await db.Branding.Select(b=>b.Logo).SingleAsync()),"application/pdf",$"Massnahme-{id}-v{revision}.pdf");
        });
        g.MapPost("/{id:guid}", Save);
    }

    static async Task<IResult> Save(Guid customer, Guid id, Input input, AppDbContext db, HttpContext c)
    {
        await Access(customer, db, c);
        var f = input.Fields ?? throw new TechnicalFault(400, "Angaben fehlen.");
        Require(id != Guid.Empty && f.All(p => Keys.Contains(p.Key) && p.Value != null && p.Value.Length <= (p.Key == "csv" ? 2000000 : 2000) && !p.Value.Contains('\0')), "Ungültige oder zu lange Angaben.");
        string V(string key) => f.GetValueOrDefault(key, "").Trim();
        void Need(string keys, string message) => Require(keys.Split().All(k => V(k) != ""), message);
        Need("title site state", "Bitte Titel und Standort auswählen.");
        Require(Guid.TryParse(V("site"), out var site), "Standort prüfen.");
        var location = await db.Nodes.SingleOrDefaultAsync(n => n.CustomerId == customer && n.Id == site && n.Kind == "Site" && n.IsActive)
            ?? throw new TechnicalFault(400, "Aktiven Standort wählen.");
        f["site"] = site.ToString();
        f["siteLabel"] = location.Number + " · " + location.Name;
        Require(V("title").Length <= 160, "Titel auf 160 Zeichen kürzen.");
        Require(V("use") is "" or "Ja" or "Nein" or "Noch offen", "Einstufung prüfen.");
        Require(V("result") is "" or "Belegt" or "Nicht bestätigt" or "Offen", "Prüfergebnis prüfen.");
        Require(V("result") != "Belegt" || V("state") == "Bewertet", "Für einen Wirkungsnachweis bitte Status Bewertet wählen und die Prüfung abschließen.");
        foreach (var k in Numbers.Where(k => V(k) != ""))
            Require(decimal.TryParse(V(k), NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var number) && number >= 0 && number <= 1000000000000m, "Zahlen bitte positiv oder null angeben.");
        foreach (var k in Dates.Where(k => V(k) != ""))
            Require(DateOnly.TryParseExact(V(k), "yyyy-MM-dd", out _), "Datum prüfen.");
        Require(V("state") is "Entwurf" or "Geplant" or "Umgesetzt" or "Bewertet", "Status prüfen.");
        if (V("state") != "Entwurf")
            Need("point source solution target owner due", "Für die Planung fehlen Messpunkt, Quelle, Lösung, Ziel, Zuständigkeit oder Termin.");
        if (V("state") is "Umgesetzt" or "Bewertet")
            Need("approval done evidence", "Bitte Freigabe, Umsetzungstag und Nachweis ergänzen.");
        if (V("state") == "Bewertet")
        {
            Need("basis start end from to reference actual review result decision", "Bitte Bezugsbasis, Zeiträume, beide Messgrößen, Bewertung, Ergebnis und Entscheidung ergänzen.");
            Require(string.CompareOrdinal(V("start"), V("end")) <= 0 && string.CompareOrdinal(V("end"), V("done")) < 0 &&
                string.CompareOrdinal(V("done"), V("from")) <= 0 && string.CompareOrdinal(V("from"), V("to")) <= 0 &&
                string.CompareOrdinal(V("to"), DateTime.UtcNow.ToString("yyyy-MM-dd")) <= 0, "Referenz vor Umsetzung und abgeschlossenen Prüfzeitraum wählen.");
            Require(V("result") is "Belegt" or "Nicht bestätigt" or "Offen", "Prüfergebnis auswählen.");
            if (V("result") == "Belegt")
                Require(decimal.Parse(V("reference"), CultureInfo.InvariantCulture) > decimal.Parse(V("actual"), CultureInfo.InvariantCulture), "Keine positive Einsparung gegenüber der Bezugsbasis.");
        }
        if (f.ContainsKey("csv"))
        {
            f["csv"] = V("csv");
            if (f["csv"] != "") ValidateIntervals(f["csv"], V("result") == "Belegt");
        }
        var latest = await db.Improvements.Where(x => x.CustomerId == customer && x.Id == id).MaxAsync(x => (int?)x.Revision) ?? 0;
        Require(latest == input.Revision, "Inzwischen geändert. Bitte neu laden und Eingaben abgleichen.", 409);
        var row = new Improvement { CustomerId = customer, Id = id, Revision = latest + 1, Saved = DateTimeOffset.UtcNow, Editor = c.Current().Name, Payload = JsonSerializer.Serialize(f) };
        db.Improvements.Add(row);
        Security.Audit(db, c, "Maßnahme.Gespeichert", id.ToString(), customer, $"Version {row.Revision}");
        await db.SaveChangesAsync();
        return Results.Ok(row);
    }

    static void ValidateIntervals(string csv, bool verified)
    {
        DateTimeOffset? previous = null;
        foreach (var line in csv.Split('\n'))
        {
            var p = line.Split(';');
            Require(System.Text.RegularExpressions.Regex.IsMatch(line, @"^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}[+-][0-9]{2}:[0-9]{2}(;[0-9]{1,12}(\.[0-9]{1,8})?){2}$"), "CSV-Format prüfen.");
            Require(p.Length == 3 && DateTimeOffset.TryParseExact(p[0], "yyyy-MM-dd'T'HH:mmzzz", CultureInfo.InvariantCulture, DateTimeStyles.None, out _), "CSV-Format prüfen.");
            var at = DateTimeOffset.ParseExact(p[0], "yyyy-MM-dd'T'HH:mmzzz", CultureInfo.InvariantCulture);
            Require(at.Minute % 15 == 0 && (previous == null || at > previous) && p.Skip(1).All(s => decimal.TryParse(s, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var v) && v >= 0), "Viertelstunden, Reihenfolge und Werte prüfen.");
            Require(!verified || previous == null || at - previous.Value == TimeSpan.FromMinutes(15), "Die Messreihe hat Lücken. Wirkung offenlassen oder vollständige Daten ergänzen.");
            previous = at;
        }
    }
}
