# Dungeon architecture

From the repository root with Python 3.10+, NumPy and the game’s Node dependencies installed, run

```sh
python3 -I tools/art/dungeon-shell/build.py
```

The builder uses the mesh, spline and spiral helpers from [the living roots](../root-rooms/build.py) and writes one meshopt kit through [the kit packer](../../pack-kit.mjs). It checks the crown sockets and tangents, arch bounds, rounded triangle areas, ink closure, per-piece budgets including lights and total file size.

Straight crowns are two metres along X with +Z facing into the room. A corner sits on the wall tile centre and turns from +Z to +X. The room palette supplies the dark upper edge. Door crowns bend behind the spiral and keep both end rings fixed. The renderer batches the crowns into one indexed draw and updates the visible prefix when the view changes.

The stair and lift lights share their parent’s glowing material and transform. Use `?noassets=kit_dungeon_shell` to see the original procedural pieces.
