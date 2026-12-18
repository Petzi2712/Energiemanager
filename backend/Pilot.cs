using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Npgsql;
namespace Energy;

public static class Pilot
{
    public static bool Enabled(IConfiguration cfg) => cfg["App:Profile"] == "Pilot";
    public static async Task Initialize(AppDbContext db, IConfiguration cfg, IPasswordHasher<AppUser> hasher)
    {
        if (cfg["App:Profile"] is not (null or "Demo" or "Pilot"))
            throw new InvalidOperationException("Unbekanntes lokales Profil.");
        if (!Enabled(cfg))
        {
            if (await db.Audit.AnyAsync(x => x.Action == "Pilot.Initialisiert")) throw new InvalidOperationException("Pilotbestand darf nicht im Demoprofil starten.");
            if (cfg.GetValue("App:SeedDemo", false)) await Seed.Run(db, hasher);
            return;
        }
        var cs = new NpgsqlConnectionStringBuilder(cfg.GetConnectionString("Database"));
        if (cfg.GetValue("App:SeedDemo", false) || cs.Password is not { Length: >= 20 } || cs.Password == "local-development-only" ||
            cs.Username == "sysdatiq" || cfg["Smtp:Host"] != "mail" ||
            !Uri.TryCreate(cfg["App:BaseUrl"], UriKind.Absolute, out var url) || !url.IsLoopback)
            throw new InvalidOperationException("Pilot benötigt eigene DB-Zugangsdaten, lokale URL, Mailpit und deaktivierte Demodaten.");
        if (await db.Users.AnyAsync())
        {
            if (!await db.Audit.AnyAsync(x => x.Action == "Pilot.Initialisiert"))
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
        db.Audit.Add(new AuditEvent { Action = "Pilot.Initialisiert", Actor = admin.Email });
        await db.SaveChangesAsync();
    }
}
