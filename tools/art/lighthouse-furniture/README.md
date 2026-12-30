# Pinch’s lighthouse furniture

Run `python3 tools/art/lighthouse-furniture/build.py` from the game checkout with its Node dependencies installed. Python 3.10+ uses only the standard library. The script calls the vendored Three.js triangulator for the hammock and shelf, then the shared meshopt packer. The nine temporary parts are combined in one file at `assets/models/kit_lighthouse.glb`.

All dimensions are metres in each builder’s own frame. The lamp glass is centred on its turning axis and the game supplies its height and glow. The bottle is an open-front half-shell. The recessed crab is cut into the hammock panel. No runtime randomness or collision records are added.

`accepted.patch` is the complete integration diff against `3174b7f96f10b726e891c74feb72b5aab6a5f553`. It includes the lighthouse builder edits. The procedural versions remain available with `?noassets=kit_lighthouse`.
