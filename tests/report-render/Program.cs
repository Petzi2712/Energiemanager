using Energy;
using System.Text.Json;

Directory.CreateDirectory("artifacts/render");
void Save(string file, byte[] pdf)
{
    if (!pdf.AsSpan().StartsWith("%PDF-"u8)) throw new InvalidDataException(file);
    File.WriteAllBytes("artifacts/render/"+file+".pdf",pdf);
}
var date = DateTimeOffset.Parse("2026-01-08T11:00:00Z");
var report = new GeneratedReport { Name="Bestandsaufnahme", Sequence=3, Status="Muster", CreatedBy="Team Energie",CreatedAt=date };
AnalysisPeriod Year(int year, decimal[] values)
{
    var from = new DateOnly(year,1,1);
    AnalysisGroup Group(decimal v) => new("Electricity","kWh","Import",v,v,1,false,1,365);
    var months = values.Select((v,i)=>new AnalysisMonth(from.AddMonths(i).ToString("yyyy-MM"),[Group(v)])).ToList();
    return new(from,from.AddYears(1).AddDays(-1),[Group(values.Sum())],months,
        [new(Guid.NewGuid(),"Werk Nord · Hauptverteilung","MS-0001","Electricity","kWh",1,date,false,31,null,0,0,[],new(){{"Import",13}})],[],[],[]);
}
var now = Year(2025,[84000,76200,81500,74100,73200,71500,68000,60500,74900,77500,81600,70400]);
var prior = Year(2024,[88000,82000,83900,79600,75100,78000,70500,62000,76100,81800,87400,76800]);
var n=now.Groups[0].Value;
var r=prior.Groups[0].Value;
var a = new AnalysisResult(date,new(now.From,now.To,DenominatorSource:"Produktionsjournal Werk Nord"),
    now,prior,[new("Electricity","kWh","Import",n,r,(n/r-1)*100,n/365,r/366,null,null,null,null,n/500000,r/490000)],[],
    "Synthetische Monatswerte für einen Hauptzähler. Der Jahresvergleich berücksichtigt weder Witterung noch Produktionsmix.");
var snapshot = new ReportSnapshot(new("Musterwerke GmbH","DEMO","Werk Nord · Hannover"),
    new(){Name="Energiebericht 2025",Charts=["vertical","line","heat","horizontal","pie","donut"],Recommendations="Die Wochenendlast der Druckluftanlage im zweiten Quartal erneut messen. Verantwortlich ist die Betriebsleitung.",IncludeTheory=false,Notes="Die Produktion stieg von 490.000 auf 500.000 kg. Der gesunkene Strombezug je Kilogramm ist Anlass, die Wirkung der Druckanpassung separat zu prüfen."},
    "Demonstration mit Beispieldaten",null,a,[],[new("Druckluft nachts absenken","M-01",5,true,"Prüfprotokoll mit den Schichtzeiten abgleichen.",["Druckverlauf.pdf"])],ScopeName:"Werk Nord / Fertigung");
report.SnapshotHash=GeneratedReports.Hash(JsonSerializer.SerializeToUtf8Bytes(snapshot,GeneratedReports.Json));
Save("Energiebericht",ReportFiles.Pdf(report,snapshot));
var currentOnly = snapshot with {
    Definition = new() {Name="Verbrauchsprofil 2025",Charts=["heat","donut"],ComparisonMode="none",IncludeTheory=false},
    Analysis = a with { Input=a.Input with {WithoutComparison=true},Reference=new(now.From,now.To,[],[],[],[],[],[]),
        Comparisons=[a.Comparisons[0] with {Reference=null,ChangePercent=null,ReferencePerDay=null,ReferencePerProductionUnit=null}] }
};
var hash=report.SnapshotHash;
report.SnapshotHash=GeneratedReports.Hash(JsonSerializer.SerializeToUtf8Bytes(currentOnly,GeneratedReports.Json));
Save("OhneVergleich",ReportFiles.Pdf(report,currentOnly));
report.SnapshotHash=hash;
Save("Massnahmenblatt",ReportFiles.ImprovementPdf(new(){Revision=2,Saved=date,Editor="Team Energie",Id=Guid.NewGuid(),
    Payload=JsonSerializer.Serialize(new{title="Druckluft nachts absenken",siteLabel="Werk Nord · Beispieldaten",state="Bewertet",
    point="Kompressor 2",source="Stromzähler K2 · 2024",annual="80000",total=r.ToString(),output="490000",prior="82800",use="Ja",reason="Hohe Grundlast außerhalb der Produktion",
    basis="Grundlast und Betriebsstunden aus dem Referenzmonat, angepasst an den Schichtplan im Prüfmonat.",
    solution="Sollwert nachts und am Wochenende absenken",day="7",night="6",target="4000",price="0.22",
    priority="Hoch",owner="Betriebsleitung",due="2025-03-01",done="2025-02-28",budget="500",cost="450",company="Instandhaltung",approval="Werkleitung 12.02.2025",
    evidence="Druckverlauf.pdf",start="2025-01-01",end="2025-01-31",from="2025-03-01",to="2025-03-31",reference="6800",actual="6460",
    review="Schichtplan berücksichtigt. Keine zusätzlichen Stillstände.",result="Belegt",decision="Regel beibehalten und im Sommer erneut prüfen.",followOwner="Energieteam",followDue="2025-07-01"})},"Musterwerke GmbH"));
Save("Aufnahme",ReportFiles.IntakePdf(report,["Musterkunde","Aufnahme","Standort A","Messstelle 1","Übergabe: Protokoll",new string('W',2000)]));
// Exercise two directory pages and the same uploaded logo on every page.
var many = currentOnly with {
    Logo = File.ReadAllBytes("frontend/e2e/fixtures/meter.png"),
    Analysis = currentOnly.Analysis with {
        Comparisons = Enumerable.Range(1,24).Select(i=>currentOnly.Analysis.Comparisons[0] with {Medium=$"Medium {i}"}).ToList()
    }
};
Save("VieleKapitel",ReportFiles.Pdf(report,many));
now.Months[0].Groups.Clear();
now.Months[1].Groups[0]=now.Groups[0] with {Value=0};
now.Months.AddRange(now.Months.ToArray().Concat(now.Months.ToArray()));
now.Quality.AddRange(Enumerable.Repeat(now.Quality[0] with {Name=new string('W',150)},35));
Save("Grenzwerte",ReportFiles.Pdf(report,snapshot));
