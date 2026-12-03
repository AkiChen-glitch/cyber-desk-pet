"""Rebuild the bundled Aki layers at the anatomical neck, not the chest.

Uses the existing images as input. All outputs share the same 800px registration
canvas. The original images are backed up before generating the replacement set.
"""
from pathlib import Path
from collections import deque
import hashlib,json,shutil,time,sys
from PySide6.QtWidgets import QApplication
from PySide6.QtGui import QImage,QPainter,QPainterPath,QColor
from PySide6.QtCore import QRectF,Qt

ROOT=Path(__file__).resolve().parents[1]
PROJECT=ROOT.parent
SIZE=800
SLOTS=['body','body2','head1','head2','head3','head4','head5']
def digest(file):return hashlib.sha256(file.read_bytes()).hexdigest()
def canvas():
 im=QImage(SIZE,SIZE,QImage.Format.Format_ARGB32);im.fill(Qt.GlobalColor.transparent);return im
def fit(target,file):
 im=QImage(str(file));assert not im.isNull(),file
 scale=min(SIZE/im.width(),SIZE/im.height());w,h=im.width()*scale,im.height()*scale
 p=QPainter(target);p.setRenderHint(QPainter.RenderHint.SmoothPixmapTransform);p.drawImage(QRectF((SIZE-w)/2,SIZE-h,w,h),im);p.end()
def rgba(image):
 converted=image.convertToFormat(QImage.Format.Format_RGBA8888)
 return bytearray(converted.bits())
