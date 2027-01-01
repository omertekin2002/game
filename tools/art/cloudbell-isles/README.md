# Cloudbell Gardens

Run `python3 tools/art/cloudbell-isles/build.py` from the game root with Python 3 and the project's Node dependencies installed. The script writes `assets/models/kit_cloudbell_isles.glb`. Its working meshes and intermediate packs live in a temporary directory.

The generator uses Y-up surfaces, linear vertex paint, selective ink and emission. The four trees share geometry. Each has seven cushions, 24 lit-tone blossom dabs and 18 hanging racemes. Each spray has six to eight offset whorls of five petals on a green stem seated into the crown. The revised limit is 6,500 triangles per tree. The skirt and vines share a unit radius. The three implicit cloud surfaces all meet the far-bank limit.

The packer runs the project's standard packKits in five groups below its per-pack triangle cap, then deduplicates their accessors into the single delivered GLB. The islands and trees use the same transforms for each body and its separate ink geometry.

To see the procedural fallback, use `?noassets=kit_cloudbell_isles`. The mosaic upgrade runs independently. Low quality and coarse pointers retain the original texture dimensions.
