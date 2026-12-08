"""Package the supplied DinoScope logo at app/favicon sizes without redrawing it."""
from pathlib import Path
from PIL import Image

root=Path(__file__).resolve().parents[1]
source=Image.open(root/'logo.webp').convert('RGBA')
box=source.getchannel('A').point(lambda value:255 if value>=96 else 0).getbbox()
left,top,right,bottom=box
source=source.crop((max(0,left-6),max(0,top-6),min(source.width,right+6),min(source.height,bottom+6)))
output=root/'icons';output.mkdir(exist_ok=True)
def icon(size,maskable=False):
    canvas=Image.new('RGBA',(size,size),'#002e25' if maskable else (0,0,0,0))
    side=round(size*(.56 if maskable else .94))
    logo=source.copy();logo.thumbnail((side,side),Image.Resampling.LANCZOS)
    canvas.alpha_composite(logo,((size-logo.width)//2,(size-logo.height)//2))
    return canvas
for size in [192,512]:icon(size).save(output/f'icon-{size}.png',optimize=True)
for size in [32,64]:icon(size).save(output/f'favicon-{size}.png',optimize=True)
icon(512,True).save(output/'maskable-512.png',optimize=True)
icon(256).save(root/'native/DinoScope.ico',format='ICO',sizes=[(16,16),(32,32),(48,48),(64,64),(128,128),(256,256)])
print('Supplied logo packaged for sidebar, favicon, PWA, and Windows.')
