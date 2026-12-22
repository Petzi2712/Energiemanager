using PdfSharp.Drawing;
using PdfSharp.Pdf;

namespace Energy;

public static partial class ReportFiles
{
    static string Medium(string key) => key switch
    {
        "Electricity" => "Strom", "Gas" => "Gas", "Water" => "Wasser", "Heat" => "Wärme",
        "Cooling" => "Kälte", "DistrictHeating" => "Fernwärme", "Oil" => "Heizöl", "Other" => "Sonstiges", _ => key
    };
    static string Label(Comparison x) => $"{Medium(x.Medium)} · {(x.Direction == "Export" ? "Einspeisung" : "Bezug")}";

    sealed class Pages : IDisposable
    {
        readonly PdfDocument pdf;
        readonly GeneratedReport report;
        readonly DateTimeOffset asOf;
        readonly string kind;
        readonly XFont normal = new("DejaVuSans", 9), small = new("DejaVuSans", 8),
            bold = new("DejaVuSans", 9, XFontStyleEx.Bold), heading = new("DejaVuSans", 13, XFontStyleEx.Bold),
            title = new("DejaVuSans", 23, XFontStyleEx.Bold);
        static XSolidBrush Color(byte r, byte g, byte b) => new(XColor.FromArgb(r,g,b));
        readonly XSolidBrush ink = Color(26,48,68), teal = Color(10,113,106), muted = Color(76,98,119),
            pale = Color(238,245,247), steel = Color(126,149,174);
        XGraphics g = null!;
        double y;
        int section;
        const double Left = 42, Right = 553, Bottom = 777;

