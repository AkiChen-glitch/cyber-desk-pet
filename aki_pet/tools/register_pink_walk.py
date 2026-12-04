"""Extract the generated four-phase walk sheets into registered pet frames."""
from pathlib import Path
import json, hashlib
from PySide6.QtGui import QImage, QPainter
from PySide6.QtCore import Qt

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets/aki-walk/pink'

def metrics(image):
    im = image.convertToFormat(QImage.Format.Format_RGBA8888)
    data = bytes(im.bits()); w, h = im.width(), im.height()
    rows = []; cols = []
    for y in range(h):
        xs = [x for x in range(w) if data[(y*w+x)*4+3] > 80]
        if len(xs) >= 5:
            rows.append(y); cols.extend(xs)
    top, bottom = min(rows), max(rows) + 1
    # Register the crown, not swinging hands, feet, or the ponytail.
    crown = []
    for y in range(top, top + int((bottom-top)*.24)):
        for x in range(w):
            r,g,b,a = data[(y*w+x)*4:(y*w+x)*4+4]
            if a > 100 and b > r+12 and b > g+4:
                crown.append(x)
    return {'top':top, 'bottom':bottom, 'cx':(min(crown)+max(crown))/2}

report = {}
for style in ['short', 'ponytail']:
    sheet = QImage(str(OUT / f'source-{style}.png'))
    assert not sheet.isNull() and sheet.hasAlphaChannel()
    cellw, cellh = sheet.width()//2, sheet.height()//2
    report[style] = []
    for i in range(4):
        source = sheet.copy((i%2)*cellw, (i//2)*cellh, cellw, cellh)
        box = metrics(source)
        scale = 760 / (box['bottom'] - box['top'])
        frame = QImage(800,800,QImage.Format.Format_ARGB32)
        frame.fill(Qt.GlobalColor.transparent)
        p = QPainter(frame); p.setRenderHint(QPainter.RenderHint.SmoothPixmapTransform)
        p.translate(400-scale*box['cx'], 30-scale*box['top'])
        p.scale(scale,scale); p.drawImage(0,0,source); p.end()
        file = OUT / f'walk_{style}_{i}.png'
        assert frame.save(str(file))
        report[style].append({'source':box,'registered':metrics(frame),'scale':scale,
                             'sha256':hashlib.sha256(file.read_bytes()).hexdigest()})
    assert len({entry['sha256'] for entry in report[style]}) == 4
    preview = QImage(960,240,QImage.Format.Format_ARGB32);preview.fill(Qt.GlobalColor.transparent)
    p = QPainter(preview)
    for i in range(4):
        p.drawImage(i*240,0,QImage(str(OUT / f'walk_{style}_{i}.png')).scaled(240,240,Qt.AspectRatioMode.KeepAspectRatio,Qt.TransformationMode.SmoothTransformation))
    p.end(); preview.save(str(OUT / f'poses-{style}.png'))
(OUT/'registration.json').write_text(json.dumps(report,indent=2),'utf8')
print(json.dumps(report,indent=2))
