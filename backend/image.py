"""Private, one-shot JPEG/PNG conversion on systems without native Magick.NET."""
import io
import sys
import warnings
from PIL import Image, ImageOps

def convert(logo):
    payload = sys.stdin.buffer.read(7 * 1024 * 1024)
    warnings.simplefilter("error", Image.DecompressionBombWarning)
    with Image.open(io.BytesIO(payload), formats=("JPEG", "PNG")) as source:
        if source.width * source.height > (12000000 if logo else 24000000):
            raise ValueError()
        source.draft("RGB", (1200, 600) if logo else (2000, 2000))
        result = ImageOps.exif_transpose(source)
        result.thumbnail((1200, 600) if logo else (2000, 2000))
        result = result.convert("RGBA" if logo else "RGB")
        result.info.clear()
        result.save(sys.stdout.buffer, "PNG" if logo else "JPEG", quality=85)

if __name__ == "__main__":
    try:
        convert(sys.argv[1] == "logo")
    except Exception:
        sys.exit(1)
