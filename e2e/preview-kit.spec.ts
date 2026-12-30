import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { expect, test } from "@playwright/test";
import { unzipSync } from "fflate";

test.use({ viewport: { width: 960, height: 640 }, trace: "off" });

test("@preview-kit a tester edits, exports and plays the shipped starter, completes the relay and continues a save", async ({
	page,
}, info) => {
	test.setTimeout(180_000);
	const dir = await mkdtemp(join(tmpdir(), "adventure-kit-test-"));
	const pkg = JSON.parse(await readFile(resolve("package.json"), "utf8"));
	const zip = await readFile(
		resolve("release", `adventure-game-builder-${pkg.version}.zip`),
	);
	const contents = unzipSync(zip);
	for (const [name, data] of Object.entries(contents)) {
		const path = join(dir, name);
		await mkdir(dirname(path), { recursive: true });
		await writeFile(path, data);
	}
	const server = spawn(process.execPath, [join(dir, "serve.mjs"), "0"], {
		stdio: ["ignore", "pipe", "pipe"],
		windowsHide: true,
	});
	try {
		const stdout = createInterface({ input: server.stdout });
		const first = await stdout[Symbol.asyncIterator]().next();
		const url = String(first.value).match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
		if (!url) throw new Error(`Preview launcher failed: ${first.value}`);
		const failures: string[] = [];
		page.on("pageerror", (error) => failures.push(error.message));
		page.on("response", (response) => {
			if (response.status() >= 400)
				failures.push(`${response.status()} ${response.url()}`);
		});
		// Also exercise the release in Windows environments which deny loopback sockets.
		if (process.env.PREVIEW_KIT_FILE_TRANSPORT === "1") {
			const mime: Record<string, string> = {
				".html": "text/html",
				".js": "text/javascript",
				".css": "text/css",
				".json": "application/json",
				".glb": "model/gltf-binary",
				".jpg": "image/jpeg",
				".png": "image/png",
			};
			await page.route(`${url}**`, async (route) => {
				const name =
					new URL(route.request().url()).pathname.slice(1) || "index.html";
				const key = `www/${name}`;
				if (!Object.hasOwn(contents, key)) {
					await route.fulfill({ status: 404, body: "Missing" });
					return;
				}
				await route.fulfill({
					path: join(dir, key),
					contentType: mime[extname(name)],
				});
			});
		}
		await page.goto(url);
		await page.getByRole("button", { name: "Play Harbour Starter" }).click();
		await expect(page.getByText(/E — Read the harbour notice/)).toBeVisible();
		await page.keyboard.press("e");
		await expect(
			page.getByText("High water at dusk. Meet me by the steps.", {
				exact: true,
			}),
		).toBeVisible();
		await page.getByRole("button", { name: "Exit play" }).click();
		const file = join(dir, "www/examples/harbourStarter.js");
		await writeFile(
			file,
			(await readFile(file, "utf8")).replace(
				"High water at dusk.",
				"Meet at sunrise.",
			),
		);
		await page.reload();
		const exported = page.waitForEvent("download");
		await page.getByRole("button", { name: "Export starter JSON" }).click();
		const download = await exported;
		const saved = join(dir, "edited.project.json");
		await download.saveAs(saved);
		await page.locator("#project-file").setInputFiles(saved);
		await expect(page.getByText(/E — Read the harbour notice/)).toBeVisible();
		await page.keyboard.press("e");
		await expect(
			page.getByText("Meet at sunrise. Meet me by the steps.", { exact: true }),
		).toBeVisible();
		await page.getByRole("button", { name: "Exit play" }).click();
		await page.getByRole("button", { name: "Play The Beacon Relay" }).click();
		await expect(page.getByText(/E — Collect the beacon lens/)).toBeVisible();
		await expect(page.locator('[data-ground-ready="true"] canvas')).toBeVisible(
			{ timeout: 30_000 },
		);
		await expect(page.locator(".scene-loading")).toHaveCount(0, {
			timeout: 60_000,
		});
		await page.screenshot({ path: info.outputPath("salt-market.png") });
		await page.keyboard.press("e");
		await expect(page.getByText(/E — Empty chest/)).toBeVisible();
		await page.keyboard.down("w");
		try {
			await expect(
				page.getByText(/E — Carry the lens to Lantern Head/),
			).toBeVisible({ timeout: 50_000 });
		} finally {
			await page.keyboard.up("w");
		}
		await page.keyboard.press("e");
		await expect(page.getByText(/One light on the headland/)).toBeVisible({
			timeout: 30_000,
		});
		await page.screenshot({ path: info.outputPath("lantern-head.png") });
		await expect(page.getByText(/One light on the headland/)).toBeHidden({
			timeout: 30_000,
		});
		await page.getByRole("button", { name: "Save Game", exact: true }).click();
		await expect(page.getByText("Game saved.", { exact: true })).toBeVisible();
		await page.getByRole("button", { name: "Exit play" }).click();
		await expect(page.locator("canvas")).toHaveCount(0);
		await page.getByRole("button", { name: "Play The Beacon Relay" }).click();
		await page.getByRole("button", { name: "Continue", exact: true }).click();
		await expect(page.locator(".three-runtime-hud")).toContainText(
			"Lantern Head",
		);
		await expect(page.locator(".three-model-error")).toHaveCount(0);
		expect(failures).toEqual([]);
	} finally {
		server.kill();
		await rm(dir, { recursive: true, force: true });
	}
});
