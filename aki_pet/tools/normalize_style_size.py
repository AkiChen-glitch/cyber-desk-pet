"""Apply one uniform affine registration to every layer of each hairstyle.

Transparent canvas padding must not decide the character's visible size. Both
styles use a 760px visible neutral height and the same 790px ground line.
"""
from pathlib import Path
import json,hashlib,shutil,os
from PySide6.QtWidgets import QApplication
from PySide6.QtGui import QImage,QPainter
from PySide6.QtCore import Qt
ROOT=Path(__file__).resolve().parents[1];PROJECT=ROOT.parent
HEIGHT=760;GROUND=790;SIZE=800
def digest(file):return hashlib.sha256(file.read_bytes()).hexdigest()
def bounds(files):
 points=[]
 for file in files:
  image=QImage(str(file)).convertToFormat(QImage.Format.Format_RGBA8888);pixels=bytes(image.bits())
  points.extend((i//4%SIZE,i//4//SIZE) for i in range(3,len(pixels),4) if pixels[i]>16)
 xs=[x for x,y in points];ys=[y for x,y in points]
 return {'x':min(xs),'y':min(ys),'right':max(xs)+1,'bottom':max(ys)+1,'height':max(ys)-min(ys)+1}
def transform(source,target,scale,dx,dy):
 image=QImage(str(source));out=QImage(SIZE,SIZE,QImage.Format.Format_ARGB32);out.fill(Qt.GlobalColor.transparent)
 p=QPainter(out);p.setRenderHint(QPainter.RenderHint.SmoothPixmapTransform);p.translate(dx,dy);p.scale(scale,scale);p.drawImage(0,0,image);p.end();assert out.save(str(target))
def main():
 app=QApplication([]);file=ROOT/'assets/layer-repair.json';manifest=json.loads(file.read_text('utf8'))
 if manifest['version']>=3:print('Visible-size registration is already current.');return
 backup=PROJECT/'work/size-review/original-v2';backup.mkdir(parents=True,exist_ok=True)
 for style,entry in manifest['styles'].items():
  source=ROOT/'assets/aki-styles'/style;original=backup/style
  if not original.exists():shutil.copytree(source,original)
  box=bounds([original/entry['images'][k] for k in ['body','head1']]);scale=HEIGHT/box['height'];dx=400-scale*(box['x']+box['right'])/2;dy=GROUND-scale*box['bottom']
  for slot,name in entry['images'].items():
   if not name:continue
   old_hash=digest(original/name)
   if old_hash not in entry['legacy'][slot]:entry['legacy'][slot].append(old_hash)
   transform(original/name,source/name,scale,dx,dy);entry['hashes'][slot]=digest(source/name)
  old_joint=entry['joint'];x=scale*old_joint['x']*8+dx;y=scale*old_joint['y']*8+dy
  entry['joint']={'x':round(x/8,4),'y':round(y/8,4),'cut':round(y,2)}
  entry['registration']={'height':HEIGHT,'baseline':GROUND,'sourceBounds':box,'scale':scale,'dx':dx,'dy':dy}
  entry['visibleBounds']=bounds([source/entry['images'][k] for k in ['body','head1']])
  if style=='short':
   for slot,name in entry['images'].items():
    if name:
     target=ROOT/'assets/characters/Cyber-Aki'/name;temporary=target.with_suffix('.size-fix.tmp');shutil.copyfile(source/name,temporary);os.replace(temporary,target)
  print(style,entry['visibleBounds'],entry['joint'])
 # The walking sets already shared a common 800px frame. Give them the same
 # ground line and visible height as the standing poses, without per-frame crops.
 walk=ROOT/'assets/aki-walk';walk_backup=backup/'walk'
 if not walk_backup.exists():shutil.copytree(walk,walk_backup)
 for source in walk_backup.glob('*.png'):transform(source,walk/source.name,.95,20,30)
 manifest['version']=3;file.write_text(json.dumps(manifest,indent=2),'utf8')
 print('Registered both hairstyles and walking frames without changing size settings.')
if __name__=='__main__':main()
