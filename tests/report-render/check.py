"""Nach dotnet run --project tests/report-render vom Repository aus starten."""
from pathlib import Path
import subprocess
import re
import xml.etree.ElementTree as ET

for name in ("OhneVergleich","Aufnahme", "Energiebericht", "Massnahmenblatt", "Grenzwerte"):
    path = Path("artifacts/render", name + ".pdf")
    doc = ET.fromstring(subprocess.check_output(["pdftotext","-bbox",path,"-"]))
    pages = doc.findall(".//{*}page")
    for page in pages:
        words = page.findall(".//{*}word")
        assert len(words)>12, name
        for word in words:
            assert 37 <= float(word.get("xMin")) and float(word.get("xMax")) < 560, (name, word.attrib)
    text = subprocess.check_output(["pdftotext","-layout",path,"-"]).decode()
    if name == "Massnahmenblatt":
        assert len(pages)==2 and "340 kWh" in text and "74,8 €" in text
        assert "Handeln" in text.split("\f")[1]
    if name == "Grenzwerte":
        assert "2025-01" in text and "2025-02" in text and text.count("Monatsvergleich")>=2
        assert text.count("Messstelle ")>=2
    if name == "Energiebericht":
        assert "893.400 kWh" in text and "941.200 kWh" in text
        assert "2025-12" in text and "2024-12" in text
        assert all(chart in text for chart in ("Balkendiagramm","Säulendiagramm","Heatmap","Kreisdiagramm","Donutdiagramm","Verlauf"))
    if name=="OhneVergleich":
        assert "2024-" not in text and "Vergleichszeitraum" not in text
        assert "941.200" not in text and "Monatsvergleich" not in text
    if name in ("Energiebericht","OhneVergleich","Grenzwerte"):
        chunks=text.split("\f")
        assert "Inhaltsverzeichnis" in chunks[1]
        assert "Empfehlungen und Maßnahmen" in chunks[len(pages)-1]
        matches=re.findall(r"^ *(\d{2}) +(.+?) +(\d{2}) *$",chunks[1],re.M)
        assert len(matches)==5
        for number,chapter,page in matches:
            heading=" ".join(chunks[int(page)-1].splitlines()[:6])
            assert number+" "+chapter in " ".join(heading.split()),(number,chapter,page)
    print(name,len(pages))
