"""Nach dotnet run --project tests/report-render vom Repository aus starten (Poppler)."""
from pathlib import Path
import subprocess
import re
import xml.etree.ElementTree as ET

for name in ("OhneVergleich","Aufnahme", "Energiebericht", "Massnahmenblatt", "Grenzwerte", "VieleKapitel"):
    path = Path("artifacts/render", name + ".pdf")
    doc = ET.fromstring(subprocess.check_output(["pdftotext","-bbox",path,"-"]))
    pages = doc.findall(".//{*}page")
    for page in pages:
        words = page.findall(".//{*}word")
        assert len(words)>12, name
        for word in words:
            assert 37 <= float(word.get("xMin")) and float(word.get("xMax")) < 560, (name, word.attrib)
    text = subprocess.check_output(["pdftotext","-layout",path,"-"]).decode()
    chunks=text.split("\f")[:len(pages)]
    for chunk in chunks:
        header = " ".join(chunk.splitlines()[:2])
        assert "sysDATIQ" in header and "Energie & Effizienz" in header, (name,header)
    if name == "VieleKapitel":
        # The uploaded mark must appear once on every page, including both directory pages.
        images = subprocess.check_output(["pdfimages","-list",path]).decode()
        assert [int(n) for n in re.findall(r"^ *(\d+) +\d+ +image ",images,re.M)] == list(range(1,len(pages)+1))
    if name == "Massnahmenblatt":
        assert len(pages)==2 and "340 kWh" in text and "74,8 €" in text
        assert "Handeln" in text.split("\f")[1]
    if name == "Grenzwerte":
        assert "2025-01" in text and "2025-02" in text and text.count("Monatsvergleich")>=2
        assert text.count("Messstelle ")>=2
    if name == "Energiebericht":
        # Check the rendered palette across all six chart types, including text and lines.
        for n in range(1,len(pages)+1):
            ppm = subprocess.check_output(["pdftoppm","-r","72","-singlefile","-f",str(n),path])
            fmt, dimensions, depth, pixels = ppm.split(b"\n",3)
            assert fmt==b"P6" and depth==b"255"
            width = int(dimensions.split()[0])
            assert all(r>=g>=b for r,g,b in zip(pixels[::3],pixels[1::3],pixels[2::3])), (name,n)
            for x,y,expected in [(45,23,(96,96,96)),(54,23,(255,112,0)),(63,41,(255,112,0))]:
                start = (width*y+x)*3
                assert all(abs(a-b)<=1 for a,b in zip(pixels[start:start+3],expected)), (name,n,x,y)
        assert "893.400 kWh" in text and "941.200 kWh" in text
        assert "2025-12" in text and "2024-12" in text
        assert all(chart in text for chart in ("Balkendiagramm","Säulendiagramm","Heatmap","Kreisdiagramm","Donutdiagramm","Verlauf"))
    if name=="OhneVergleich":
        assert "2024-" not in text and "Vergleichszeitraum" not in text
        assert "941.200" not in text and "Monatsvergleich" not in text
    if name in ("Energiebericht","OhneVergleich","Grenzwerte","VieleKapitel"):
        indexes = [i for i,chunk in enumerate(chunks) if "Inhaltsverzeichnis" in chunk]
        assert indexes == ([1,2] if name=="VieleKapitel" else [0]), (name,indexes)
        contents = "\n".join(chunks[i] for i in indexes)
        assert "Empfehlungen und Maßnahmen" in chunks[len(pages)-1]
        matches=re.findall(r"^ *(\d{2}) +(.+?) +(\d{2}) *$",contents,re.M)
        assert len(matches)==(28 if name=="VieleKapitel" else 5), (name,matches)
        for number,chapter,page in matches:
            heading=" ".join(chunks[int(page)-1].splitlines()[:9])
            assert number+" "+chapter in " ".join(heading.split()),(number,chapter,page)
    print(name,len(pages))
