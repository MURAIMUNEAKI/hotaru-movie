"""Install user skills or build a video. Python 3.11/3.12 recommended."""
import argparse, base64, hashlib, json, os, shutil, subprocess, sys, venv
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FILES = ['SKILL.md','README.md','hotaru.py','movie.cjs','lipsync.cjs','lipsync.py','voice.py','package.json',
         'package-lock.json','demo.json'] + [f'pose{i}.json' for i in range(1,6)]
TARGETS = {'claude':'.claude', 'codex':'.agents', 'gemini':'.agents'}
WIN = os.name == 'nt'

def register(tool):
    dst = Path.home()/TARGETS[tool]/'skills'/'hotaru-movie'
    if dst.resolve() == ROOT:
        return dst
    stamp = dst/'.hotaru-files.json'
    prior = json.loads(stamp.read_text('utf8')) if stamp.is_file() else {}
    files = {n:(ROOT/n).read_bytes() for n in FILES}
    for n, data in files.items():
        f = dst/n
        if f.exists() and f.read_bytes()!=data and hashlib.sha256(f.read_bytes()).hexdigest()!=prior.get(n):
            sys.exit(f'既存の変更を保護するため停止しました。内容を確認してください {f}')
    dst.mkdir(parents=True,exist_ok=True)
    for n,data in files.items():
        (dst/n).write_bytes(data)
    stamp.write_text(json.dumps({n:hashlib.sha256(b).hexdigest() for n,b in files.items()}))
    return dst

def setup(root):
    def run(*args):
        subprocess.run(list(map(str,args)),cwd=root,check=True)
    def ok(*args):
        try:
            return subprocess.run(list(map(str,args)),cwd=root,stdout=subprocess.DEVNULL,
                                  stderr=subprocess.DEVNULL).returncode==0
        except OSError:
            return False
    for i in range(1,6):
        poses=json.loads((root/f'pose{i}.json').read_text('utf8'))
        if len(poses)!=2 or any(base64.b64decode(x,validate=True)[8:12]!=b'WEBP' for x in poses):
            sys.exit('画像ファイルを確認してください '+str(i))
    env=root/'.venv'
    bins=env/('Scripts' if WIN else 'bin')
    py=bins/('python.exe' if WIN else 'python')
    if not py.exists():
        venv.create(env,with_pip=True)
    os.environ['PYTHON']=str(py)
    oldpath=os.environ.get('PATH','')
    os.environ['PATH']=str(bins)+os.pathsep+oldpath
    os.environ.pop('NODE_PATH',None)
    def pip(spec):
        run(py,'-m','pip','install',spec)
    if not ok(py,'-c',"import pyopenjtalk,importlib.metadata as m;assert m.version('pyopenjtalk-plus')=='0.4.1.post11'"):
        pip('pyopenjtalk-plus==0.4.1.post11')
    if not ok('node','-e','process.exit(parseInt(process.versions.node)<20?1:0)') or not shutil.which('npm'):
        pip('nodejs-wheel==22.19.0')
    node=shutil.which('node')
    npm=shutil.which('npm.exe') or shutil.which('npm.cmd') if WIN else shutil.which('npm')
    if not node or not npm or not ok(node,'-e','process.exit(parseInt(process.versions.node)<20?1:0)'):
        sys.exit('Node.js 20以上とnpmの導入が必要です')
    if not ok(node,'-e',"require('@napi-rs/canvas');require('fs').accessSync(require('@ffmpeg-installer/ffmpeg').path)"):
        run(npm,'ci','--no-audit','--no-fund')
    extras=root/'.venv'/'extras'
    extras.mkdir(exist_ok=True)
    def extra(name,version):
        folder=extras/'node_modules'/name
        if not (folder/'package.json').exists():
            run(npm,'install','--prefix',extras,'--ignore-scripts','--no-audit','--no-fund',name+'@'+version)
        return folder
    if not ok(node,'-e',"require.resolve('remotion')"):
        extra('remotion','4.0.550')
    os.environ['NODE_PATH']=str(extras/'node_modules')
    run(node,'-e',"require('remotion')")
    if not ok(node,'-e',"process.exit(require('@napi-rs/canvas').GlobalFonts.families.some(f=>/Noto Sans (CJK )?JP|Yu Gothic|Meiryo|Hiragino (Sans|Kaku)/i.test(f.family))?0:1)"):
        font=extra('@expo-google-fonts/noto-sans-jp','0.4.4')/'700Bold'/'NotoSansJP_700Bold.ttf'
        os.environ['HOTARU_FONT']=str(font)
    print('OK / 10 images / Mei A / 0.2s / FFmpeg / Remotion',root,flush=True)
    os.environ['PATH']=oldpath
    return node

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--install',choices=[*TARGETS,'all'])
    parser.add_argument('--setup',action='store_true')
    parser.add_argument('--cover',action='store_true')
    parser.add_argument('script',nargs='?',type=Path,default=ROOT/'demo.json')
    parser.add_argument('out',nargs='?',type=Path,default=Path('out'))
    args=parser.parse_args()
    if args.install:
        for target in (['claude','codex'] if args.install=='all' else [args.install]):
            setup(register(target))
    else:
        node=setup(ROOT)
        if not args.setup:
            subprocess.run([node,ROOT/'movie.cjs',args.script.resolve(),args.out.resolve(),
                            *(['--cover'] if args.cover else [])],check=True)
