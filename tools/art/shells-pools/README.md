# Shells, tide pools and Pinch’s Lighthouse

Run `python3 tools/art/shells-pools/build.py` from the repository root with NumPy and the project's Node dependencies installed. Python draws the meshes in metres, with Y up. The packer uses the shared meshopt pipeline. The two intermediate files go to `~/starseed-art/work/shells-pools/`. The output is `assets/models/kit_shells.glb`.

The three sand looks share the same family as the Look spots. The rainbow shell's local foot is at zero and the pickup supplies its existing 2.4× display scale. The stone row follows the Look line from small to large. Each tide rim has unit radius in XZ and a fixed height in metres. The deck builder fits it to the same wavy outline as its water. The lighthouse parts use the 16 m tower frame and leave the chalk plane free.

Use `?noassets=kit_shells` to compare the original code models.
