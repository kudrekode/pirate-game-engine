# First external tester preview

Version `0.2.0-preview.1` · 11 December 2026 · base commit `b2c5c36`

The tester can edit a running game's source, export the result, open it again and play it. The prebuilt kit needs Node and a desktop WebGL2 browser. The full source checkout adds the map, story, asset and cinematics editors. [Tester instructions and API examples](../TESTER_PREVIEW.md)

## Engineering review

| Area | Finding and decision |
| --- | --- |
| Authoring and play state | The editor, importer and both players already understand `GameProject`. The public scene and placement helpers produce that data directly. The embedded player snapshots its input and the existing `RuntimeSession` owns progress. A project JSON file is the interchange format. |
| Public entry points | `src/engine/index.ts` exposes creation, placement, import and validation. `src/engine/player.tsx` owns mount, exit and disposal. The helpers report invalid coordinates, oversized footprints, unknown references and duplicate placement IDs before inserting an object. Either example can be created through the editor's New Project dialog. |
| Movement cost | Traversal already owns an area-scoped terrain index. Floor and movement probes still searched the authored tile array. Reusing the index avoids a scan for each probe and preserves the first authored tile at duplicate coordinates. The ordinary resolver remains available to callers that have no traversal world. |
| GLTF lifetime | An evicted or timed-out request could finish decoding after a new request and abandon the decoded resources. The loader now checks which request owns the entry, retires its listeners and disposes the orphaned mesh resources. A request-specific loading manager also isolates texture URL aliases. |
| Startup and recovery | The full editor now opens the two 3D examples in Three Play. The README documents the current project catalogue, draft recovery and separate Play saves. The downloadable player serves editable JavaScript and self-contained sample assets locally. |
| Editor IDs on development hosts | A fresh browser profile on a plain HTTP development origin failed when creating its first project. The affected project, map, story, dialogue, cinematic and asset editing paths can now create UUIDs using Web Crypto random bytes when the browser omits its UUID convenience method. |

## What still costs developers time

- Three Play's main React component owns input, frame scheduling, scene construction and teardown and imports presentation helpers from editor modules. Changes to the rendering lifecycle still need a real browser regression. The embedded player exposes a small boundary around that component.
- Import checks, migrations and the TypeScript schema are maintained separately. A new authored field needs corresponding importer and migration coverage. The preview adds no new schema version.
- Starter physics covers character movement, obstacle footprints and explicitly profiled surfaces. The public API has no dynamic rigid-body simulation. Lighting uses authored atmosphere and fog presets. Keyboard and mouse are the tested inputs.
- A release kit contains a curated asset subset. Bringing an arbitrary project across requires including its referenced assets at their registry URLs. Browser saves are scoped to an origin and a profile. Exported JSON is the portable backup for authored content.
- Dependency and asset licences are included with the kit. The repository owner has yet to specify a top-level engine licence.
- Browser coverage is a single Windows Chromium environment. Other browsers, other GPUs and long-session memory use still need device testing.

## Results on Windows with Node 22.12.0

| Check | Observed result |
| --- | --- |
| Movement resolver | The median for 16,000 probes was **142.16 ms** scanning and **3.09 ms** indexed. Both returned **15,159** traversable probes. Building the full sampler took **6.25 ms**. The renderer already builds one per traversal world. |
| Packaged game | Chromium ran the extracted ZIP in a fresh profile. It read an original sign, edited its JavaScript, exported and imported the edited JSON and read the new text. It collected the lens, travelled to the headland, played the cinematic, saved, exited and resumed in the right area. |
| Full editor | In a second fresh profile on a plain HTTP development origin, Chromium created and named a new Harbour Starter, opened Three Play, read the sign, returned to the editor and exported the named project. The downloaded JSON contained the original sign placement. |
| Transport | The packaged server bound a loopback port. Chromium was denied access to loopback by this environment, so the browser check served the extracted files through Playwright. Separate native HTTP parser checks exercised the shipped handler for GET, HEAD, missing files and unsupported methods. |
| Clean checkout | A checkout of the recorded base received only the preview changes. A normal `npm ci` attempt could not reach the npm registry. Build verification reused the existing dependency installation. The checkout started Vite with `npm start` and built both applications and all three packages. |
| Regression gate | The first full Vitest run passed 1,157 of 1,158 tests. Its dev server had loaded the earlier placement code before the footprint assertion was added. A fresh process passed all four tests in that file. All 78 compiler/asset checks passed. The catalogue, dialogue and map checks passed all 18 tests after the development-origin fix. |

Two builds produced the same 4,632,916-byte ZIP. Its SHA-256 is `2ac5fcc778214db5b21f431ec8ef7d7656f9672027f5ccc74642da334dc98a6f`.

## Reproduce the checks

| Command | What to inspect |
| --- | --- |
| `npm run ci` | All owned Vitest suites, application and workspace builds/typechecks, compiler and asset checks. |
| `npm run bench:movement` | An 88 × 120 map, 16,000 cell probes, scan and index in alternating order over seven measured rounds. Both paths must agree on the number of traversable probes. This measures CPU lookup cost. |
| `npm run release:preview` | A versioned ZIP and SHA-256 file. Packaging round-trips both example projects through the same importer used by the editor. |
| `npm run test:e2e:preview` | With Playwright Chromium installed, it extracts that ZIP, starts its server, edits and reimports the starter, then plays, saves and resumes the relay. |

The repository's CI workflow also supports a manual preview build. Pushing a matching version tag such as `v0.2.0-preview.1` runs the clean install, full gate and packaged browser test before publishing the ZIP and digest as a GitHub prerelease.
