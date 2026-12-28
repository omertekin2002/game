# Under the Roots chests and doors

From the game root with workspace dependencies installed, run

```sh
python3 tools/art/chests-doors/build.py
```

Python uses only the standard library. It sweeps the planks, barrel, hardware, cloth and roots in metres, checks triangle budgets and closed ink hulls on the packer's grid, then calls Node and the shared `tools/pack-kit.mjs`. The output is `assets/models/kit_chests_doors.glb`. The temporary source GLB is discarded.

The hooks are in `js/props-interior.js` and `js/dungeon-mod.js`. The two lids are hinge-local. Both ornaments use the closed chest frame and move to the small hinge when the kit builds each lid variant. The three small bodies share one instance batch. The hanging root over the Lantern chest needs to move with its crown, so the kit instances it separately and lifts its light path too. Keep that exception when combining the root room hooks. If the kit is absent, the original models and chest tint still work.

The arch covers the sides of the planks. The doors use their own recessed joints and no hull. The chest shells and ornaments use closed ink volumes. The door hardware and root curves use the close-up allowance of 1.6 times the base budget.
