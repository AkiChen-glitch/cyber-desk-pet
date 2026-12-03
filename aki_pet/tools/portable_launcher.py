"""Single-file release launcher. Electron lives in a stable versioned cache,
not PyInstaller's temporary directory, so repeated launches cannot erase it.
"""
import os,sys,json,time,zipfile,hashlib,subprocess,traceback
from pathlib import Path
import ctypes,msvcrt

def main():
 bundle=Path(getattr(sys,'_MEIPASS',Path(__file__).parent))
 config=json.loads((bundle/'release-config.json').read_text('utf8'))
 cache=Path(os.environ.get('LOCALAPPDATA',Path.home()/'AppData/Local'))/'AkiDesktop'
 cache.mkdir(parents=True,exist_ok=True)
 runtime=cache/'runtime'/config['sha256'][:20]
 runtime.parent.mkdir(exist_ok=True)
 archive=bundle/'payload.zip'
 with (cache/'extract.lock').open('a+b') as lock:
  lock.seek(0);lock.write(b'0');lock.flush();deadline=time.monotonic()+90
  while True:
   try:lock.seek(0);msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1);break
   except OSError:
    if time.monotonic()>deadline:raise RuntimeError('运行库正在准备，请稍后重试。')
    time.sleep(.1)
  try:
   ready=runtime/'.ready'
   if not ready.exists() or any(not (runtime/name).is_file() for name in config['files']):
    digest=hashlib.sha256()
    with archive.open('rb') as stream:
     for chunk in iter(lambda:stream.read(1024*1024),b''):digest.update(chunk)
    if digest.hexdigest()!=config['sha256']:raise RuntimeError('程序包校验失败，请重新复制 EXE。')
    runtime.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(archive) as z:
     for name in z.namelist():
      target=(runtime/name).resolve()
      if not target.is_relative_to(runtime.resolve()):raise RuntimeError('程序包路径无效。')
     z.extractall(runtime)
    ready.write_text(config['sha256'],'ascii')
  finally:lock.seek(0);msvcrt.locking(lock.fileno(),msvcrt.LK_UNLCK,1)
 executable=Path(sys.executable).resolve()
 testing=any(a.startswith('--aki-') for a in sys.argv[1:])
 data=Path(os.environ['AKI_PET_DATA']) if testing and os.environ.get('AKI_PET_DATA') else executable.parent/'aki桌宠数据'
 try:
  data.mkdir(parents=True,exist_ok=True);probe=data/'.aki-write-check';probe.write_text('ok');probe.unlink()
 except OSError:data=cache/'data';data.mkdir(exist_ok=True)
 env=os.environ.copy()
 for key in ['AKI_DEV','AKI_DEV_SOURCE','ELECTRON_RUN_AS_NODE']:env.pop(key,None)
 env.update(AKI_PET_DATA=str(data),PORTABLE_EXECUTABLE_FILE=str(executable),PORTABLE_EXECUTABLE_DIR=str(executable.parent))
 subprocess.Popen([str(runtime/'aki桌宠.runtime.exe'),*sys.argv[1:]],cwd=runtime,env=env,creationflags=subprocess.CREATE_NO_WINDOW,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)

if __name__=='__main__':
 try:main()
 except Exception as error:
  directory=Path(os.environ.get('LOCALAPPDATA',Path.home()/'AppData/Local'))/'AkiDesktop';directory.mkdir(parents=True,exist_ok=True)
  log=directory/'launcher-error.log';log.write_text(traceback.format_exc(),'utf8')
  ctypes.windll.user32.MessageBoxW(None,f'Aki 启动失败：{error}\n\n详情：{log}','aki桌宠',0x10)
  sys.exit(1)
