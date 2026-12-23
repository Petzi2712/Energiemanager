using Microsoft.EntityFrameworkCore;
using static Energy.TechnicalAccess;

namespace Energy;

public static class AuditEndpoints
{
    public record Filter(Guid? CustomerId, int? Limit, int? Page, long? Snapshot, string? Search,
        string? Action, string? Result, DateTimeOffset? From, DateTimeOffset? Until, bool? HideReads);

    public static void Map(RouteGroupBuilder api)
    {
        api.MapGet("/audit", async (AppDbContext db, HttpContext c, [AsParameters] Filter filter) =>
        {
            if (!c.IsAdmin()) return Results.Forbid();
            var ids = await Security.AccessibleCustomers(db, c).Select(x => x.Id).ToListAsync();
            if (filter.CustomerId.HasValue && !ids.Contains(filter.CustomerId.Value)) return Results.NotFound();
            var scope = db.Audit.AsNoTracking().Where(x => x.CustomerId == null || ids.Contains(x.CustomerId.Value));
            if (filter.CustomerId.HasValue) scope = scope.Where(x => x.CustomerId == filter.CustomerId);
            Require(filter.Page is null or >= 1 and <= 1000000 && filter.Search?.Length is null or <= 200,
                "Seitenzahl oder Suchbegriff prüfen.");
            Require(filter.From == null || filter.Until == null || filter.From < filter.Until,
                "Das Enddatum darf nicht vor dem Anfang liegen.");
            // Freeze the upper boundary so the read log cannot push results onto the next page.
            var snapshot = filter.Snapshot ?? await scope.MaxAsync(x => (long?)x.Id) ?? 0;
            scope = scope.Where(x => x.Id <= snapshot);
            var q = scope;
            if (filter.From is { } from) q = q.Where(x => x.At >= from.ToUniversalTime());
            if (filter.Until is { } until) q = q.Where(x => x.At < until.ToUniversalTime());
            if (filter.Action is { Length: > 0 } action) q = q.Where(x => x.Action == action);
            if (filter.Result is { Length: > 0 } result) q = q.Where(x => x.Result == result);
            if (filter.HideReads == true) q = q.Where(x => x.Action != "Audit.Gelesen");
            if (!string.IsNullOrWhiteSpace(filter.Search))
            {
                var term = filter.Search.Trim().ToLowerInvariant();
                q = q.Where(x => x.Actor.ToLower().Contains(term) || x.Action.ToLower().Contains(term)
                    || x.Target.ToLower().Contains(term) || x.Details.ToLower().Contains(term)
                    || x.CorrelationId.ToLower().Contains(term) || x.Result.ToLower().Contains(term));
            }
            var limit = Math.Clamp(filter.Limit ?? 100, 1, 200);
            var rows = await q.OrderByDescending(x => x.At).ThenByDescending(x => x.Id)
                .Skip(((filter.Page ?? 1)-1)*limit).Take(limit).ToListAsync();
            Security.Audit(db, c, "Audit.Gelesen", filter.CustomerId?.ToString() ?? "Übersicht", filter.CustomerId);
            await db.SaveChangesAsync();
            if (!filter.Page.HasValue) return Results.Ok(rows);
            return Results.Ok(new {
                rows, snapshot, total = await q.CountAsync(),
                actions = await scope.Select(x => x.Action).Distinct().OrderBy(x => x).ToListAsync(),
                results = await scope.Select(x => x.Result).Distinct().OrderBy(x => x).ToListAsync()
            });
        }).RequireAuthorization();
    }
}
