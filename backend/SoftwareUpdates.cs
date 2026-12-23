using System.Text.Json;
using System.Xml.Linq;
using static Energy.TechnicalAccess;

namespace Energy;

// Only the local helper can control Compose. The API can request one of the
// preannounced actions and never supplies an executable, URL, path or project.
public static class SoftwareUpdates
{
    public record Offer(string Ticket, string? Latest, string? Previous, string Message, bool Busy, string? Commit,
        string? Mode = null, long? CheckedAt = null, bool Failed = false, bool CanEnable = false);
    public record Confirmation(string Ticket, string Action, string Version);
    static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    static readonly string Status = Path.Combine(Path.GetTempPath(), "sysdatiq-update.json");
    static readonly string Request = Path.Combine(Path.GetTempPath(), "sysdatiq-confirm.json");
    static readonly HttpClient Client = new() { Timeout=TimeSpan.FromSeconds(7) };
    static readonly SemaphoreSlim Gate = new(1);
    static DateTimeOffset retry;
    static string? available;
    static readonly Version Current = typeof(SoftwareUpdates).Assembly.GetName().Version!;

    static async Task<string?> Latest(bool refresh)
    {
        await Gate.WaitAsync();
        try
        {
            if (retry > DateTimeOffset.UtcNow && (!refresh || retry > DateTimeOffset.UtcNow.AddMinutes(5).AddSeconds(-15))) return available;
            retry=DateTimeOffset.UtcNow.AddMinutes(5);
            available=null;
            var xml=await Client.GetStringAsync("https://raw.githubusercontent.com/Petzi2712/Energiemanager/main/backend/Energy.Api.csproj");
            var value=XDocument.Parse(xml).Descendants("Version").Single().Value;
            if (Version.TryParse(value,out var v) && v.Build>=0) available=v.ToString(3);
            return available;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or System.Xml.XmlException or InvalidOperationException)
        { return null; }
        finally { Gate.Release(); }
    }

    static Offer? Read()
    {
        if (File.GetLastWriteTimeUtc(Status)<DateTime.UtcNow.AddSeconds(-45)) return null;
        try { return JsonSerializer.Deserialize<Offer>(File.ReadAllText(Status),Json); }
        catch (Exception ex) when (ex is IOException or JsonException) { return null; }
    }

    public static void Map(RouteGroupBuilder api)
    {
        var group=api.MapGroup("/updates").RequireAuthorization();
        group.MapGet("/",async (HttpContext c, bool? refresh)=>{
            Admin(c);
            var offer=Read();
            var latest=offer==null ? await Latest(refresh == true) : offer.Latest;
            return Results.Ok(new { current=Current.ToString(3),latest,
                upgrade=Version.TryParse(latest,out var v) && v>Current, offer });
        });
        group.MapPost("/",async (Confirmation input, AppDbContext db,HttpContext c)=>{
            Admin(c);
            var offer=Read();
            Require(offer!=null && !offer.Busy && !string.IsNullOrEmpty(offer.Ticket) && offer.Ticket==input.Ticket,
                "Update-Helfer nicht bereit oder Angebot abgelaufen. Bitte erneut prüfen.",409);
            Require(Version.TryParse(input.Version,out var version) &&
                (input.Action=="background" && offer!.CanEnable && offer.Mode=="manual" && input.Version==Current.ToString(3) ||
                 input.Action=="check" && offer!.Mode is ("background" or "manual") && input.Version==Current.ToString(3) ||
                 input.Action=="update" && offer!.Latest==input.Version && version>Current ||
                 input.Action=="rollback" && offer!.Previous==input.Version && version<Current),
                "Die gewählte Version steht nicht mehr bereit.",409);
            if (input.Action!="check")
            {
                Security.Audit(db,c,"Software.Bestätigung",input.Action+" "+input.Version,details:offer!.Commit??"");
                await db.SaveChangesAsync();
            }
            var temp=Request+"."+Guid.NewGuid().ToString("N");
            try
            {
                await File.WriteAllTextAsync(temp,JsonSerializer.Serialize(input,Json));
                File.Move(temp,Request);
            }
            catch(IOException) when(File.Exists(Request))
            { return Results.Conflict(new {message="Es liegt bereits eine Bestätigung vor."}); }
            finally { File.Delete(temp); }
            return Results.Accepted();
        });
    }
}
