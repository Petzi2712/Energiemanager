using Microsoft.EntityFrameworkCore;
namespace Energy;

public class Improvement
{
    public Guid CustomerId { get; set; }
    public Guid Id { get; set; }
    public int Revision { get; set; }
    public DateTimeOffset Saved { get; set; }
    public string Editor { get; set; } = "";
    public string Payload { get; set; } = "";
}

public partial class AppDbContext
{
    public DbSet<Improvement> Improvements => Set<Improvement>();
    static void ConfigureImprovements(ModelBuilder b)
    {
        b.Entity<Improvement>().HasKey(x => new { x.CustomerId, x.Id, x.Revision });
        b.Entity<Improvement>().HasOne<Customer>().WithMany().HasForeignKey(x => x.CustomerId);
    }
}
