# Blackwater Wyrm

Blackwater is a wingless marsh predator built for the existing Chapter One drake skeleton and combat clips. The packed Blender source contains an editable hide, mandible and facial assembly, gill fans and skinned fin rays. The game GLB contains seven material groups sharing one armature.

## Build and inspect

Run these commands from the repository root in PowerShell with Blender 5.2 installed.

```powershell
$blender = 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
$tools = 'tools/hollow-kingdom/art-library/creatures'
$model = 'public/assets/hollow-kingdom/art-library/creatures/blackwater-wyrm.glb'
$proof = 'docs/assets/creature-recovery/wyrm'

& $blender -b -t 2 --python-exit-code 1 -P "$tools/blackwater.py"
& $blender -b -t 2 --python-exit-code 1 -P "$tools/blackwater_views.py" -- $model "$proof/after"
& $blender -b -t 2 --python-exit-code 1 -P "$tools/blackwater_views.py" -- $model "$proof/after" --sweep
& $blender -b -t 2 --python-exit-code 1 -P "$tools/blackwater_views.py" -- $model ([IO.Path]::ChangeExtension($model, '.jpg')) --thumbnail
```

The first command saves the packed source, opens it again, exports to GLB, re-imports the GLB and measures the eight clips. After manual Blender edits, append `-- --export-only` to publish directly from the saved blend.

The prior art-foundation GLB is preserved in commit `b2c5c36c2fd5090486b93a6724545a37fb88d90d`. To repeat the before photographs, extract that blob to a temporary file, then run the same camera script against it. The Python command writes the binary unchanged on Windows.

```powershell
python -c "from pathlib import Path; import subprocess,tempfile; Path(tempfile.gettempdir(),'blackwater-before.glb').write_bytes(subprocess.check_output(['git','show','b2c5c36c2fd5090486b93a6724545a37fb88d90d:public/assets/hollow-kingdom/art-library/creatures/blackwater-wyrm.glb']))"
& $blender -b -t 2 --python-exit-code 1 -P "$tools/blackwater_views.py" -- (Join-Path ([IO.Path]::GetTempPath()) 'blackwater-before.glb') "$proof/before"
```

[Recovery comparison and remaining weaknesses](../../../../docs/assets/creature-recovery/wyrm/README.md)
