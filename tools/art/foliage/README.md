# Foliage

`js/grove.js` builds the two bush silhouettes, orchard trees and near wild trees. The Great Tree and distant proxies keep their original profiles. A plum consumes 112 seeded draws and either fruit tree consumes 52. Stall fruit has its own builder.

## Rebuild the Duskwick flowers

Run from the game root with Python 3, Node and the existing project dependencies.

```sh
python3 tools/art/foliage/build.py
```

The script builds one cupped five-petal flower with a raised stamen. The packer writes the indexed 35-triangle mesh `hibiscus` to `assets/realms/duskwick/kit_foliage.glb`. At construction time the bush builder seats eight copies on the actual cushion surfaces of each silhouette. Only the foliage receives an ink outline. No Blender scene or external art inputs are needed.

## Integration

The kit is registered in `installPropModels` (`js/props.js`), `assets/manifest.js` and `js/realms/fallbacks.js`. Without it the bush falls back to the Duskwick palette with coral stars. A mask added after the village merge confines the orchard print to foliage and bark. The pink cushions use 30% of the leaf print. The pine cutaway keeps the narrow trunk and fades the forks with their tier.

`js/scatter.js` picks one of the two bush silhouettes by position in Duskwick; home draws the first one only, to stay within its draw calls. The prop type and interaction IDs stay the same.

## Geometry

| Model | Body triangles | Limit | Ink triangles |
| --- | ---: | ---: | ---: |
| Plum with 30 blossoms | 1,716 | 1,800 | 744 |
| Orange or red tree with 15 fruits | 1,791 | 1,800 | 744 |
| Home bush, either silhouette | 544 | 600 | 544 |
| Duskwick bush with eight flowers, either silhouette | 824 | 900 | 544 |
| Round tree | 1,746 | 1,866 | 1,634 |
| Pine | 884 | 900 | 772 |
| Snow pine | 1,460 | 1,476 | 772 |
