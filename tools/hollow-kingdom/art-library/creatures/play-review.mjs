// Photograph the actual game renderer, materials, controller and socket in a test build.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium, expect } from "@playwright/test";
import {
	captureWorldBitmap,
	observeWorldCamera,
} from "../../../../e2e/hollow-world-scale.mjs";

const build = resolve(process.argv[2] ?? "test-results/creature-review/build");
const output = resolve(process.argv[3] ?? "docs/assets/creature-recovery/play");
const project = JSON.parse(
	await readFile("merewatch-art-study.project.json", "utf8"),
);
// Set the session start to the lane behind the mount. Walk up to it after
// shooting the unmounted study to exercise the normal interaction and Ride clip.
Object.assign(
	project.areas[0].eventBlocks.find((e) => e.id === "lane"),
	{ x: 28, y: 55 },
);
const assets = new Map();
const errors = [];
const chrome = process.env.HOLLOW_CHROME_PATH;
const browser = await chromium.launch({
	executablePath: chrome,
	args: [
		`--use-angle=${process.env.HOLLOW_ANGLE ?? "d3d11"}`,
		"--ignore-gpu-blocklist",
		"--enable-unsafe-swiftshader",
	],
});
try {
	await mkdir(output, { recursive: true });
	const page = await browser.newPage({
		viewport: { width: 1360, height: 900 },
		deviceScaleFactor: 1,
	});
	page.on("pageerror", (error) => errors.push(error.message));
	await page.addInitScript(observeWorldCamera);
	const mime = {
		".html": "text/html",
		".js": "text/javascript",
		".css": "text/css",
		".glb": "model/gltf-binary",
		".png": "image/png",
		".jpg": "image/jpeg",
		".woff2": "font/woff2",
		".wav": "audio/wav",
		".json": "application/json",
	};
	await page.route("http://127.0.0.1:5194/**", async (route) => {
		const name =
			decodeURIComponent(new URL(route.request().url()).pathname.slice(1)) ||
			"index.html";
		for (const root of [resolve("public"), build]) {
			const path = resolve(root, name);
			if (!path.startsWith(root + sep) || !existsSync(path)) continue;
			const body = await readFile(path);
			if (name.includes("/art-library/creatures/") && name.endsWith(".glb"))
				assets.set(name, createHash("sha256").update(body).digest("hex"));
			return route.fulfill({ body, contentType: mime[extname(path)] });
		}
		return route.fulfill({ status: 404 });
	});
	await page.goto("http://127.0.0.1:5194/");
	await page
		.locator("input[type=file]")
		.first()
		.setInputFiles({
			name: "study.json",
			mimeType: "application/json",
			buffer: Buffer.from(JSON.stringify(project)),
		});
	const button = (name) => page.getByRole("button", { name, exact: true });
	await button("Play").click();
	const canvas = page.getByLabel("Three runtime viewport", { exact: true });
	if (!(await canvas.count())) await button("Play 3D Experimental").click();
	await expect(canvas).toBeVisible({ timeout: 60000 });
	await page.waitForFunction(
		() => {
			const a =
				window.__THREE_PERF_DIAGNOSTICS__?.getSnapshot(
					"ThreeRuntimePanel",
				)?.asset;
			const actors = JSON.parse(
				document.querySelector(".three-runtime-host")?.dataset.npcs ?? "[]",
			);
			return (
				a?.statusCounts.loading === 0 &&
				a.activeCloneInstances > 0 &&
				a.character.animation.loadingSourceCount === 0 &&
				["wyrm-on-the-bank", "hound-at-the-causeway"].every((id) =>
					actors.some((n) => n.id === id && n.clipTime > 0),
				)
			);
		},
		undefined,
		{ timeout: 120000 },
	);
	const state = await page.evaluate(() => {
		const a =
			window.__THREE_PERF_DIAGNOSTICS__.getSnapshot("ThreeRuntimePanel").asset;
		const actors = JSON.parse(
			document.querySelector(".three-runtime-host").dataset.npcs,
		);
		return {
			fallbacks: a.errorFallbackCount,
			actors: actors
				.filter((n) =>
					["wyrm-on-the-bank", "hound-at-the-causeway"].includes(n.id),
				)
				.map(({ id, clip, clipTime, position }) => ({
					id,
					clip,
					clipTime,
					position,
				})),
		};
	});
	assert.equal(state.fallbacks, 0);
	assert.equal(assets.size, 3);
	const poses = {};
	const shoot = async (label, target, offset, fov) => {
		const pose = { target, eye: target.map((v, i) => v + offset[i]), fov };
		poses[label] = pose;
		await writeFile(
			resolve(output, `${label}.png`),
			await captureWorldBitmap(page, pose),
		);
	};
	const subject = (id) => state.actors.find((n) => n.id === id).position;
	const [hx, hy, hz] = subject("hound-at-the-causeway");
	const [wx, wy, wz] = subject("wyrm-on-the-bank");
	await shoot("fen-hound", [hx, hy + 0.54, hz], [-1.95, 0.47, 2.25], 36);
	await shoot("blackwater-wyrm", [wx, wy + 1.0, wz], [-4.25, 1.1, 3.25], 41);
	await shoot("bracken", [6.5, 2.06, 22.5], [-2.55, 0.45, -2.1], 44);
	await button("Inspect").click();
	await canvas.focus();
	await expect
		.poll(
			async () => {
				const target = await page
					.locator(".three-runtime-hud")
					.getAttribute("data-traversal-target");
				const { y } = JSON.parse(target);
				if (y <= 53.25) return true;
				await page.keyboard.press("ArrowUp");
				return false;
			},
			{ timeout: 25000, intervals: [150] },
		)
		.toBe(true);
	await page.keyboard.press("e");
	await page.waitForFunction(
		() =>
			JSON.parse(
				document.querySelector(".three-runtime-host")?.dataset.weapon ?? "{}",
			).activeClip === "Ride",
		undefined,
		{ timeout: 12000 },
	);
	const mount = await page.evaluate(() => {
		const { activeClip, clipTime } = JSON.parse(
			document.querySelector(".three-runtime-host").dataset.weapon,
		);
		return { riderClip: activeClip, clipTime };
	});
	await shoot("bracken-mounted", [6.5, 2.47, 22.65], [-3.1, 0.85, -2.05], 46);
	assert.deepEqual(errors, []);
	await writeFile(
		resolve(output, "capture.json"),
		`${JSON.stringify({ browser: browser.version(), assets: Object.fromEntries(assets), ...state, mount, poses, errors }, null, "\t")}\n`,
	);
	console.log(JSON.stringify(state));
} finally {
	await browser.close();
}
