"""Build the standalone Electron payload and its single-file Windows launcher."""
from pathlib import Path
import json,struct,shutil,hashlib,zipfile,subprocess,sys
ROOT=Path(__file__).resolve().parents[1];PROJECT=ROOT.parent
VERSION='1.3.0'
WORK=PROJECT/('work/release-'+VERSION)
OUT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else PROJECT
def asar(files,out):
 tree={};offset=0;blobs=[]
 for rel,data in sorted(files.items()):
  cursor=tree;parts=Path(rel).parts
  for name in parts[:-1]:cursor=cursor.setdefault(name,{'files':{}})['files']
  cursor[parts[-1]]={'size':len(data),'offset':str(offset)};offset+=len(data);blobs.append(data)
 header=json.dumps({'files':tree},ensure_ascii=False,separators=(',',':')).encode();padding=b'\0'*((-len(header))%4)
 inner=struct.pack('<II',len(header)+len(padding)+4,len(header))+header+padding
 with out.open('wb') as f:
  f.write(struct.pack('<II',4,len(inner))+inner)
  for data in blobs:f.write(data)
def main():
 WORK.mkdir(parents=True,exist_ok=True);OUT.mkdir(parents=True,exist_ok=True)
 runtime=WORK/'runtime';runtime.mkdir(exist_ok=True)
 for source in (PROJECT/'work/dev-runtime').iterdir():
  if source.name=='resources':continue
  target=runtime/('aki桌宠.runtime.exe' if source.suffix=='.exe' else source.name)
  if source.is_dir():shutil.copytree(source,target,dirs_exist_ok=True)
  else:shutil.copy2(source,target)
 resources=runtime/'resources';resources.mkdir(exist_ok=True)
 files={}
 for source in ROOT.rglob('*'):
  if not source.is_file():continue
  rel=source.relative_to(ROOT)
  if rel.parts[0]=='tools' or source.name.startswith('test-') or source.name.startswith('dev-') or source.suffix in ['.py','.ps1','.pyc']:continue
  if rel.parts[0] not in ['assets','src'] and source.name not in ['boot.js','package.json','aki-default-state.json','CREDITS.txt']:continue
  files[rel.as_posix()]=source.read_bytes()
 s=files['src/main.js'].decode();a=s.index('function oldShell(){');b=s.index('function restartApp()',a);s=s[:a]+'function oldShell(){return false}'+s[b:];files['src/main.js']=s.encode()
 s=files['src/aki/control.js'].decode().replace("version:'1.2.0-dev'",f"version:'{VERSION}'");files['src/aki/control.js']=s.encode()
 package=json.loads(files['package.json']);package['akiVersion']=VERSION;package['description']='Aki 单角色桌宠 · 独立工作台';files['package.json']=json.dumps(package,ensure_ascii=False,indent=2).encode()
 # Keep the diagnostics used for validating the actual exported EXE.
 for name in ['dev-reload.js','dev-review.js']:files['src/aki/'+name]=(ROOT/'src/aki'/name).read_bytes()
 asar(files,resources/'app.asar')
 shutil.copy2(ROOT/'CREDITS.txt',runtime/'CREDITS.txt')
 payload=WORK/'payload.zip';names=[]
 with zipfile.ZipFile(payload,'w',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
  for source in sorted(runtime.rglob('*')):
   if source.is_file():
    rel=source.relative_to(runtime).as_posix();z.write(source,rel);names.append(rel)
 digest=hashlib.sha256(payload.read_bytes()).hexdigest();config=WORK/'release-config.json';config.write_text(json.dumps({'sha256':digest,'files':names},ensure_ascii=False),'utf8')
 version=WORK/'version.txt';version_tuple=tuple(int(part) for part in VERSION.split('.'))+(0,)
 version.write_text(f"""VSVersionInfo(ffi=FixedFileInfo(filevers={version_tuple},prodvers={version_tuple},mask=0x3f,flags=0x0,OS=0x40004,fileType=0x1,subtype=0x0,date=(0,0)),kids=[StringFileInfo([StringTable('080404b0',[StringStruct('CompanyName','Aki'),StringStruct('FileDescription','aki桌宠'),StringStruct('FileVersion','{VERSION}'),StringStruct('InternalName','AkiDesktopPet'),StringStruct('OriginalFilename','aki桌宠.exe'),StringStruct('ProductName','aki桌宠'),StringStruct('ProductVersion','{VERSION}')])]),VarFileInfo([VarStruct('Translation',[2052,1200])])])""",'utf8')
 print('Standalone payload ready:',payload.stat().st_size,'bytes',flush=True)
 command=[sys.executable,'-m','PyInstaller','--noconfirm','--clean','--onefile','--windowed','--name','aki桌宠','--icon',str(ROOT/'assets/app.ico'),'--version-file',str(version),'--distpath',str(OUT),'--workpath',str(WORK/'pyinstaller'),'--specpath',str(WORK),'--add-data',str(payload)+';.', '--add-data',str(config)+';.',str(ROOT/'tools/portable_launcher.py')]
 subprocess.run(command,check=True,cwd=PROJECT)
 print('RELEASE:',OUT/'aki桌宠.exe',flush=True)
if __name__=='__main__':main()
