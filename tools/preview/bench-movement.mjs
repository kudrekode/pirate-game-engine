import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { createServer } from "vite";

// Exercise the real movement resolver through both entry points on the same map.
const vite = await createServer({
	configFile: false,
	appType: "custom",
	optimizeDeps: { noDiscovery: true },
	server: { middlewareMode: true, watch: null, hmr: false },
});
try {
	const { resolveMovementAt } = await vite.ssrLoadModule(
		"/src/runtime/movement.ts",
	);
	const { createTerrainSurfaceSampler } = await vite.ssrLoadModule(
		"/src/data/terrainSurface.ts",
	);
	const { blankProject } = await vite.ssrLoadModule(
		"/src/data/blankProject.ts",
	);
	const width = 88,
		height = 120,
		probes = 16000;
	const area = {
		...blankProject.areas[0],
		width,
		height,
		terrainTiles: Array.from({ length: width * height }, (_, index) => ({
			x: index % width,
			y: Math.floor(index / width),
			tileId: index % 19 === 0 ? "water" : "grass",
		})),
	};
	const start = performance.now();
	const indexed = {
		terrainAt: createTerrainSurfaceSampler(area).getMovementTile,
	};
	const setupMs = performance.now() - start;
	const cells = Array.from(
		{ length: probes },
		(_, i) => (i * 7919) % (width * height),
	);
	function sample(options) {
		const begin = performance.now();
		let allowed = 0;
		for (const cell of cells) {
			if (
				resolveMovementAt(
					area,
					cell % width,
					Math.floor(cell / width),
					blankProject.player,
					options,
				).canMove
			)
				allowed++;
		}
		return { ms: performance.now() - begin, allowed };
	}
	const reference = sample({}).allowed;
	assert.equal(sample(indexed).allowed, reference);
	const scan = [],
		lookup = [];
	for (let run = 0; run < 7; run++) {
		for (const [options, times] of run % 2
			? [
					[indexed, lookup],
					[{}, scan],
				]
			: [
					[{}, scan],
					[indexed, lookup],
				]) {
			const result = sample(options);
			assert.equal(result.allowed, reference);
			times.push(result.ms);
		}
	}
	const median = (times) => Number(times.sort((a, b) => a - b)[3].toFixed(2));
	console.log(
		JSON.stringify(
			{
				node: process.version,
				width,
				height,
				probes,
				allowed: reference,
				runs: 7,
				scanMedianMs: median(scan),
				indexedMedianMs: median(lookup),
				samplerBuildMs: Number(setupMs.toFixed(2)),
			},
			null,
			2,
		),
	);
} finally {
	await vite.close();
}
