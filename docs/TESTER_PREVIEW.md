# Adventure Game Builder · tester preview 0.2.0-preview.1

## Play the release

1. Extract the entire ZIP. Open a terminal in the folder containing `serve.mjs`.
2. With Node.js 22.12 or newer installed, run `node serve.mjs`. Open the localhost address it prints. The package includes the runtime, models and examples. It works offline.
3. Choose **Play The Beacon Relay**. Press **E** beside the dispatch chest. Follow the lamps toward the tower and press **E** at the waypost. The lens opens the route to Lantern Head. Completing the delivery starts a short cinematic. The return waypost lets you revisit the market.

WASD or arrows move, Shift sprints and Space jumps. Click in third-person Play for mouse look, then press Escape to release the pointer. **Save Game** records play progress. **Exit play** returns to the chooser. Use the same address and port to continue a save.

### Make your first change

Choose **Play Harbour Starter** and press **E** to read the sign. Exit play. In `www/examples/harbourStarter.js`, change “High water at dusk” to your own message. Save the file, reload the page and read it again. Choose **Export starter JSON** to take that exact project into the editor. Both examples also ship as importable JSON in `www/examples/`.

To create another prop, add a second `placeObject` call with a new placement ID. To give the second sign different text, set its `behaviourOverride`. A placement occupies a cell in the named area.

```js
placeObject(project, "quay", "notice", {
    id: "ferry-notice", x: 12, y: 8,
    behaviourOverride: { type: "sign", text: "Last ferry at sundown." }
});
```

## Run the full editor from source

Use Node 22.12+ on the 22.x line or Node 24 LTS and npm. Run these commands in the directory containing the root `package.json`.

```sh
npm ci
npm start
```

Open the address printed by Vite. Choose **New Project → Harbour Starter (3D) → Create project → Play**. **Back to Edit → Map Editor** opens the authored world. **Project tools → Export JSON** downloads an editable backup. **Import** on the Projects screen accepts a project from the release. The editor and the kit can exchange projects on the same preview version. Blender is optional and used by the separate character compiler.

## Author a scene

In the repository, import from `src/engine/index.ts`. In the release, the corresponding native ES module is `www/engine/index.js`. Helpers produce the same `GameProject` that the editor imports.

```ts
import { createAdventure, createScene, placeObject } from "../engine/index.js";

const project = createAdventure("Tide station", {
    id: "quay", name: "The Quay", template: "outdoor",
    spawn: {x: 10, y: 8}, theme: {atmosphere: "golden-hour"}
});
project.objects.push({
    id: "post", name: "Ferry notice", category: "sign",
    widthTiles: 1, heightTiles: 1, blocksMovement: true,
    threeVisual: {mode: "asset", assetId: "world-sign"},
    defaultInteraction: {type: "object_behaviour", activationMode: "on_interact"},
    defaultBehaviour: {type: "sign", text: "The ferry leaves at dusk."}
});
placeObject(project, "quay", "post", {id: "ferry-post", x: 10, y: 7});
const loft = createScene({id: "loft", name: "Lantern Room", template: "indoor"});
project.areas.push(loft);
```

| Capability | Example |
| --- | --- |
| Camera | Set `project.camera.three.style = "thirdPerson"` and `project.camera.three.distance = 6`. Use `"fixedIsometric"` for an overview. |
| Lighting and fog | Set `loft.theme = {atmosphere: "moonlit", fog: {near: 12, far: 45}}`. Presets configure the sun, sky and ambient light. |
| Physical movement | A solid object's footprint blocks grid movement. For 3D collision, place a profiled asset such as `world-stairs` or `world-railing`. A shoreline painted with `water` rejects walking. Inspect the placed object in the Map Editor to change its collision. |
| Input and behaviours | `activationMode: "on_interact"` binds the shared interact action to the object. Set `"on_touch"` on a trigger for a walk-over action. The editor and the player use the same definition and placement overrides. |
| Inventory and linked scenes | The showcase's `dispatch` definition grants the lens once. Its `gate` definition uses `requiredItemId`, `targetAreaId` and `targetEventBlockId` to reach a second scene. See `beaconRelay.ts` or the shipped `beaconRelay.js`. |
| Cinematics and quests | In the same example, the delivery quest runs two authored camera shots and a timed subtitle on completion. Both the lens and quest progress belong to the play session. |
| Embedded player | Load the compiled stylesheet `player.css`, then call `mountAdventure(host, project, {onExit})` from `engine/player.js`. It returns a disposer. Call it when removing the host. An optional `saveStorage` implements `getItem` and `setItem`. |
| Validation | `validateProject(project)` returns structured issues. `importProjectJson(text)` performs the editor's shape checks, migration and validation, and throws a field-specific error for invalid input. |

The coordinate pair `x, y` denotes map cells. In Three, map Y runs along world Z and world Y is height. NPCs, objects and pickups have different schema types. The complete contract is in `src/types/game.ts`.

## Scope and troubleshooting

- Use a desktop browser with WebGL2, a keyboard and a mouse. Headless frame times depend on the graphics driver. The engine supports grid movement and a swept character controller on profiled 3D maps. Dynamic rigid bodies, a public arbitrary-mesh collider API and custom key bindings are outside this preview.
- The kit includes the 23 Tidewatch Harbour models, scenery and animation used by the relay, and the two sample projects. Imported projects using other registry IDs require their matching assets from the full checkout. Maps and Play progress are separate. Browser saves are local to the browser profile and origin.
- If the port is in use, run `node serve.mjs 4174`. Opening the HTML directly with a file URL prevents browser module loading. If WebGL fails, enable hardware acceleration or try another desktop browser. For a source install, npm needs access to the configured registry on the first run.
- To reproduce the package from source, run `npm run release:preview`. It writes the versioned ZIP and SHA-256 checksum under `release/`. `npm run bench:movement` times the movement resolver on an 88 × 120 map. `npm run ci` runs the repository's integration gate.
- For a tester report, include the preview version, browser, operating system, steps, expected and actual result, and the exported project if the issue depends on your edits.
