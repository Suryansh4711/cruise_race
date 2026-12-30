# Cruise Racing: Sea Trial

Browser 3D ship-racing game built with Three.js r128. Pick a hull, set paint and gear, then steer through a moving ocean course.

No build step. Open the project through a local web server so GLB, HDR, and audio files can load.

## Run

From this folder:

```bash
python -m http.server 8765
```

Then open [http://127.0.0.1:8765/index.html](http://127.0.0.1:8765/index.html).

Three.js itself loads from the cdnjs r128 build. The first click or key press starts the ocean loop.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Steer | Arrow keys or A / D | Left / Right |
| Ahead | W or Up | Ahead |
| Reverse | S or Down | Reverse |
| Boost | Space | Boost |
| Pause | Esc | — |
| Searchlight | L | Searchlight |
| Shipyard camera | 1 Front, 2 Side, 3 Rear, 4 Top, 5 3/4 | Front / Side / Rear / Top / 3/4 |
| Hull debug | C | — |

In the shipyard, drag the sea to orbit and scroll to zoom.

## Ships

| Ship | Model |
| --- | --- |
| Speedboat | `assets/models/boat-speed-a.glb` |
| Patrol boat | `assets/models/boat-tug-a.glb` |
| Cargo ship | `assets/models/ship-cargo-a.glb` |
| Yacht | `assets/models/boat-house-a.glb` |
| Rescue boat | `assets/models/boat-speed-j.glb` |
| Military vessel | `assets/models/boat-tug-b.glb` |
| Racing boat | `assets/models/boat-speed-d.glb` |

Obstacles use `buoy.glb` and `cargo-container-a.glb`. All Kenney models share `assets/models/Textures/colormap.png`.

If a GLB fails to load, that ship keeps its fallback mesh and the rest of the fleet still loads.

## Shipyard

- Paint: Factory, Navy, White, Red, Green, Black, Orange, Gold, or a custom colour
- Finish: Gloss, Matte, or Metallic
- Stripes
- Factory Reset restores the selected ship’s original look
- Accessories: Flag, Fog lights, Nav lights, Radar gear, Antenna, Exhaust
- Upgrades: Engine, Steering, Reinforced hull, Bumpers, Brakes
- Start level 1–5

Paint, finish, and gear are saved per ship in `localStorage`.

## Game modes

- **Endless Survival** — the lane tightens as you go; level rises every 500 m
- **Time Trial** — reach 800 m before 90 seconds
- **Obstacle Challenge** — denser traffic
- **Free Roam** — empty water
- **Championship** — three legs at levels 1, 3, and 5

Score and best score persist in the browser. At 100 damage the ship sinks.

## Settings

- Sky: Clear, Golden hour, Sunset, Overcast
- Graphics: Low, Medium, High, Ultra
- Water, shadow, reflection, and resolution sliders
- Steering and camera sensitivity
- Master and ocean volume

Music, engine, and effects sliders stay disabled until those audio files are added.

## Project layout

```
index.html          Page and script order
css/game.css        HUD and menus
js/game.js          Renderer, input, buoyancy, camera follow
js/sky.js           Atmosphere, clouds, sky presets
js/ocean.js         Gerstner ocean, wakes, reflections
js/post.js          Bloom, ACES, colour grade, vignette
js/fx.js            Shadows, spray, searchlight, minimap
js/play.js          Course, scoring, collision, shipyard state
js/ships.js         Procedural ship builders
js/models.js        GLB loading, hull measures, paint
js/ui.js            Title, loading, menus, settings, modes
js/GLTFLoader.js    Three.js r128 GLTF loader
js/RGBELoader.js    Three.js r128 HDR loader
assets/             Models, HDR sky, ocean audio
```

Script order matters. Later files wrap globals created by earlier ones (`scene`, `ship`, `wave`, `SKY`, `OCEAN_SYS`, `POST`).

## Assets

Current files:

- `assets/hdri/blue_lagoon_4k.hdr` — Poly Haven Blue Lagoon
- `assets/audio/ambience-ocean-loop.wav` — mildlyuseless ocean loop
- Kenney Watercraft Kit GLBs listed above

`assets/DOWNLOAD.txt` lists optional extra files. The game runs without music, engine, or hit sounds.

Use CC0 / public-domain replacements only.

## Credits

- Ship, buoy, and container models: Kenney Watercraft Kit (CC0)
- Sky HDR: Poly Haven Blue Lagoon
- Ocean loop: mildlyuseless `ambience-ocean-loop`
- Engine: Three.js r128
