# Pinch’s Lighthouse rooms

From the repository root with the project’s Node dependencies, Python 3.10+, NumPy and Pillow installed, run

```sh
python3 -B tools/art/lighthouse-room/build.py
```

This builds the indexed, vertex-painted room library through the shared meshopt packer, both sizes of the wrapping plank texture and two sea cards. Dimensions are in metres. The single wall face is at local z = 1, the diagonal at √2, and the ceiling at y = 3. The same bracket supports the beams on the flat and diagonal walls. The game draws its original porthole pane inside the brass lip.

Rebuild the separate lamp glass and furniture kit with `python3 -B tools/art/lighthouse-furniture/build.py`. The lamp uses the existing rotation and light state. The room falls back to code pieces with `?noassets=kit_lighthouse_room`. With `?noassets=lh_window,lh_window_night` it draws the sea on a canvas.

Rebuilding the art alone requires no patch application.
