# Village planting

From the game root with Python 3.10+, Node and the repository dependencies installed, run

```sh
~/starseed-art/heavy.sh python3 tools/art/village-planting/build.py
```

The Python builder draws all 16 parts in local metres with Y up and +Z forward. It checks triangle caps and per-face ink, then writes the intermediate geometry under `~/starseed-art/work/village-planting/`. The Node adapter creates one indexed primitive per part and runs the shared meshopt packer. It replaces only `assets/models/kit_village_planting.glb` in the checkout.

`js/festival.js` owns the tree garden; `js/village.js` places the beds, borders, carts and window boxes. The village hook carries separate ink hulls through the batch transform. The fruit skin uses a full red channel as its tint mask and the white wheel hub takes the cart colour.

The placement stream stays aligned with the procedural fallback. The tree festival is attached to a group 10 cm below the plaza, so plant origins compensate for that offset. Each moss cushion extends 3 cm below its origin.

The garden uses six flower clumps and one toadstool group. The clumps and borders share the folded leaf and cupped flower builders. The outer leaves hide the dark root ball. The planter has thirteen blooms, four trailing leaves over the front rail and three over the back. Its rails use a chamfered extrusion to keep the village within its per-view triangle allowance. Each house uses one border module on each side of the gate.

The hook is relative to the artist checkout. In the accepted checkout preserve the existing prop kit keys and add `kit_village_planting` to the same list. Keep the foliage hook and orchard mask intact. Run the `wp9` and `wp9-heavy` suites together to check both the whole module and its cost per view.
