using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using static Energy.TechnicalAccess;
namespace Energy;

public static class IntakeEndpoints
{
    public record Draft(int Version, Guid Operation, int Step, Dictionary<string, string> Answers, string Action = "save", string? Check = null);
    public record InternalTask(Guid Id, string Text, string Owner, DateOnly? Due, bool Done);
    static InternalTask[] ReadTasks(Dictionary<string, string> answers)
    {
        try
        {
            var tasks = JsonSerializer.Deserialize<InternalTask[]>(answers.GetValueOrDefault("tasks", "[]"), GeneratedReports.Json);
            Require(tasks is { Length: <= 100 } && tasks.All(t => t != null && t.Id != Guid.Empty && !string.IsNullOrWhiteSpace(t.Text) && t.Text.Length <= 500 && !string.IsNullOrWhiteSpace(t.Owner) && t.Owner.Length <= 160)
                && tasks.DistinctBy(t => t.Id).Count() == tasks.Length, "Aufgaben, Zuständigkeit und Fälligkeit prüfen.");
            return tasks!;
        }
        catch (JsonException) { throw new TechnicalFault(400, "Ungültige Aufgaben."); }
    }
    public record Issue(int Step, string Key, string Message, bool Blocking = false);
    static readonly HashSet<string> Fields = new(("tasks taskOwner siteKey buildingKey assetKey meterKey goal owner date pause site siteNo siteName zone address hours buildingNo buildingName area usage areaSource " +
        "supplier medium unit reference from to amount currency net gross document verified invoiceId revision " +
        "location pointNo pointName parent meterMedium meterUnit direction serial factor resolution decimals start initial feed interval history " +
        "template building assetNo assetName category watts count duration load annual source pv reader next task due handover").Split(' '));
    static async Task<Customer> CustomerFor(AppDbContext db, HttpContext c, Guid id)
    {
        Admin(c);
        return await Security.AccessibleCustomers(db, c).SingleOrDefaultAsync(x => x.Id == id) ?? throw new TechnicalFault(404, "Kunde nicht gefunden.");
    }
    static async Task<Intake> Load(AppDbContext db, Guid id) =>
        await db.Intakes.FindAsync(id) ?? new Intake { CustomerId = id };
    static object View(Intake i) => new { i.Version, i.Step, i.Status, i.Saved, i.Editor, i.ReportId, answers = JsonSerializer.Deserialize<Dictionary<string, string>>(i.Answers) };
    public static void Map(RouteGroupBuilder api)
    {
        var g = api.MapGroup("/intakes/{id:guid}").RequireAuthorization();
        g.MapGet("/", async (Guid id, AppDbContext db, HttpContext c) =>
        {
            var customer = await CustomerFor(db, c, id);
            var row = await Load(db, id);
            if (row.Status == "Für Pilot freigegeben" && row.ReleasedCheck != (await Review(db, customer, row)).Check)
                row.Status = "Zur Prüfung";
            return Results.Ok(View(row));
        });
        g.MapGet("/check", async (Guid id, AppDbContext db, HttpContext c) =>
        {
            var customer = await CustomerFor(db, c, id);
            return Results.Ok(await Review(db, customer, await Load(db, id)));
        });
        g.MapPut("/", Save);
        g.MapGet("/invoices", async (Guid id, AppDbContext db, HttpContext c) =>
        {
            await CustomerFor(db, c, id);
            return Results.Ok(await db.Invoices.Where(x => x.CustomerId == id).OrderByDescending(x => x.Revision).ToListAsync());
        });
        g.MapPost("/invoices", async (Guid id, Invoice input, AppDbContext db, HttpContext c) =>
        {
            await CustomerFor(db, c, id);
            Require(input.Id != Guid.Empty && input.From != default && input.To >= input.From && input.Amount >= 0 && input.Net is not < 0 && input.Gross is not < 0 &&
                input.Currency is { Length: 3 } && input.Currency.All(char.IsAsciiLetterUpper) &&
                !string.IsNullOrWhiteSpace(input.Supplier) && input.Supplier.Length <= 200 && !string.IsNullOrWhiteSpace(input.Reference) && input.Reference.Length <= 120 &&
                input.Medium != null && MeterService.Media.TryGetValue(input.Medium, out var units) && units.Contains(input.Unit), "Lieferant, Referenz, Zeitraum, Währung, Menge und Einheit prüfen.");
            Require(await db.Nodes.AnyAsync(n => n.CustomerId == id && n.Id == input.SiteId && n.Kind == "Site") &&
                (!input.DocumentId.HasValue || await db.Documents.AnyAsync(d => d.CustomerId == id && d.NodeId == input.SiteId && d.Id == input.DocumentId)), "Standort oder Beleg ungültig.");
            foreach (var value in new[] { input.Amount, input.Net, input.Gross }.OfType<decimal>())
                Require(value < 1000000000000000000m && decimal.Round(value, 6) == value, "Maximal 18 Vor- und sechs Nachkommastellen.");
            input.CustomerId = id;
            var prior = await db.Invoices.Where(x => x.Id == input.Id && x.CustomerId == id).OrderByDescending(x => x.Revision).FirstOrDefaultAsync();
            if (prior != null && prior == input) return Results.Ok(prior);
            Require(input.Revision == (prior?.Revision ?? 0) + 1, "Beleg wurde geändert. Bitte neu laden.", 409);
            db.Invoices.Add(input);
            Security.Audit(db, c, "Versorgerbeleg.Erfasst", input.Id.ToString(), id);
            await db.SaveChangesAsync();
            return Results.Ok(input);
        });
        g.MapPost("/invite/{userId:guid}", async (Guid id, Guid userId, AppDbContext db, HttpContext c, IConfiguration cfg) =>
        {
            var customer = await CustomerFor(db, c, id);
            Require(customer.Access != "Nur Aufnahme" && customer.IsActive, "Zuerst Pilot freigeben.");
            await using var tx = await db.Database.BeginTransactionAsync();
            // Parallele Klicks für dieselbe Einladung bis zum Versand serialisieren.
            await db.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtextextended({userId.ToString()}, 0))");
            var user = await db.Users.SingleOrDefaultAsync(x => x.Id == userId && x.IsActive && x.Role != Roles.Admin && x.MustChangePassword && x.Memberships.Any(m => m.CustomerId == id));
            Require(user != null, "Kein ausstehender Zugang.", 404);
            if (await db.PasswordResets.AnyAsync(x => x.UserId == userId && !x.Used && x.ExpiresAt > DateTimeOffset.UtcNow))
                return Results.Ok(new { message = "Ein gültiger Link wurde bereits versendet." });
            var token = Security.NewToken();
            db.PasswordResets.Add(new PasswordReset { UserId = userId, TokenHash = Security.HashToken(token), ExpiresAt = DateTimeOffset.UtcNow.AddMinutes(30) });
            Security.Audit(db, c, "Pilot.Einladung", userId.ToString(), id);
            await db.SaveChangesAsync();
            await Security.SendReset(cfg, user!, token, true);
            await tx.CommitAsync();
            return Results.Ok(new { message = "Aktivierungslink an Mailpit gesendet. 30 Minuten gültig." });
        });
    }

    static async Task<IResult> Save(Guid id, Draft input, AppDbContext db, HttpContext c)
    {
        await using var tx = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
        var customer = await CustomerFor(db, c, id);
        var i = await Load(db, id);
        Require(input.Operation != Guid.Empty && input.Step is >= 0 and <= 7 && input.Action is "save" or "pause" or "release" &&
            input.Answers != null && input.Answers.All(a => Fields.Contains(a.Key) && a.Value != null && a.Value.Length <= (a.Key == "tasks" ? 90000 : 500) && !a.Value.Contains('\0')), "Ungültige Aufnahmefelder.");
        ReadTasks(input.Answers!);
        if (i.Operation == input.Operation)
        {
            Require(i.Answers == JsonSerializer.Serialize(input.Answers) && i.Step == input.Step, "Vorgang bereits verarbeitet.", 409);
            return Results.Ok(View(i));
        }
        Require(i.Version == input.Version, "Anderer Bearbeiter hat gespeichert. Bitte neu laden.", 409);
        if (i.Version == 0) db.Intakes.Add(i);
        var answers = JsonSerializer.Serialize(input.Answers);
        var changed = i.Answers != answers;
        i.Answers = answers;
        i.Step = input.Step;
        i.Operation = input.Operation;
        i.Editor = c.Current().Name;
        // PostgreSQL speichert Zeitstempel mit Mikrosekundenpräzision.
        var now = DateTimeOffset.UtcNow;
        i.Saved = now.AddTicks(-(now.Ticks % 10));
        i.Version++;
        if (i.Status == "Für Pilot freigegeben" && i.ReleasedCheck != (await Review(db, customer, i)).Check) i.Status = "Zur Prüfung";
        if (changed || i.Status != "Für Pilot freigegeben") i.Status = i.Step >= 6 ? "Zur Prüfung" : "In Bearbeitung";
        if (input.Action == "pause") i.Status = "Pausiert";
        if (input.Action == "release")
        {
            Require(input.Step == 7 && !changed, "Vor Freigabe den aktuellen Stand speichern und prüfen.");
            var review = await Review(db, customer, i);
            Require(review.Check == input.Check, "Daten geändert. Bitte erneut prüfen.", 409);
            Require(!review.Issues.Any(x => x.Blocking), "Pflichtangaben fehlen.");
            i.NextReading = DateOnly.ParseExact(input.Answers!["next"], "yyyy-MM-dd");
            i.ReleasedCheck = review.Check; i.Status = "Für Pilot freigegeben";
            if (customer.Access == "Nur Aufnahme") { customer.Access = "Pilot freigegeben"; customer.Version++; }
            var date = DateOnly.FromDateTime(i.Saved.UtcDateTime);
            if (!await db.ReportDefinitions.IgnoreQueryFilters().AnyAsync(d=>d.Id==i.DefinitionId)) db.ReportDefinitions.Add(new ReportDefinition { Id = i.DefinitionId, CustomerId = id, Name = "Standortaufnahme", From = date, To = date, Excel = false, DeletedAt = i.Saved });
            var report = new GeneratedReport
            {
                DefinitionId = i.DefinitionId,
                CustomerId = id,
                Name = "Standortaufnahme",
                Status = "Freigegeben",
                CreatedBy = i.Editor,
                RequiredSites = await db.Nodes.Where(n => n.Kind == "Site" && n.CustomerId == id).Select(n => n.Id).ToArrayAsync(),
                Sequence = 1 + (await db.GeneratedReports.Where(x => x.DefinitionId == i.DefinitionId).MaxAsync(x => (int?)x.Sequence) ?? 0),
                SnapshotJson = JsonSerializer.Serialize(new { review.Lines, issues = review.Issues.Where(x => x.Key != "task" && !x.Key.StartsWith("internal-")), i.Saved, i.Editor }, GeneratedReports.Json)
            };
            report.SnapshotHash = GeneratedReports.Hash(Encoding.UTF8.GetBytes(report.SnapshotJson));
            report.Pdf = ReportFiles.IntakePdf(report, review.Lines, await db.Branding.Select(b=>b.Logo).SingleAsync());
            db.GeneratedReports.Add(report);
            i.ReportId = report.Id;
            Security.Audit(db, c, "Pilot.Freigegeben", report.Id.ToString(), id, JsonSerializer.Serialize(review.Rights));
        }
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        return Results.Ok(View(i));
    }

    record Result(List<Issue> Issues, List<string> Lines, Guid[] Sites, List<string> Rights, string Check);
    static async Task<Result> Review(AppDbContext db, Customer customer, Intake intake)
    {
        var id = customer.Id;
        var a = JsonSerializer.Deserialize<Dictionary<string, string>>(intake.Answers)!;
        string Read(string key) => a.GetValueOrDefault(key, "").Trim();
        List<Issue> issues = [];
        List<string> lines = [$"{customer.Number} · {customer.Name} · {customer.Address}", $"Aufnahme {Read("date")} · {Read("goal")} · Betreuung: {Read("owner")}"];
        if (!customer.IsActive || Read("owner") == "" || Read("goal") == "" || !DateOnly.TryParseExact(Read("date"), "yyyy-MM-dd", out _))
            issues.Add(new(0, "owner", "Aktiven Kunden, Ziel, Datum und Betreuung prüfen", true));
        var nodes = await db.Nodes.Where(x => x.CustomerId == id && x.IsActive).OrderBy(x => x.Number).ToListAsync();
        var sites = nodes.Where(n => n.Kind == "Site").Select(n => n.Id).ToArray();
        if (sites.Length == 0) issues.Add(new(1, "zone", "Standort mit Zeitzone anlegen", true));
        foreach (var n in nodes)
        {
            var parent = nodes.Find(x => x.Id == n.ParentId);
            lines.Add($"{parent?.Name} / {n.Number} · {n.Name} · {n.Usage} {n.Address} {(n.Kind == "Site" ? n.TimeZone : "")} {n.OperatingHours}");
            if (n.Kind == "Building" && n.UsableArea != null) lines.Add($"Fläche: {n.UsableArea} m² · Quelle: {n.Notes}");
            if (n.Kind == "Building" && n.UsableArea == null) issues.Add(new(1, n.Id.ToString(), n.Name + ": Fläche klären"));
            if (n.Kind == "ConsumerAsset")
                lines.Add($"Jahresannahme: {n.AnnualEnergyValue?.ToString() ?? (n.AnnualHours > 0 ? (n.Quantity * (n.SystemPowerW ?? n.RatedPowerW) * n.AnnualHours * n.LoadFactor / 1000).ToString() : "unbekannt")} {n.AnnualEnergyUnit} · {n.Notes}");
        }
        if (Read("pv") is "Unbekannt" or "Später ergänzen") issues.Add(new(4, "pv", "Erzeugungsanlage klären"));
        if (Read("assetName") != "") issues.Add(new(4, "duration", Read("assetName") + (Read("duration") == "" && Read("annual") == "" ? ": Nutzungsdauer klären" : ": Verbraucherentwurf prüfen")));
        if (Read("buildingName") != "") issues.Add(new(1, "buildingName", Read("buildingName") + ": Gebäudeentwurf prüfen"));
        if (Read("reference") != "") issues.Add(new(2, "reference", Read("reference") + ": Belegentwurf prüfen"));
        if (Read("pointName") != "" || Read("serial") != "" || Read("pointNo") != "") issues.Add(new(3, "factor", "Offenen Zählerentwurf prüfen und übernehmen."));
        var files = await db.Documents.Where(d => d.CustomerId == id && d.NodeId != null).OrderBy(d => d.Id).Select(d => new { d.Id, d.NodeId, d.Name }).ToListAsync();
        foreach (var file in files) lines.Add($"Quelle: {nodes.Find(n => n.Id == file.NodeId)?.Name} · {file.Name}");
        var invoices = await db.Invoices.Where(x => x.CustomerId == id).OrderByDescending(x => x.Revision).ThenBy(x => x.Id).ToListAsync();
        foreach (var b in invoices.DistinctBy(x => x.Id))
            lines.Add($"Versorgerbeleg {nodes.Find(x => x.Id == b.SiteId)?.Name} · {b.Supplier} {b.Reference} · {files.Find(f => f.Id == b.DocumentId)?.Name} v{b.Revision} · {b.From} – {b.To} · {b.Medium} {b.Amount} {b.Unit} · {(b.Verified ? "geprüft" : "ungeprüft")}");
        if (invoices.Count == 0) issues.Add(new(2, "supplier", "Versorgerbelege klären"));
        foreach (var invoice in invoices.DistinctBy(x => x.Id))
            if (!invoice.Verified || invoice.DocumentId == null) issues.Add(new(2, "invoice-" + invoice.Id, invoice.Reference + ": Quelldokument und Prüfung ergänzen"));
        var meters = await (from p in db.Points
                            join m in db.Assignments on p.Id equals m.PointId
                            join i in db.Installations on p.Id equals i.PointId
                            join d in db.Devices on i.DeviceId equals d.Id
                            where p.CustomerId == id && p.IsActive && m.ValidTo == null && i.ValidTo == null && sites.Contains(m.SiteId) && i.Factor > 0 && d.Number != ""
                            orderby p.Number
                            select new { p, m, i, d }).ToListAsync();
        var ready = false;
        foreach (var x in meters)
        {
            var readings = await db.Readings.Where(r => r.InstallationId == x.i.Id && r.At >= x.i.ValidFrom && r.At >= x.m.ValidFrom && r.At <= DateTimeOffset.UtcNow && r.Status == "Gültig").OrderByDescending(r => r.At).Take(2).ToListAsync();
            var last = readings.FirstOrDefault();
            ready |= last != null;
            lines.Add($"Messstelle {x.p.Number} · {x.p.Name} / {nodes.Find(n => n.Id == x.m.NodeId)?.Name} · {x.p.Medium} · {(x.m.ParentPointId == null ? "Hauptzähler" : "Unterzähler von " + meters.Find(y => y.p.Id == x.m.ParentPointId)?.p.Number)} · Gerät {x.d.Number} × {x.i.Factor} · Stand {last?.Value.ToString() ?? "unbekannt"} {x.p.Unit} {last?.At:u} {last?.Source}");
            if (readings.Count < 2) issues.Add(new(3, x.p.Id.ToString(), x.p.Name + (last == null ? ": erste Ablesung fehlt" : ": zweite geeignete Ablesung für Verbrauch nötig")));
        }
        if (!ready) issues.Add(new(3, "initial", "Aktive Messstelle mit gültiger Erstablesung erforderlich", true));
        List<string> rights = [];
        var users = await db.Users.Where(u => u.Role != Roles.Admin && u.IsActive && u.Memberships.Any(m => m.CustomerId == id)).OrderBy(u => u.Email).ToListAsync();
        foreach (var u in users)
        {
            var scope = await db.SiteScopes.FindAsync(u.Id, id);
            var allowed = await db.SitePermissions.Where(p => p.UserId == u.Id && sites.Contains(p.SiteId)).Select(p => p.SiteId).ToListAsync();
            if (customer.Access != "Bestandszugang" && (scope == null || scope.Restricted && allowed.Count == 0)) issues.Add(new(5, "reader", "Standortrechte für " + u.Name + " dokumentieren", true));
            rights.Add($"{u.Email} · {u.Role} · " + (scope?.Restricted == true ? string.Join(", ", nodes.Where(n => allowed.Contains(n.Id)).Select(n => n.Name)) : "Alle Standorte"));
        }
        if (Read("reader") == "" || !DateOnly.TryParseExact(Read("next"), "yyyy-MM-dd", out var next) || next < DateOnly.FromDateTime(DateTime.UtcNow))
            issues.Add(new(5, "next", "Verantwortlichen und nächsten Ablesetermin festlegen", true));
        if (Read("handover") == "") issues.Add(new(7, "handover", "Gemeinsam geprüften Umfang dokumentieren", true));

        lines.Add($"Übergabe: {Read("handover")} · Nächste Ablesung: {Read("next")} · {Read("reader")}");
        lines.AddRange(issues.Select(x => "Offen: " + x.Message + " · " + Read("owner")));
        if (Read("task") != "") issues.Add(new(6, "task", Read("task") + " · " + Read("due")));
        foreach (var task in ReadTasks(a).Where(t => !t.Done))
            issues.Add(new(6, "internal-" + task.Id, $"{task.Text} · {task.Owner} · {task.Due:dd.MM.yyyy}"));
        var hash = GeneratedReports.Hash(JsonSerializer.SerializeToUtf8Bytes(new { lines, rights, sites, issues, customer.Name, customer.Number, customer.IsActive, nodes = nodes.Select(n => new { n.Id, n.Version }), meters = meters.Select(m => new { m.p.Id, m.p.Version, m.i.DeviceId }), invoices }));
        return new(issues, lines, sites, rights, hash);
    }
}
