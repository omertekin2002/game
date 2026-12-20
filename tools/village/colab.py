"""Run via colab exec -s NAME --timeout 0 -f tools/village/colab.py."""
from pathlib import Path
from subprocess import run
from zipfile import ZipFile

work = Path('/content')
dist = 'blender-5.2.6-linux-x64'
archive = dist + '.tar.xz'
sha = 'cb46b4a3f2cb033e4a1813d024ca5b184bd8738194e5aca8e6d313cd8a4cde4e'
run(['nvidia-smi', '--query-gpu=name,memory.total', '--format=csv'], check=True)
if not (work / dist / 'blender').exists():
    run(['curl', '-fsSL', '--retry', '3', 'https://download.blender.org/release/Blender5.2/' + archive,
         '-o', archive], cwd=work, check=True)
    run(['sha256sum', '-c', '-'], cwd=work, check=True, text=True, input=f'{sha}  {archive}\n')
    run(['tar', '-xf', archive], cwd=work, check=True)
if (work / 'pip.blend').exists():
    scene, script, package = 'pip.blend', 'studio.py', 'pip.zip'
    files = ('pip.glb', 'pip.png', 'Pip-Studio.blend')
else:
    scene, script, package = 'village.blend', 'bake.py', 'sprout.zip'
    files = ('village.glb', 'village.png')
run([str(work / dist / 'blender'), '-b', str(work / scene), '--python-exit-code', '1',
     '-P', str(work / script)], cwd=work, check=True)
with ZipFile(work / package, 'w') as output:
    for name in files:
        output.write(work / name, name)
print('Ready:', (work / package).stat().st_size)
