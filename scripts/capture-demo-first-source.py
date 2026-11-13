"""Record the reviewed source examples into fixed, independently seekable footage."""
import os
import pathlib
import subprocess
import sys

root = pathlib.Path(__file__).resolve().parents[1]
research = root / 'data/reviews/githubsignals-demo-first-2026-11-11'
source = research / 'jdhruv14--line-art-animation/source'
name = sys.argv[1]
destination = research / 'production/captures' / (name + '-v2')
destination.mkdir(parents=True, exist_ok=True)
environment = dict(os.environ)
environment['CHROME'] = subprocess.check_output(
    [str(root / 'node_modules/.bin/tsx'), '-e', "import {chromium} from 'playwright'; console.log(chromium.executablePath())"], text=True
).strip()
stable_chrome = pathlib.Path.home() / 'Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
if stable_chrome.exists():
    environment['CHROME'] = str(stable_chrome)
css = '<style>html,body{margin:0;width:100vw;height:100vh;background:#fbfaf6}.card,#stage{width:100vw!important;height:100vh!important;max-width:none!important;aspect-ratio:auto!important;border-radius:0!important;box-shadow:none!important}#stage svg{display:block;width:100%;height:100%}.hud,#hint{display:none!important}</style>'
import json
setup = "document.head.insertAdjacentHTML('beforeend'," + json.dumps(css) + ");window.__captureFrame=0;for(let i=0;i<60;i++)__step(1/30);"
if name == 'village':
    url = 'http://127.0.0.1:4361/examples/village/?debug&capture&day=24&start=0.55'
    frames = 540
    frame = "(()=>{window.__captureFrame++;const svg=document.querySelector('svg.village');svg.setAttribute('viewBox',(420+45*Math.sin(window.__captureFrame/30*.18))+' 60 270 480');const water=svg.querySelector('path[d^=\"M-10 400\"]');if(water)water.setAttribute('d','M-10 400 L970 400 L970 570 L-10 570Z');})()"
else:
    url = 'http://127.0.0.1:4361/examples/walker/?debug'
    frames = 330
    frame = "(()=>{window.__captureFrame++;const svg=document.querySelector('#stage svg');const fig=svg.querySelector('g[style*=cursor]');const x=fig.transform.baseVal.getItem(0).matrix.e;svg.setAttribute('viewBox',(x-67.5)+' 50 135 240');})()"
subprocess.run(['node', str(source/'scripts/capture.ts'), url, str(destination), str(frames), '30', '1080', '1920', setup, frame], env=environment, check=True)
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-framerate', '30', '-i', str(destination/'f%04d.png'), '-c:v', 'libx264', '-preset', 'fast', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(destination.parent/(name+'.mp4'))], check=True)
print(name + ' source recording encoded.')
