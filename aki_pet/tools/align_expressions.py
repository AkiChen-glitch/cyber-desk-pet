"""Keep the ponytail head silhouette registered across expression changes.

Face-colour bounds change when smiling/closing eyes, so they must not determine
the head's scale. Register the existing expression images by outer silhouette.
"""
from pathlib import Path
import json,hashlib,shutil,os
from PySide6.QtWidgets import QApplication
from PySide6.QtGui import QImage,QPainter
from PySide6.QtCore import Qt
ROOT=Path(__file__).resolve().parents[1]
def digest(file):return hashlib.sha256(file.read_bytes()).hexdigest()
def bounds(image):
 im=image.convertToFormat(QImage.Format.Format_RGBA8888);data=bytes(im.bits())
 points=[(i//4%im.width(),i//4//im.width()) for i in range(3,len(data),4) if data[i]>16]
 xs=[x for x,y in points];ys=[y for x,y in points]
 return {'x':min(xs),'y':min(ys),'w':max(xs)-min(xs)+1,'h':max(ys)-min(ys)+1}
def main():
 app=QApplication([]);file=ROOT/'assets/layer-repair.json';manifest=json.loads(file.read_text('utf8'))
 if manifest['version']>=4:print('Expression registration already current.');return
 entry=manifest['styles']['ponytail'];directory=ROOT/'assets/aki-styles/ponytail';backup=ROOT.parent/'work/hover-review/original-v3'
 if not backup.exists():shutil.copytree(directory,backup)
 ref=bounds(QImage(str(backup/entry['images']['head1'])));registration={}
 for slot in ['head2','head3','head4']:
  source=backup/entry['images'][slot];im=QImage(str(source));box=bounds(im)
  scale=(ref['w']/box['w']+ref['h']/box['h'])/2
  dx=ref['x']+ref['w']/2-scale*(box['x']+box['w']/2)
  dy=ref['y']+ref['h']/2-scale*(box['y']+box['h']/2)
  out=QImage(800,800,QImage.Format.Format_ARGB32);out.fill(Qt.GlobalColor.transparent);p=QPainter(out);p.setRenderHint(QPainter.RenderHint.SmoothPixmapTransform);p.translate(dx,dy);p.scale(scale,scale);p.drawImage(0,0,im);p.end()
  target=directory/entry['images'][slot];staged=target.with_suffix('.expression-tmp.png');assert out.save(str(staged));os.replace(staged,target)
  old_hash=digest(source)
  if old_hash not in entry['legacy'][slot]:entry['legacy'][slot].append(old_hash)
  entry['hashes'][slot]=digest(target);registration[slot]={'before':box,'after':bounds(out),'scale':scale}
  print(slot,registration[slot])
 entry['expressionRegistration']={'reference':'head1','silhouette':ref,'frames':registration}
 manifest['version']=4;file.write_text(json.dumps(manifest,indent=2),'utf8')
 print('Aligned ponytail click, blink and petting expressions; neutral pose and body unchanged.')
if __name__=='__main__':main()