        public Pages(PdfDocument pdf, GeneratedReport report, DateTimeOffset asOf, string kind = "Energiebericht")
        {
            this.pdf = pdf;
            this.report = report;
            this.asOf = asOf;
            this.kind = kind;
            New();
        }
        void New()
        {
            g?.Dispose();
            var page = pdf.AddPage();
            page.Size = PdfSharp.PageSize.A4;
            g = XGraphics.FromPdfPage(page);
            g.DrawRectangle(teal, Left, 30, 5, 14);
            g.DrawString("sysDATIQ", heading, ink, new XPoint(54,42));
            RightText(kind.ToUpper(De), bold, teal, Right, 41);
            g.DrawLine(new XPen(steel.Color, .5), Left, 55, Right, 55);
            y = 73;
        }
        void RightText(string text, XFont font, XBrush brush, double right, double baseline) =>
            g.DrawString(text, font, brush, new XPoint(right - g.MeasureString(text,font).Width,baseline));
        void Space(double h) { if (y + h > Bottom) New(); }
        public void Section(string text, bool fresh = false)
        {
            if (fresh && y > 74) New();
            Space(160);
            y += 9;
            g.DrawRectangle(teal, Left,y,28,21);
            g.DrawString((++section).ToString("00"),bold,XBrushes.White,new XPoint(49,y+14));
            g.DrawString(text,heading,ink,new XPoint(80,y+15));
            y += 32;
        }
        public void Title(string text) => Wrap(text,title,ink,29);
        public void Heading(string text) { Space(56); y += 5; Wrap(text,bold,teal,14); }
        public void Text(string? text) { if (!string.IsNullOrWhiteSpace(text)) Wrap(text,normal,ink,14); }
        public void Note(string text) => Wrap(text,small,muted,12);
        IEnumerable<string> Lines(string text, XFont font, double width)
        {
            foreach (var paragraph in text.Replace("\r","").Split('\n'))
            {
                var line = "";
                foreach (var word in paragraph.Split(' ', StringSplitOptions.RemoveEmptyEntries))
                {
                    var next = line.Length == 0 ? word : line + " " + word;
                    if (g.MeasureString(next,font).Width <= width) { line = next; continue; }
                    if (line.Length > 0) yield return line;
                    line = "";
                    foreach (var rune in word.EnumerateRunes())
                    {
                        if (g.MeasureString(line + rune.ToString(),font).Width > width) { yield return line; line = ""; }
                        line += rune.ToString();
                    }
                }
                yield return line;
            }
        }
        void Wrap(string text, XFont font, XBrush brush, double step)
        {
            foreach (var line in Lines(text,font,Right-Left))
            {
                Space(step);
                if (line.Length > 0) g.DrawString(line,font,brush,new XPoint(Left,y+step-4));
                y += step;
            }
            y += 5;
        }
        public void Image(XImage image, double w, double h)
        {
            Space(h+12);
            g.DrawImage(image,Left,y,w,h);
            y += h+12;
        }
        public void Table(string[] headers, double[] widths, IEnumerable<string[]> rows)
        {
            var first = true;
            void Header()
            {
                g.DrawRectangle(ink,Left,y,Right-Left,21);
                double x = Left;
                for (int i=0;i<headers.Length;i++)
                {
                    if (i==0 || headers.Length==2) g.DrawString(headers[i],small,XBrushes.White,new XPoint(x+7,y+14));
                    else RightText(headers[i],small,XBrushes.White,x+widths[i]-7,y+14);
                    x += widths[i];
                }
                y += 21;
            }
            foreach (var row in rows)
            {
                var cells = row.Select((v,i)=>Lines(v,normal,widths[i]-15).ToArray()).ToArray();
                var count = cells.Max(c=>c.Length);
                if (y + Math.Min(650, count*13+5) + (first?21:0) > Bottom) { New(); first=true; }
                if (first) { Header(); first=false; }
                for (int n=0;n<count;n++)
                {
                    if (y+18>Bottom) { New(); Header(); }
                    double x=Left;
                    g.DrawRectangle(pale,Left,y,widths[0],17);
                    for (int i=0;i<cells.Length;i++)
                    {
                        var v = cells[i].ElementAtOrDefault(n);
                        if (!string.IsNullOrEmpty(v))
                        {
                            if (i==0 || headers.Length==2) g.DrawString(v,normal,ink,new XPoint(x+7,y+12));
                            else RightText(v,normal,ink,x+widths[i]-7,y+12);
                        }
                        x+=widths[i];
                    }
                    y+=13;
                }
                y+=4;
                g.DrawLine(new XPen(steel.Color,.3),Left,y,Right,y);
            }
            y+=10;
        }
        public void Highlights(Comparison x)
        {
            Space(121);
            Heading("Größte relative Veränderung · " + Label(x));
            var entries = new[] { ("Bericht",x.Current,x.Unit), ("Vergleich",x.Reference,x.Unit), ("Änderung",x.ChangePercent,"%") };
            for (int i=0;i<entries.Length;i++)
            {
                var (label,number,unit)=entries[i];
                var value = N(number) + " " + unit;
                var left = Left + i*173;
                g.DrawRectangle(pale,left,y,165,61);
                g.DrawString(label,small,muted,new XPoint(left+10,y+17));
                var font = g.MeasureString(value,heading).Width <= 145 ? heading : bold;
                if (g.MeasureString(value,font).Width>145) value = number?.ToString("0.###E+0",De)+" "+unit;
                g.DrawString(value,font,ink,new XPoint(left+10,y+43));
                g.DrawRectangle(i==1 ? steel : teal,left,y+58,165,3);
            }
            y+=73;
            Note("Die Mengenänderung allein belegt keine Maßnahmenwirkung. Produktionsmenge, Witterung und Betriebszeit können den Vergleich beeinflussen.");
        }
        public void Chart(AnalysisResult a, Comparison x)
        {
            decimal? Value(AnalysisMonth? m) => m?.Groups.FirstOrDefault(b =>
                b.Medium == x.Medium && b.Unit == x.Unit && b.Direction == x.Direction)?.Value;
            var now = a.Current.Months;
            var then = a.Reference.Months;
            var max = now.Concat(then).Select(m=>Value(m) ?? 0).DefaultIfEmpty().Max();
            var count = Math.Max(now.Count,then.Count);
            for (int i=0;i<count;i++)
            {
                if (i==0 || y+30>Bottom)
                {
                    Space(67 + Math.Min(count-i,3)*30);
                    Heading($"Monatsvergleich · {Label(x)} ({x.Unit})");
                    Note("Oben in Petrol jeweils der Berichtsmonat, darunter der Vergleichsmonat. Strich = kein vollständiger Wert.");
                    y+=3;
                }
                void Bar(AnalysisMonth? month, XSolidBrush brush)
                {
                    var v = Value(month);
                    g.DrawString(month?.Month ?? "–",small,muted,new XPoint(Left,y+9));
                    g.DrawRectangle(pale,108,y+2,307,7);
                    if (v>0 && max>0) g.DrawRectangle(brush,108,y+2,307*(double)(v.Value/max),7);
                    var label = v.HasValue ? N(v) : "–";
                    if (g.MeasureString(label,small).Width>124) label = v?.ToString("0.######E+0",De) ?? "–";
                    RightText(label,small,ink,Right-7,y+9);
                    y+=13;
                }
                Bar(now.ElementAtOrDefault(i),teal);
                Bar(then.ElementAtOrDefault(i),steel);
                y+=4;
            }
            y+=6;
        }
        public void Finish()
        {
            g.Dispose();
            for (int i=0;i<pdf.PageCount;i++)
            {
                using var footer = XGraphics.FromPdfPage(pdf.Pages[i],XGraphicsPdfPageOptions.Append);
                footer.DrawLine(new XPen(steel.Color,.5),Left,793,Right,793);
                footer.DrawString($"{report.Status}   /   Version {report.Sequence}   /   Datenstand {asOf:dd.MM.yyyy HH:mm} UTC",
                    small,muted,new XPoint(Left,812));
                footer.DrawString($"Seite {i+1} / {pdf.PageCount}",bold,ink,new XPoint(481,812));
            }
        }
        public void Dispose() => g.Dispose();
    }
}
