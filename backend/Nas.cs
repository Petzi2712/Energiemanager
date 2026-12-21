using System.Diagnostics;
using System.Net;
using System.Net.Mail;

namespace Energy;

public static class Nas
{
    public static bool Enabled(IConfiguration cfg) => cfg["App:Profile"] == "Nas";
    public static void Validate(IConfiguration cfg)
    {
        if (!Enabled(cfg)) return;
        if (!Uri.TryCreate(cfg["App:BaseUrl"], UriKind.Absolute, out var url) || url.Scheme != "https" ||
            url.UserInfo != "" || url.AbsolutePath != "/" || url.Query != "" || url.Fragment != "" ||
            cfg["Smtp:Host"] is not { Length: > 0 } || cfg["Smtp:User"] is not { Length: > 0 } ||
            cfg["Smtp:Password"] is not { Length: > 0 } || !MailAddress.TryCreate(cfg["Smtp:From"], out _) ||
            cfg.GetValue("Smtp:Port",587) is < 1 or > 65535 or 465 ||
            !Path.IsPathFullyQualified(cfg["Storage:LocalPath"] ?? "") || cfg.GetValue("App:SeedDemo",false))
            throw new InvalidOperationException("NAS benötigt HTTPS, lokalen Dateipfad, SMTP mit STARTTLS und eigene Zugangsdaten.");
    }
    public static SmtpClient Client(IConfiguration cfg) => Enabled(cfg)
        ? new SmtpClient(cfg["Smtp:Host"], cfg.GetValue("Smtp:Port",587)) {
            EnableSsl = true, Credentials = new NetworkCredential(cfg["Smtp:User"],cfg["Smtp:Password"]) }
        : new SmtpClient(cfg["Smtp:Host"] ?? "mail", cfg.GetValue("Smtp:Port",1025));
    public static string Sender(IConfiguration cfg) => Enabled(cfg) ? cfg["Smtp:From"]! : "noreply@sysdatiq.local";

    static readonly SemaphoreSlim Images = new(1);
    public static async Task<byte[]> Image(byte[] bytes, bool logo)
    {
        if (!await Images.WaitAsync(TimeSpan.FromSeconds(2))) throw new TechnicalFault(503,"Bildverarbeitung belegt.");
        try
        {
            using var child = Process.Start(new ProcessStartInfo("/usr/bin/python3") {
                ArgumentList = { "-I", Path.Combine(AppContext.BaseDirectory,"image.py"), logo ? "logo" : "photo" },
                UseShellExecute=false, RedirectStandardInput=true, RedirectStandardOutput=true
            })!;
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(25));
            using var output = new MemoryStream();
            try {
                await child.StandardInput.BaseStream.WriteAsync(bytes, timeout.Token);
                child.StandardInput.Close();
                await child.StandardOutput.BaseStream.CopyToAsync(output,timeout.Token);
                await child.WaitForExitAsync(timeout.Token);
                if (child.ExitCode != 0 || output.Length == 0) throw new TechnicalFault(400,"JPEG oder PNG innerhalb der Bildgrenzen wählen.");
                return output.ToArray();
            }
            catch(Exception e) when (e is IOException or OperationCanceledException) { throw new TechnicalFault(400,"Bild konnte nicht verarbeitet werden."); }
            finally { if (!child.HasExited) child.Kill(); }
        }
        finally { Images.Release(); }
    }
}

public sealed class LocalFiles(IConfiguration cfg) : IPrivateFileStore
{
    readonly string root = Path.GetFullPath(cfg["Storage:LocalPath"]!);
    string Resolve(string name)
    {
        var parts = name.Split('/');
        if (parts.Length != 2 || !Guid.TryParseExact(parts[0],"D",out _) ||
            !Guid.TryParseExact(Path.GetFileNameWithoutExtension(parts[1]),"D",out _) ||
            Path.GetExtension(parts[1]) is not (".jpg" or ".pdf") || parts[1].Length != 40)
            throw new InvalidDataException("Ungültiger Dokumentpfad.");
        var file = Path.Combine(root,parts[0],parts[1]);
        if (new DirectoryInfo(Path.GetDirectoryName(file)!).LinkTarget != null || new FileInfo(file).LinkTarget != null)
            throw new IOException("Verknüpfungen sind nicht zulässig.");
        return file;
    }
    public Task Ready()
    {
        Directory.CreateDirectory(root);
        using var probe = new FileStream(Path.Combine(root,Guid.NewGuid().ToString()),FileMode.CreateNew,FileAccess.Write,FileShare.None,1,FileOptions.DeleteOnClose);
        return Task.CompletedTask;
    }
    public async Task Save(string name, byte[] data, string contentType)
    {
        var file=Resolve(name);
        Directory.CreateDirectory(Path.GetDirectoryName(file)!);
        var temp=file+"."+Guid.NewGuid();
        try {
            await File.WriteAllBytesAsync(temp,data);
            File.Move(temp,file);
        }
        finally { File.Delete(temp); }
    }
    public Task<byte[]> Read(string name) => File.ReadAllBytesAsync(Resolve(name));
    public Task Delete(string name) { File.Delete(Resolve(name)); return Task.CompletedTask; }
}
