using PdfSharp.Drawing;

namespace Energy;

public static partial class ReportFiles
{
    sealed partial class Pages
    {
        static readonly XSolidBrush[] palette = [
            Color(255,112,0),Color(96,96,96),Color(255,179,104),Color(56,56,56),
            Color(200,85,0),Color(162,162,162),Color(255,151,67),Color(115,115,115),
            Color(138,57,0),Color(203,203,203),Color(227,103,11),Color(72,72,72)];

        record Month(string Date, decimal? Value);
        static string Range(Month[] months) => months.Length switch
        {
            0 => "–", 1 => months[0].Date, _ => months[0].Date+" – "+months[^1].Date
        };
        public void Charts(AnalysisResult a, Comparison x, string[] charts)
        {
            Month[] Series(AnalysisPeriod period) => period.Months.Select(m=>new Month(m.Month,
                m.Groups.FirstOrDefault(b=>b.Medium==x.Medium && b.Unit==x.Unit && b.Direction==x.Direction)?.Value)).ToArray();
            var now = Series(a.Current);
            var prior = a.Input.WithoutComparison ? [] : Series(a.Reference);
            var maximum = now.Concat(prior).Max(m=>m.Value) ?? 0;
            var count = Math.Max(now.Length,prior.Length);
            for (int first=0;first<count;first+=12)
            {
                var current = now.Skip(first).Take(12).ToArray();
                var reference = prior.Skip(first).Take(12).ToArray();
                var n = Math.Max(current.Length,reference.Length);
                var series = new[] {current,reference}.Where(set=>set.Length>0).ToArray();
                var circular=charts.Any(c=>c is "pie" or "donut");
                foreach (var chart in charts)
                {
                    var name = chart switch {
                        "vertical"=>"Säulendiagramm", "line"=>"Verlauf", "heat"=>"Heatmap",
                        "pie"=>"Kreisdiagramm", "donut"=>"Donutdiagramm", _=>"Balkendiagramm" };
                    var height = chart switch {
                        "horizontal"=>n*(series.Length*11+6), "heat"=>series.Length*55,
                        "pie" or "donut"=>157, _=>176 };
                    Space(height+87);
                    Heading($"{name}   /   {Label(x)}   ·   {x.Unit}");
                    foreach (var set in series)
                    {
                        bool other = set==reference;
                        double left = other && current.Length>0 ? 305 : Left;
                        if (chart is not ("pie" or "donut" or "heat"))
                        {
                            g.DrawRectangle(other ? referenceSeries : currentSeries,left,y,8,8);
                            left+=13;
                        }
                        g.DrawString((other ? "Vergleich   " : "Bericht   ")+Range(set),small,ink,new XPoint(left,y+7));
                    }
                    y+=20;
                    if (chart is "pie" or "donut")
                    {
                        for (int k=0;k<series.Length;k++) Circle(series[k],chart=="donut",series.Length==1?202:78+259*k);
                    }
                    else if (chart=="horizontal")
                    {
                        double row = y;
                        for(int i=0;i<n;i++)
                        {
                            foreach(var set in series)
                            {
                                var point = set.ElementAtOrDefault(i);
                                var v = point?.Value;
                                g.DrawString(point?.Date ?? "–",small,muted,new XPoint(Left,row+8));
                                g.DrawRectangle(pale,108,row+1,307,7);
                                if (v>0 && maximum>0) g.DrawRectangle(set==current?currentSeries:referenceSeries,108,row+1,307*(double)(v.Value/maximum),7);
                                RightText(v.HasValue ? Fit(v.Value,124) : "–",small,ink,Right-7,row+8);
                                row+=11;
                            }
                            row+=6;
                        }
                    }
                    else Plot(series,current,n,maximum,chart);
                    y+=height+5;
                    Note(chart switch {
                        "pie" or "donut"=>"Anteile innerhalb des gezeigten Zeitabschnitts. Die Farben folgen der Reihenfolge in der Tabelle.",
                        "heat"=>"Je dunkler das Feld, desto höher der Monatswert. Die Skala reicht von 0 bis "+N(maximum)+" "+x.Unit+". Strich = Datenlücke.",
                        _=>a.Input.WithoutComparison ? "Die Skala beginnt bei null. Ein Strich kennzeichnet einen fehlenden Wert." : "Die Reihen haben dieselbe Skala. Ein Strich kennzeichnet einen fehlenden Wert."});
                }
                Space(60+17*n);
                Heading((a.Input.WithoutComparison ? "Monatswerte" : "Monatsvergleich")+"   /   "+Label(x)+"   ·   "+x.Unit);
                string[] Cells(Month[] set,int i)
                {
                    var m=set.ElementAtOrDefault(i);
                    string value = m?.Value is decimal v ? N(v) : "–";
                    if (circular && m?.Value != null && set.All(p=>p.Value!=null))
                    {
                        var sum=set.Sum(p=>(double)p.Value!.Value);
                        if(sum>0) value += "   ("+((double)m.Value.Value/sum).ToString("P1",De)+")";
                    }
                    return [m?.Date ?? "–",value];
                }
                var compare = !a.Input.WithoutComparison;
                Table(compare ? ["Nr.","Bericht",x.Unit,"Vergleich",x.Unit] : ["Nr.","Bericht",x.Unit],
                    compare ? [45,99,134,99,134] : [45,220,246],
                    Enumerable.Range(0,n).Select(i=>new[]{(i+1).ToString("00")}.Concat(Cells(current,i))
                        .Concat(compare ? Cells(reference,i) : []).ToArray()),
                    circular ? palette : null);
            }
        }

