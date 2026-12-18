using Microsoft.EntityFrameworkCore;
namespace Energy;

public class Intake
{
    public Guid CustomerId { get; set; }
    public int Version { get; set; }
    public int Step { get; set; }
    public string Answers { get; set; } = "{}";
    public string Status { get; set; } = "Entwurf";
    public string Editor { get; set; } = "";
    public DateTimeOffset Saved { get; set; }
    public Guid? Operation { get; set; }
    public Guid? ReportId { get; set; }
    public string ReleasedCheck { get; set; } = "";
    public Guid DefinitionId { get; set; } = Guid.NewGuid();
    public DateOnly? NextReading { get; set; }
}
public sealed record Invoice
{
    public Guid Id { get; set; }
    public Guid CustomerId { get; set; }
    public Guid SiteId { get; set; }
    public Guid? DocumentId { get; set; }
    public int Revision { get; set; }
    public string Supplier { get; set; } = "";
    public string Reference { get; set; } = "";
    public string Medium { get; set; } = "";
    public string Unit { get; set; } = "";
    public decimal Amount { get; set; }
    public decimal? Net { get; set; }
    public decimal? Gross { get; set; }
    public string Currency { get; set; } = "EUR";
    public DateOnly From { get; set; }
    public DateOnly To { get; set; }
    public bool Verified { get; set; }
}
public partial class AppDbContext
{
    public DbSet<Intake> Intakes => Set<Intake>();
    public DbSet<Invoice> Invoices => Set<Invoice>();
    static void ConfigureIntakes(ModelBuilder b)
    {
        b.Entity<TechnicalNode>().HasIndex(x => x.IntakeKey).IsUnique();
        b.Entity<MeasuringPoint>().HasIndex(x => x.IntakeKey).IsUnique();
        b.Entity<Customer>().HasIndex(x => x.CreationKey).IsUnique();
        b.Entity<Intake>().HasKey(x => x.CustomerId);
        b.Entity<Intake>().Property(x => x.Version).IsConcurrencyToken();
        b.Entity<Intake>().HasOne<Customer>().WithOne().HasForeignKey<Intake>(x => x.CustomerId);
        b.Entity<Invoice>().HasKey(x => new { x.Id, x.Revision });
        b.Entity<Invoice>().HasOne<TechnicalNode>().WithMany().HasForeignKey(x => new { x.CustomerId, x.SiteId }).HasPrincipalKey(x => new { x.CustomerId, x.Id });
        b.Entity<Invoice>().HasOne<StoredDocument>().WithMany().HasForeignKey(x => x.DocumentId).OnDelete(DeleteBehavior.Restrict);
    }
}
