"""Run via colab exec -s NAME --timeout 0 -f tools/npcs/colab.py."""
from pathlib import Path
from subprocess import Popen, TimeoutExpired, STDOUT
from zipfile import ZipFile
from hashlib import sha256

work = Path('/content')
dist = 'blender-5.2.6-linux-x64'
archive = dist + '.tar.xz'
sha = 'cb46b4a3f2cb033e4a1813d024ca5b184bd8738194e5aca8e6d313cd8a4cde4e'


def command(args):
    # Relay progress on the notebook channel, including the failing Blender
    # traceback if a script aborts. Inherited stdout is hidden by IPython.
    print('Running', args[0], flush=True)
    log = work / 'progress.log'
    with log.open('w') as stream:
        proc = Popen(args, cwd=work, stdout=stream, stderr=STDOUT)
        while True:
            try:
                status = proc.wait(timeout=10)
                break
            except TimeoutExpired:
                print('Working', log.read_text()[-120:], flush=True)
    if status:
        raise RuntimeError(log.read_text()[-2000:])
    print(log.read_text()[-300:], flush=True)


command(['nvidia-smi', '--query-gpu=name,memory.total', '--format=csv'])
if not (work / dist / 'blender').exists():
    command(['curl', '-fsSL', '--retry', '3', 'https://download.blender.org/release/Blender5.2/' + archive,
             '-o', archive])
    if sha256((work / archive).read_bytes()).hexdigest() != sha:
        raise RuntimeError('Unexpected Blender archive checksum')
    command(['tar', '-xf', archive])

command([str(work / dist / 'blender'), '-b', '/content/npcs.blend', '--python-exit-code', '1',
         '-P', '/content/studio.py'])
package = work / 'npcs.zip'
with ZipFile(package, 'w') as zf:
    for name in ('npcs.glb', 'npcs.png', 'npcs_back.png', 'NPCs-Studio.blend'):
        zf.write(work / name, name)
print('Ready:', package.stat().st_size)