        string Fit(decimal v,double width)
        {
            var text=N(v);
            return g.MeasureString(text,small).Width<=width ? text : v.ToString("0.#E+0",De);
        }

        void Circle(Month[] set,bool donut,double left)
        {
            var sum=set.Sum(m=>(double)(m.Value??0));
            bool missing=set.Any(m=>m.Value==null);
            if (missing || sum==0)
            {
                g.DrawString(missing?"Daten unvollständig":"Summe ist null",bold,muted,new XPoint(left+32,y+75));
                return;
            }
            double start=-90;
            for (int i=0;i<set.Length;i++)
            {
                var sweep=360*(double)set[i].Value!.Value/sum;
                if (sweep>=360) g.DrawEllipse(palette[i],left+17,y,144,144);
                else if (sweep>0) g.DrawPie(palette[i],left+17,y,144,144,start,sweep);
                start+=sweep;
            }
            if (donut)
            {
                g.DrawEllipse(XBrushes.White,left+50,y+33,78,78);
                var text=sum.ToString("#,0.##",De);
                if (g.MeasureString(text,bold).Width>65) text=sum.ToString("0.##E+0",De);
                g.DrawString(text,bold,ink,new XPoint(left+89-g.MeasureString(text,bold).Width/2,y+75));
            }
        }

        void Plot(Month[][] series,Month[] current,int n,decimal max,string chart)
        {
            bool heat=chart=="heat";
            var step=445.0/n;
            if (!heat)
            {
                for (int j=0;j<=4;j++)
                {
                    double top=y+140-j*34;
                    g.DrawLine(new XPen(rule.Color,.35),108,top,Right,top);
                    if (max>0 || j==0) RightText(Fit(max/4*j,58),small,muted,101,top+3);
                }
            }
            for(int k=0;k<series.Length;k++)
            {
                var set=series[k];
                var brush=set==current ? currentSeries : referenceSeries;
                XPoint? last=null;
                for(int i=0;i<n;i++)
                {
                    var v=set.ElementAtOrDefault(i)?.Value;
                    double cx=108+step*(i+.5);
                    double fraction=max>0 && v.HasValue ? (double)(v.Value/max) : 0;
                    if (heat)
                    {
                        var top=y+k*55;
                        g.DrawString(set==current ? "Bericht" : "Vergleich",small,muted,new XPoint(Left,top+23));
                        var color=Color((byte)(255-120*fraction),(byte)(244-195*fraction),(byte)(230-230*fraction));
                        g.DrawRectangle(v.HasValue ? color : pale,cx-step/2+1,top,step-2,38);
                        g.DrawString(v.HasValue ? (i+1).ToString("00") : "–",small,fraction>.73?XBrushes.White:XBrushes.Black,new XPoint(cx-5,top+22));
                        continue;
                    }
                    if (k==0) g.DrawString((i+1).ToString("00"),small,muted,new XPoint(cx-5,y+157));
                    var width=Math.Min(step*.74/series.Length,32);
                    var center=cx+(k-(series.Length-1)/2.0)*width;
                    if (v==null)
                    {
                        last=null;
                        g.DrawString("–",bold,brush,new XPoint(center-3,y+137));
                        continue;
                    }
                    double topY=y+140-136*fraction;
                    if (chart=="vertical")
                    {
                        if (fraction>0) g.DrawRectangle(brush,center-width*.45,topY,width*.9,136*fraction);
                    }
                    else
                    {
                        var next=new XPoint(cx,topY);
                        if (last.HasValue) g.DrawLine(new XPen(brush.Color,1.8),last.Value,next);
                        g.DrawEllipse(brush,cx-2.8,topY-2.8,5.6,5.6);
                        last=next;
                    }
                }
            }
        }
    }
}