def from_rgba(data):return QImage(bytes(data),SIZE,SIZE,SIZE*4,QImage.Format.Format_RGBA8888).copy()
def face(image):
 data=rgba(image);skin=set()
 for y in range(160,520):
  for x in range(190,610):
   i=(y*SIZE+x)*4;r,g,b,a=data[i:i+4]
   if a>120 and r>90 and g>45 and b>30 and r-g>=12 and r-b>=15 and r-g<120:skin.add(y*SIZE+x)
 groups=[]
 while skin:
  seed=skin.pop();q=deque([seed]);component=[seed]
  while q:
   n=q.popleft();x=n%SIZE;y=n//SIZE
   for step in [-1,1,-SIZE,SIZE]:
    m=n+step
    if m in skin:skin.remove(m);q.append(m);component.append(m)
  groups.append(component)
 pixels=max(groups,key=len);assert len(pixels)>1000,'Face registration failed'
 xs=[n%SIZE for n in pixels];ys=[n//SIZE for n in pixels];bottom=max(ys)
 chin=[n%SIZE for n in pixels if n//SIZE>=bottom-7]
 colors=[data[n*4:n*4+3] for n in pixels if bottom-22<=n//SIZE<=bottom-10]
 color=tuple(sorted(c[k] for c in colors)[len(colors)//2] for k in range(3))
 return {'left':min(xs),'right':max(xs),'bottom':bottom,'cx':sum(chin)/len(chin),'color':color}
def split(image,info):
 data=rgba(image);cut=info['bottom']+5;mask=bytearray(SIZE*SIZE)
 for y in range(cut):mask[y*SIZE:(y+1)*SIZE]=b'\1'*SIZE
 # Follow the blue hair fringe below the jaw, including the ponytail tips.
 q=deque([n for n in range((cut-1)*SIZE,cut*SIZE) if data[n*4+3]>12]);seen=set(q)
 while q:
  n=q.popleft();x=n%SIZE;y=n//SIZE
  for dx,dy in [(-1,0),(1,0),(0,1),(-1,1),(1,1)]:
   xx,yy=x+dx,y+dy
   if not(0<=xx<SIZE and cut<=yy<min(SIZE,cut+70)):continue
   m=yy*SIZE+xx
   if m in seen:continue
   seen.add(m);r,g,b,a=data[m*4:m*4+4]
   if a>12 and b-r>=14 and b-g>=7 and g-r>=4 and (b-r)/max(1,b)>.4:mask[m]=1;q.append(m)
 # Include a one-pixel outline; do not grow the mask into the clothing.
 fringe=[n for n in range(cut*SIZE,len(mask)) if mask[n]]
 for n in fringe:
  for step in [-1,1,-SIZE,SIZE]:
   m=n+step
   if 0<=m<len(mask) and data[m*4+3]>0:mask[m]=1
 top=bytearray(data);bottom=bytearray(data)
 for n in range(SIZE*SIZE):
  if mask[n]:bottom[n*4+3]=0
  else:top[n*4+3]=0
 head=from_rgba(top);body_image=from_rgba(bottom)
 # A narrow hidden neck underlap handles breathing and rotation without showing
 # a transparent slit. Clothing is kept on the stationary body layer.
 body=canvas();p=QPainter(body);p.setRenderHint(QPainter.RenderHint.Antialiasing)
 cx=info['cx'];path=QPainterPath();path.moveTo(cx-18,cut-44);path.quadTo(cx,cut-51,cx+18,cut-44);path.lineTo(cx+29,cut+13);path.lineTo(cx-29,cut+13);path.closeSubpath()
 p.fillPath(path,QColor(*info['color']));p.drawImage(0,0,body_image);p.end()
 return head,body,{'x':round(cx/SIZE*100,3),'y':round(cut/SIZE*100,3),'cut':cut}
def main():
 app=QApplication([]);manifest_file=ROOT/'assets/layer-repair.json'
 if manifest_file.exists() and '--rebuild' not in sys.argv:print('Layer v2 assets already generated; refusing to recut them.');return
 backup=PROJECT/'work/layer-review/original-assets';backup.mkdir(parents=True,exist_ok=True)
 base=ROOT/'assets/characters/Cyber-Aki';pony=ROOT/'assets/aki-styles/ponytail'
 if not (backup/'short').exists():shutil.copytree(base,backup/'short')
 if not (backup/'ponytail').exists():shutil.copytree(pony,backup/'ponytail')
 result={'version':2,'styles':{}}
 for style,src in [('short',backup/'short'),('ponytail',backup/'ponytail')]:
  if style=='short':mapping=json.loads((src/'character.json').read_text('utf8'))
  else:mapping=json.loads((src/'images.json').read_text('utf8'))
  full=canvas();fit(full,src/mapping['body']);fit(full,src/mapping['head1']);info=face(full);head,body,joint=split(full,info)
  dest=ROOT/'assets/aki-styles'/style;dest.mkdir(parents=True,exist_ok=True)
  images={};legacy={};generated={}
  for slot in SLOTS:
   old=mapping.get(slot,'');legacy[slot]=[digest(src/old)] if old and (src/old).exists() else []
   if not old:images[slot]='';continue
   if slot.startswith('body'):image=body
   else:
    expression=canvas();fit(expression,src/mapping['body']);fit(expression,src/old);other=face(expression)
    scale=max(.9,min(1.1,(info['right']-info['left'])/max(1,other['right']-other['left'])))
    aligned=canvas();p=QPainter(aligned);p.setRenderHint(QPainter.RenderHint.SmoothPixmapTransform);p.translate(info['cx']-other['cx']*scale,info['bottom']-other['bottom']*scale);p.scale(scale,scale);p.drawImage(0,0,expression);p.end();image=split(aligned,info)[0]
   images[slot]=slot+'.png';image.save(str(dest/images[slot]));generated[slot]=digest(dest/images[slot])
  (dest/'images.json').write_text(json.dumps(images,indent=2),'utf8')
  result['styles'][style]={'images':images,'legacy':legacy,'hashes':generated,'joint':joint}
  print(style,info,joint)
  if style=='short':
   for slot,name in images.items():
    if name:shutil.copy2(dest/name,base/name)
 manifest_file.write_text(json.dumps(result,indent=2),'utf8')
 print('Rebuilt registered neck layers; original source images backed up:',backup)
if __name__=='__main__':main()
