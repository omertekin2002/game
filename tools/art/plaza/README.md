# Plaza

From the accepted game root with the Node dependencies installed, run

```sh
python3 tools/art/plaza/build.py
python3 tools/art/village-planting/build.py
```

The Python builders use metres, Y up, +Z forward. They draw indexed, vertex-painted surfaces and call the shared meshopt packer. The second command rebuilds the existing planting kit with the new toadstool base. Intermediate mesh data goes under `~/starseed-art/work/`.

The door leaf pivots at the old hinge. Its room joins the frame draw. Only the mooring uses the new sky bell. The crook carries the red caps and tassel while the paper keeps its own animated tint. Each bough carries a six-lobe cloud with six small blossoms. Fourteen separately placed flowers use the original blossom instances and grow from the fork. The branch and cloud share their body and ink draws. The three north colours in the Python builder are the palette keys used by the other three bearings in `js/scatter.js`.
