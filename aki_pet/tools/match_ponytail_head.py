"""Match ponytail face scale to short hair without changing total pet height."""
from pathlib import Path
import hashlib, json, shutil
from PySide6.QtGui import QImage, QPainter
from PySide6.QtCore import Qt
from repair_layers import face
from align_expressions import bounds

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets'
manifest_path = ASSETS / 'layer-repair.json'
manifest = json.loads(manifest_path.read_text('utf8'))
assert manifest['version'] == 4, 'Run only once on the registered v4 layers'
entry = manifest['styles']['ponytail']
directory = ASSETS / 'aki-styles/ponytail'
backup = ROOT.parent / 'work/head-size-review/original-v4'
assert not backup.exists(), 'Original snapshot already exists'
shutil.copytree(directory, backup)
shutil.copy2(manifest_path, backup / 'layer-repair.json')

def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()

def transform(source, target, sx, sy, dx, dy):
    image = QImage(str(source))
    out = QImage(800, 800, QImage.Format.Format_ARGB32)
    out.fill(Qt.GlobalColor.transparent)
    painter = QPainter(out)
    painter.setRenderHint(QPainter.RenderHint.SmoothPixmapTransform)
    painter.translate(dx, dy)
    painter.scale(sx, sy)
    painter.drawImage(0, 0, image)
    painter.end()
    assert out.save(str(target))
    return out

reference = face(QImage(str(ASSETS / 'aki-styles/short/head1.png')))
original = face(QImage(str(backup / 'head1.png')))
scale = (reference['right'] - reference['left'] + 1) / (original['right'] - original['left'] + 1)
cx = entry['joint']['x'] * 8
top = bounds(QImage(str(backup / 'head1.png')))['y']
dx, dy = cx * (1 - scale), top * (1 - scale)
old_joint = entry['joint']['y'] * 8
new_joint = old_joint * scale + dy
body_scale = (790 - new_joint) / (790 - old_joint)

for slot, name in entry['images'].items():
    if not name:
        continue
    source = backup / name
    old_hash = digest(source)
    if old_hash not in entry['legacy'][slot]:
        entry['legacy'][slot].append(old_hash)
    if slot.startswith('head'):
        ref = bounds(QImage(str(backup / 'head1.png')))
        box = bounds(QImage(str(source)))
        sx, sy = scale * ref['w'] / box['w'], scale * ref['h'] / box['h']
        x = scale * ref['x'] + dx - sx * box['x']
        y = scale * ref['y'] + dy - sy * box['y']
        transform(source, directory / name, sx, sy, x, y)
    else:
        transform(source, directory / name, 1, body_scale, 0, 790 * (1 - body_scale))
    entry['hashes'][slot] = digest(directory / name)

# Keep the pink hood at the same anatomical joint as the black outfit.
pink = ASSETS / 'aki-outfits/pink/ponytail.png'
pink_old = digest(pink)
shutil.copy2(pink, backup / 'pink-body.png')
transform(backup / 'pink-body.png', pink, 1, body_scale, 0, 790 * (1 - body_scale))
entry['joint'] = {'x': entry['joint']['x'], 'y': round(new_joint / 8, 4), 'cut': round(new_joint, 2)}
entry['headSizeRegistration'] = {'reference': 'short/head1.png', 'scale': scale, 'anchor': [cx, top], 'bodyScaleY': body_scale, 'faceWidthBefore': original['right'] - original['left'] + 1, 'faceWidthTarget': reference['right'] - reference['left'] + 1}
entry['expressionRegistration'] = {
    'reference': 'head1', 'silhouette': bounds(QImage(str(directory / 'head1.png'))),
    'frames': {slot: {'before': bounds(QImage(str(backup / entry['images'][slot]))),
                      'after': bounds(QImage(str(directory / entry['images'][slot])))}
               for slot in ['head2', 'head3', 'head4']}}
neutral = QImage(str(directory / 'body.png'))
painter = QPainter(neutral)
painter.drawImage(0, 0, QImage(str(directory / 'head1.png')))
painter.end()
box = bounds(neutral)
entry['visibleBounds'] = {'x': box['x'], 'y': box['y'], 'right': box['x'] + box['w'],
                          'bottom': box['y'] + box['h'], 'height': box['h']}
manifest['outfitBodyMigrations'] = {'ponytail': {'pink': {'legacy': [pink_old], 'hash': digest(pink)}}}
manifest['version'] = 5
manifest_path.write_text(json.dumps(manifest, indent=2), 'utf8')

for outfit, body in [('original', directory / 'body.png'), ('pink', pink)]:
    preview = QImage(str(body))
    painter = QPainter(preview)
    painter.drawImage(0, 0, QImage(str(directory / 'head1.png')))
    painter.end()
    preview.save(str(backup.parent / f'ponytail-{outfit}.png'))
    if outfit == 'pink':
        preview.save(str(pink.parent / 'preview-ponytail.png'))
print(json.dumps(entry['headSizeRegistration']))
print('After:', face(QImage(str(directory / 'head1.png'))), 'joint:', entry['joint'])
