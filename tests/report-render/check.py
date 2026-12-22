"""Nach dotnet run --project tests/report-render vom Repository aus starten."""
from pathlib import Path
import subprocess
import xml.etree.ElementTree as ET

for name in ("Aufnahme", "Energiebericht", "Massnahmenblatt", "Grenzwerte"):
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
    print(name,len(pages))
