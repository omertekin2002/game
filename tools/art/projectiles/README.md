# Projectiles and travelling mound

From the checkout root with the game’s Node dependencies installed, rebuild with

```sh
uv run --no-project --with scipy==1.18.1 python tools/art/projectiles/build.py
```

Python builds the geometry in metres, fits the highlights and bumps into the spherical surfaces and checks closed ink, model budgets and flight dimensions on the packer’s grid. Node calls the repository’s kit packer to write `assets/models/kit_projectiles.glb`. The snowball uses the held-item allowance.

Flight uses each shot’s own radius and scale. If the shapes change, keep the radius checks in the builder and the drawing sizes in `js/models.js` in sync. The held mesh keeps its original size. The stone lands within Rollo’s separately marked hazard. Disable this kit with `?noassets=kit_projectiles`.
