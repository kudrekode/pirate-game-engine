# Adventure Game Builder

A browser-based editor and game engine for building adventure RPGs. Draw a map, connect a conversation to a quest, direct a cutscene, then press **Play** to explore the same project in **Phaser 2D** or **Three.js 3D**.

[Play the demo](#play-the-demo) · [Tour the editor](#tour-the-editor) · [Explore The Hollow Kingdom](#explore-the-hollow-kingdom) · [Inside the engine](#inside-the-engine) · [Documentation](docs/README.md)

![Oswin beside the Heron’s Well in Merewatch, with a lit cottage, a skiff and the watchtower across the water](docs/assets/readme-examples/merewatch.webp)

*The Heron’s Well, captured in the Three.js player. The [editable scene](merewatch-art-study.project.json) includes the characters, lighting, terrain and props shown here.*

## Play the demo

Use **Node.js 22.12+ on the 22.x line or Node.js 24 LTS**, npm and a desktop browser with WebGL2. The repository includes the models and animations needed to play.

```sh
git clone https://github.com/kudrekode/pirate-game-engine.git
cd pirate-game-engine
npm ci
npm start
```

Open the local address Vite prints. Choose **New Project → The Beacon Relay (3D) → Create project → Play**.

1. At Salt Market, press **E** at the chest to collect the beacon lens.
2. Follow the lanterns to the sign below the tower. Press **E** to deliver the lens to Lantern Head and trigger the closing cinematic.
3. Choose **Back to Edit → Map Editor → 3D View** to inspect the scene. The [example source](src/examples/beaconRelay.ts) shows how the chest, locked route and final camera shots fit together.

Move with **WASD** or the **arrow keys**, sprint with **Shift** and jump with **Space**. Click the 3D viewport for mouse look and press **Esc** to release it. In combat, **I** opens the inventory, **F** strikes with a sword, and holding then releasing **F** fires an equipped bow.

**Already have the preview ZIP?** Extract it, run `node serve.mjs` in the extracted folder and choose **Play The Beacon Relay**. The [preview guide](docs/TESTER_PREVIEW.md) walks through editing the other example, Harbour Starter, and importing it into the full editor.

## Tour the editor

Project Home opens four workspaces. Import [Merewatch](hollow-kingdom.project.json) and follow **Story → The Beacon Trail → Wait for Oswin → Find in Map** to jump from a quest event to the character who triggers it. Open **Cinematics** to see the shots that follow his conversation.

| Map Editor | Story |
| --- | --- |
| ![Salt Market in the 3D Map Editor with the ferry selected and its transform inspector open](docs/assets/readme-examples/map-editor.jpg) | ![The Beacon Trail graph with the Wait for Oswin node selected and a branch for the Beacon Key](docs/assets/readme-examples/story-graph.jpg) |
| Paint terrain, scatter foliage and place models. Switch between the 2D grid and 3D viewport without changing maps. | Connect dialogue choices, inventory checks, quest objectives and world events. **Test Flow** runs the graph in Play. |

| Cinematics | Asset Creator |
| --- | --- |
| ![The Light Across the Mere with the camera preview, three-shot storyboard and dialogue inspector](docs/assets/readme-examples/cinematics.jpg) | ![Edric in the Asset Creator with a reference pose, live animation, compatible clips and timeline](docs/assets/readme-examples/animation-preview.jpg) |
| Frame shots in the playable scene, choose the cast and time subtitles, actions and camera moves. | Compare a model’s reference pose with its animation, inspect the skeleton and preview compatible clips. |

**Save** records the project in this browser. The editor keeps an autosave draft and offers recovery when the two copies differ. **Save Game** stores play progress separately. Use **Project tools → Export JSON** for an editable backup. Custom models must also be available in the destination checkout.

## Explore The Hollow Kingdom

Choose **Import JSON** on the Projects screen and select a file from the repository root. Then open **Map Editor → 3D View → Play**. Each project has its own save, so you can start directly with Chapter One.

| Project | Where to start |
| --- | --- |
| [Merewatch](hollow-kingdom.project.json) | Speak to Oswin at the well to start **The Last Watch**. Ride Bracken towards the poachers’ camp and sail the skiff to the watchtower. [Village guide](tools/hollow-kingdom/README.md) |
| [Chapter One · The Wyrm Beneath the Mere](hollow-kingdom-chapter-one.project.json) | Follow Mara’s trail from Merewatch through Hollowwood and the Ashen Chapel to the Wyrm’s Hollow. [Chapter guide](tools/hollow-kingdom/chapter-one/README.md) |
| [The Bell Court](hollow-kingdom-combat-arena.project.json) | Try six combat trials, including a sword duel, archery and the Wyrm encounter. |
| [The Heron’s Well](merewatch-art-study.project.json) | Explore the updated village at dusk. Look for the Fen Hound and Blackwater Wyrm by the water, then mount Bracken with **E**. |

| The Beacon Relay · Salt Market | The Heron’s Well · Merewatch |
| --- | --- |
| ![The playable post mare at the dispatch chest in Salt Market at sunset](docs/assets/readme-examples/beacon-relay.webp) | ![The Fen Hound and Blackwater Wyrm at the water’s edge in the running game](docs/assets/readme-examples/fen-hound-and-wyrm.webp) |

The [art library](tools/hollow-kingdom/art-library/) includes editable Blender sources alongside the [in-game GLBs](public/assets/hollow-kingdom/art-library/). The [Wyrm comparison](docs/assets/creature-recovery/wyrm/README.md) and [Fen Hound study](docs/assets/creature-recovery/hound/README.md) show how the creatures changed between iterations.

## Inside the engine

The editor uses **React, TypeScript, Zustand and Vite**. Both the visual tools and the TypeScript API produce the same [`GameProject` data](src/types/game.ts), so you can write a scene in code, export it as JSON and keep editing it visually.

- **Authoring.** [`createAdventure`, `createScene` and `placeObject`](src/engine/index.ts) build ordinary project data. [Harbour Starter](src/examples/harbourStarter.ts) is a small example with one interactive sign. [`mountAdventure`](src/engine/player.tsx) embeds the player in a page and returns a cleanup function.
- **Play state.** Each [`RuntimeSession`](src/runtime/runtimeSession.ts) starts from a snapshot. Opening a chest can add the lens to the player’s inventory and unlock a route while the editor’s chest stays full for the next playtest.
- **Rendering.** Phaser and Three.js share [gameplay logic](docs/RUNTIME_ARCHITECTURE.md) for interactions, rules, quests, inventory, shops, NPCs, vehicles and combat. The experimental 3D player adds third-person cameras, animated GLBs and traversal over profiled surfaces such as docks and stairs.
- **Character pipeline.** [Asset Studio](docs/ASSET_STUDIO_ARCHITECTURE.md#quick-resume) keeps editable character recipes separate from compiled models. Run `npm run dev:asset-studio` in another terminal to open it on port 5174. [Local Blender](tools/blender-character/README.md) is required to compile new characters.

## Build and verify

| Command | Purpose |
| --- | --- |
| `npm run build` | Typecheck and bundle the editor and player. |
| `npm run ci` | Run Vitest, build both apps, typecheck shared packages and run compiler and asset tests. |
| `npm run release:preview` | Build the offline player, both examples, their assets and a SHA-256 checksum under `release/`. |
| `npm run test:e2e:preview` | With Playwright Chromium installed, edit and reimport the packaged starter, complete the relay, save and resume. |

[GitHub Actions](.github/workflows/ci.yml) checks pull requests into `release/staging` and `main`. The **0.2.0-preview.1** kit contains a subset of the assets in the full checkout. Only a matching preview tag publishes a prerelease.

[Browser and validation guide](docs/PLAYWRIGHT_SMOKE.md) · [Third-party asset notices](THIRD_PARTY_ASSETS.md) · [Documentation index](docs/README.md)
