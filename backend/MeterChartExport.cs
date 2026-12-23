using System.Buffers.Binary;
using ClosedXML.Excel;
using ImageMagick;
using PdfSharp.Drawing;
using PdfSharp.Pdf;
using static Energy.TechnicalAccess;

namespace Energy;

public static class MeterChartExport
{
    public record Request(DateTimeOffset From, DateTimeOffset To, string Bucket, string Register,
        string DataId, string Format, string Chart, byte[] Image, decimal? Maximum);

    public static async Task<IResult> Create(Guid id, Request input, AppDbContext db, HttpContext c)
    {
        Require(input.Format is "pdf" or "xlsx", "Ungültiges Dateiformat.");
        Require(input.Chart is "vertical" or "horizontal" or "line" or "heat" or "donut" or "pie", "Unbekanntes Diagramm.");
        var series = await ConsumptionEndpoints.Build(id, input.From, input.To, input.Bucket, input.Register, db, c);
        Require(series.DataId == input.DataId, "Die Messdaten haben sich geändert. Bitte Auswertung neu laden.", 409);

        // Only accept the bounded, single-frame PNG produced by the chart canvas.
        var png = input.Image;
        Require(png is { Length: > 32 and <= 4000000 } &&
            png.AsSpan(0, 8).SequenceEqual(new byte[] {137,80,78,71,13,10,26,10}) &&
            png.AsSpan(12,4).SequenceEqual("IHDR"u8) &&
            BinaryPrimitives.ReadInt32BigEndian(png.AsSpan(16, 4)) == 1800 &&
            BinaryPrimitives.ReadInt32BigEndian(png.AsSpan(20, 4)) == 1080,
            "Das Diagramm konnte nicht gelesen werden.");
        try
        {
            using var raster = new MagickImage(png, new MagickReadSettings { Format = MagickFormat.Png });
            Require(raster.Width == 1800 && raster.Height == 1080, "Ungültige Bildgröße.");
            raster.Strip();
            png = raster.ToByteArray(MagickFormat.Png24);
        }
        catch (MagickException)
        {
            throw new TechnicalFault(400, "Ungültiges Diagrammbild.");
        }
        using var output = new MemoryStream();
        using var image = new MemoryStream(png);
        var zone = TimeZoneInfo.FindSystemTimeZoneById(series.TimeZone);
        var name = $"Zaehler-{series.Number}-{TimeZoneInfo.ConvertTime(series.From,zone):yyyyMMdd}-{TimeZoneInfo.ConvertTime(series.To,zone):yyyyMMdd}";
        if (input.Format == "pdf")
        {
            using var doc = new PdfDocument();
            doc.Info.Title = series.Name;
            var page = doc.AddPage();
            page.Size = PdfSharp.PageSize.A4;
            page.Orientation = PdfSharp.PageOrientation.Landscape;
            using var picture = XImage.FromStream(image);
            using (var g = XGraphics.FromPdfPage(page))
            {
                var width = page.Width.Point - 48;
                var height = width * 1080 / 1800;
                g.DrawImage(picture, 24, (page.Height.Point-height)/2, width, height);
            }
            doc.Save(output, false);
            return Results.File(output.ToArray(), "application/pdf", name+".pdf");
        }
        using var book = new XLWorkbook();
        var diagram = book.AddWorksheet("Diagramm");
        diagram.ShowGridLines = false;
        diagram.AddPicture(image).MoveTo(diagram.Cell("A1")).WithSize(1000,600);
        var sheet = book.AddWorksheet("Messwerte");
        sheet.Cell("A1").Value = series.Name;
        sheet.Cell("B1").Value = series.Number;
        sheet.Cell("C1").Value = series.Register == "feed" ? "Einspeisung 2.8.0" : "Hauptzählwerk";
        sheet.Cell("D1").Value = series.TimeZone;
        sheet.Cell("E1").Value = "Vorgabe Skalenmaximum";
        if (input.Maximum.HasValue) sheet.Cell("F1").Value = input.Maximum.Value;
        else sheet.Cell("F1").Value = "Automatisch";
        sheet.Cell("G1").Value = "Gruppierung";
        sheet.Cell("H1").Value = series.Bucket switch
        {
            "Hour" => "Stunden", "Day" => "Tage", "Week" => "Wochen",
            "Month" => "Monate", "Year" => "Jahre", _ => "Gesamtzeitraum"
        };
        string Local(DateTimeOffset value) => TimeZoneInfo.ConvertTime(value,zone).ToString("dd.MM.yyyy HH:mm:ss zzz");
        string[] columns = ["Von", "Bis (exklusiv)", "Wert ("+series.Unit+")", "Davon verfügbar ("+series.Unit+")", "Abdeckung",
            "Status", "Unterzähler ("+series.Unit+")", "Rest ("+series.Unit+")"];
        for (int i=0;i<columns.Length;i++) sheet.Cell(3,i+1).Value = columns[i];
        var row = 3;
        foreach (var b in series.Buckets)
        {
            row++;
            sheet.Cell(row,1).Value = Local(b.From);
            sheet.Cell(row,2).Value = Local(b.To);
            sheet.Cell(row,3).Value = b.Consumption;
            sheet.Cell(row,4).Value = b.AvailableConsumption;
            sheet.Cell(row,5).Value = b.Coverage;
            sheet.Cell(row,6).Value = b.Status;
            sheet.Cell(row,7).Value = b.SubmeterTotal;
            sheet.Cell(row,8).Value = b.UnassignedConsumption;
        }
        sheet.Range(3,1,row,8).SetAutoFilter();
        sheet.Range(3,1,3,8).Style.Fill.BackgroundColor = XLColor.FromHtml("#FFE2CB");
        sheet.Row(3).Style.Font.Bold = true;
        sheet.Column(5).Style.NumberFormat.Format = "0.0%";
        sheet.Columns(1,8).Width = 28;
        sheet.Columns(1,2).Width = 33;
        sheet.SheetView.FreezeRows(3);
        book.SaveAs(output);
        return Results.File(output.ToArray(),"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", name+".xlsx");
    }
}
