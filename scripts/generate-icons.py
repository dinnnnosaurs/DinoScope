"""Build the app's geometric book icons; Pillow is needed only for development."""
from pathlib import Path
from PIL import Image, ImageDraw

output = Path(__file__).resolve().parents[1] / 'icons'
output.mkdir(exist_ok=True)
scale = 4

def icon(size, maskable=False):
    canvas = Image.new('RGBA', (512 * scale, 512 * scale), (105, 84, 217, 255) if maskable else (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)
    if not maskable:
        draw.rounded_rectangle((0, 0, 512 * scale - 1, 512 * scale - 1), radius=108 * scale, fill='#6954d9')
    # The book fits within the central mask-safe circle.
    points = [(256, 180), (219, 162), (178, 158), (134, 170), (134, 356), (178, 344), (219, 348), (256, 366), (293, 348), (334, 344), (378, 356), (378, 170), (334, 158), (293, 162), (256, 180), (256, 366)]
    draw.line([(x * scale, y * scale) for x, y in points], fill='white', width=17 * scale, joint='curve')
    return canvas.resize((size, size), Image.Resampling.LANCZOS)

icon(192).save(output / 'icon-192.png', optimize=True)
icon(512).save(output / 'icon-512.png', optimize=True)
icon(512, True).save(output / 'maskable-512.png', optimize=True)
print('Desktop icons generated: 192 px, 512 px, and maskable 512 px.')
