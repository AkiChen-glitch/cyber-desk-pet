"""One-time migration to a separately loaded, directly editable renderer."""
from pathlib import Path
root=Path(__file__).resolve().parent
p=root/'src/pet/pet.js';s=p.read_text('utf8')
marker='// Included at the end of pet.js so it shares the original alpha hit-testing.'
new_marker='// Appended to pet.js: drawing and alpha hit-testing share this same canvas.'
if marker in s:s=s[:s.index(marker)]
elif new_marker in s:s=s[:s.index(new_marker)]
p.write_text(s,'utf8')
p=root/'src/pet/pet.html';s=p.read_text('utf8')
tag='<script src="../aki/walk-renderer.js"></script>'
if tag not in s:s=s.replace('<script src="pet.js"></script>','<script src="pet.js"></script>\n  '+tag)
p.write_text(s,'utf8')
p=root/'src/preload.js';s=p.read_text('utf8')
if 'walkReady:' not in s:s=s.replace('onAkiWalk:fn=>','walkReady:()=>ipcRenderer.send("aki:walk-ready"),onAkiWalk:fn=>')
p.write_text(s,'utf8')
p=root/'src/pet/pet.css';s=p.read_text('utf8').replace('#stack > :not(#akiWalk)','#stack > :not(#akiWalk):not(#akiWalkCanvas)')
if '#akiWalkCanvas{' not in s:s+='\n#akiWalkCanvas{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;display:none;visibility:visible!important}\n'
p.write_text(s,'utf8')
