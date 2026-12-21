using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Npgsql;
namespace Energy;

public static class Pilot
{
    public static bool Enabled(IConfiguration cfg) => cfg["App:Profile"] is "Pilot" or "Nas";
    public static async Task Initialize(AppDbContext db, IConfiguration cfg, IPasswordHasher<AppUser> hasher)
    {
        if (cfg["App:Profile"] is not (null or "Demo" or "Pilot" or "Nas"))
            throw new InvalidOperationException("Unbekanntes lokales Profil.");
        var marker = Nas.Enabled(cfg) ? "Nas.Initialisiert" : "Pilot.Initialisiert";
        if (!Enabled(cfg))
        {
            if (await db.Audit.AnyAsync(x => x.Action == "Pilot.Initialisiert" || x.Action == "Nas.Initialisiert")) throw new InvalidOperationException("Pilotbestand darf nicht im Demoprofil starten.");
            if (cfg.GetValue("App:SeedDemo", false)) await Seed.Run(db, hasher);
            return;
        }
        var cs = new NpgsqlConnectionStringBuilder(cfg.GetConnectionString("Database"));
        if (cfg.GetValue("App:SeedDemo", false) || cs.Password is not { Length: >= 20 } || cs.Password == "local-development-only" ||
            cs.Username == "sysdatiq" || !Nas.Enabled(cfg) && (cfg["Smtp:Host"] != "mail" ||
            !Uri.TryCreate(cfg["App:BaseUrl"], UriKind.Absolute, out var url) || !url.IsLoopback))
            throw new InvalidOperationException("Pilot benötigt eigene DB-Zugangsdaten, lokale URL, Mailpit und deaktivierte Demodaten.");
        if (await db.Users.AnyAsync())
        {
            if (!await db.Audit.AnyAsync(x => x.Action == marker))
                throw new InvalidOperationException("Separates leeres Pilotprojekt erforderlich.");
            return;
        }
        var email = cfg["App:AdminEmail"]?.Trim();
        var password = cfg["App:AdminPassword"] ?? "";
        if (!System.Net.Mail.MailAddress.TryCreate(email, out _) || !Security.PasswordValid(password) || password == "Start_Energie")
            throw new InvalidOperationException("Individuelle E-Mail und Initialpasswort erforderlich.");
        var admin = new AppUser { Email = email!, NormalizedEmail = email!.ToUpperInvariant(), Role = Roles.Admin, Name = "Pilotadministration" };
        admin.PasswordHash = hasher.HashPassword(admin, password);
        db.Users.Add(admin);
        db.Audit.Add(new AuditEvent { Action = marker, Actor = admin.Email });
        await db.SaveChangesAsync();
    }
}
