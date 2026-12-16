from pathlib import Path
import shutil, subprocess, sys
root=Path(__file__).resolve().parents[1]
source=root/'Source'; docs=root/'docs'
subprocess.run([sys.executable,str(root/'tools/build-app.py')],check=True)
for path in source.iterdir():
    if path.is_file() and path.name not in {'offline-source.js','index.html'}:
        shutil.copy2(path,docs/path.name)
shutil.copy2(source/'index.html',docs/'index.html')
for script in ('rebuild-offline-source.py','update-cache-versions.py','build-sw.py'):
    subprocess.run([sys.executable,str(root/'tools'/script)],check=True)
for name in ('offline-source.js','index.html'):
    shutil.copy2(docs/name,source/name)
