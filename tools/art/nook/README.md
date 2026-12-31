# Pip’s Nook

Run `python3 -IB tools/art/nook/build.py` at the repository root with Python 3.10+, NumPy, Pillow, Node and the repository’s JS dependencies installed. The builder imports the existing plaza and village planting mesh utilities. It writes intermediates under `~/starseed-art/work/nook/`, packs all seven painted meshes into `assets/models/kit_nook.glb` with `tools/pack-kit.mjs`, and paints the two seamless floor WebPs in `assets/realms/under_roots/`.

The unpainted builders stay as the fallback. The wall builder places one alternating root per exposed joint with furniture clearance. Each ceiling tile has matching end rings. The floor uses the existing room texture lookup and the plain earth fallback.

The shelf centres are 0.09, 0.62, 1.15, 1.68 and 2.21 m high. The dividers stay at x = −0.46, 0 and 0.46 m. Only the crown compresses above the top shelf. The close furniture and door use the 1.6× allowance in KIT.md. The builder checks the mesh and file limits before delivery.
