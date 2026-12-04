"""Register the generated clothing to the existing 800px pet canvases."""
from pathlib import Path
import json
from PySide6.QtGui import QImage, QPainter
from PySide6.QtCore import Qt

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets/aki-outfits/pink'
source = QImage(str(OUT / 'source.png'))
assert not source.isNull() and source.hasAlphaChannel()
for style, cx, collar in [('short', 407, 426), ('ponytail', 431, 406)]:
    # Generated collar y=640 and soles y=1236; keep the original ground y=790.
    sy = (790 - collar) / (1236 - 640)
    sx = .65
    body = QImage(800, 800, QImage.Format.Format_ARGB32)
    body.fill(Qt.GlobalColor.transparent)
    painter = QPainter(body)
    painter.setRenderHint(QPainter.RenderHint.SmoothPixmapTransform)
    painter.translate(cx - 640 * sx, 790 - 1236 * sy)
    painter.scale(sx, sy)
    painter.drawImage(0, 0, source)
    painter.end()
    manifest = json.loads((ROOT / 'assets/layer-repair.json').read_text('utf8'))
    registration = manifest['styles'][style].get('headSizeRegistration')
    if registration:
        registered = QImage(800, 800, QImage.Format.Format_ARGB32)
        registered.fill(Qt.GlobalColor.transparent)
        painter = QPainter(registered)
        painter.setRenderHint(QPainter.RenderHint.SmoothPixmapTransform)
        sy = registration['bodyScaleY']
        painter.translate(0, 790 * (1 - sy))
        painter.scale(1, sy)
        painter.drawImage(0, 0, body)
        painter.end()
        body = registered
    assert body.save(str(OUT / f'{style}.png'))
    preview = body.copy()
    painter = QPainter(preview)
    painter.drawImage(0, 0, QImage(str(ROOT / f'assets/aki-styles/{style}/head1.png')))
    painter.end()
    assert preview.save(str(OUT / f'preview-{style}.png'))
print('Registered both hairstyles: 800x800, ground 790; original heads unchanged.')
