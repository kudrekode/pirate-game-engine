import { createHash } from "node:crypto";
import {
	copyFile,
	mkdir,
	mkdtemp,
	readdir,
	readFile,
	rename,
	rm,
	writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { zipSync } from "fflate";
import ts from "typescript";
import { build } from "vite";

const root = fileURLToPath(new URL("../../", import.meta.url));
const { version } = JSON.parse(
	await readFile(join(root, "package.json"), "utf8"),
);
const name = `adventure-game-builder-${version}`;
const staging = await mkdtemp(join(tmpdir(), "adventure-preview-"));
const www = join(staging, "www");
const packages = new Set();

async function copy(source, destination) {
	await mkdir(dirname(destination), { recursive: true });
	await copyFile(source, destination);
}
async function collect(directory, archive, prefix = "") {
	for (const entry of await readdir(directory, { withFileTypes: true })) {
		const key = prefix + entry.name;
		const path = join(directory, entry.name);
		if (entry.isDirectory()) await collect(path, archive, `${key}/`);
		else archive[key] = new Uint8Array(await readFile(path));
	}
}
try {
	await build({
		root,
		configFile: false,
		publicDir: false,
		resolve: { alias: { "@": join(root, "src") } },
		define: { "process.env.NODE_ENV": JSON.stringify("production") },
		plugins: [
			react(),
			tailwindcss(),
			{
				name: "preview-dependency-notices",
				generateBundle(_options, bundle) {
					for (const chunk of Object.values(bundle)) {
						if (chunk.type !== "chunk") continue;
						for (const id of Object.keys(chunk.modules)) {
							const dir = id
								.replaceAll("\\", "/")
								.replaceAll("\0", "")
								.match(/^(.*\/node_modules\/(?:@[^/]+\/)?[^/?]+)/)?.[1];
							if (dir) packages.add(dir);
						}
					}
				},
			},
		],
		build: {
			outDir: www,
			emptyOutDir: false,
			lib: {
				entry: {
					index: join(root, "src/engine/index.ts"),
					player: join(root, "src/engine/player.tsx"),
				},
				formats: ["es"],
				fileName: (_, entry) => `engine/${entry}.js`,
				cssFileName: "player",
			},
		},
	});
	for (const file of ["index.html", "launch.js"])
		await copy(join(root, "tools/preview", file), join(www, file));
	await copy(join(root, "tools/preview/serve.mjs"), join(staging, "serve.mjs"));
	await copy(
		join(root, "docs/TESTER_PREVIEW.md"),
		join(staging, "START-HERE.md"),
	);
	// Keep the example editable in a plain text editor and executable by a browser.
	await mkdir(join(www, "examples"));
	// Let Node import the same native browser modules to validate the exported projects.
	await writeFile(join(www, "package.json"), '{"type":"module"}\n');
	const api = await import(pathToFileURL(join(www, "engine/index.js")).href);
	for (const [file, factory] of [
		["harbourStarter", "createHarbourStarter"],
		["beaconRelay", "createBeaconRelay"],
	]) {
		const source = await readFile(
			join(root, `src/examples/${file}.ts`),
			"utf8",
		);
		const js = ts.transpileModule(source, {
			compilerOptions: {
				target: ts.ScriptTarget.ES2022,
				module: ts.ModuleKind.ESNext,
			},
		}).outputText;
		const example = join(www, `examples/${file}.js`);
		await writeFile(example, js);
		const module = await import(pathToFileURL(example).href);
		const json = JSON.stringify(module[factory](), null, 2);
		api.importProjectJson(json);
		await writeFile(join(www, `examples/${file}.project.json`), json);
	}
	const art = join(root, "public/assets");
	for (const file of await readdir(join(art, "world-kit"))) {
		if (file.endsWith(".glb") || file === "PROVENANCE.md")
			await copy(
				join(art, "world-kit", file),
				join(www, "assets/world-kit", file),
			);
	}
	for (const file of [
		"horse.glb",
		"courser-actions.glb",
		"watchtower.glb",
		"lantern.glb",
		"crag.glb",
		"skiff.glb",
		"blue-hour-ground.jpg",
		"blue-hour-sky.jpg",
		"mere-sky.jpg",
		"cottage-lane/cottage.glb",
		"cottage-lane/ash.glb",
		"cottage-lane/ash-far.glb",
		"cottage-lane/bank.glb",
	]) {
		await copy(
			join(art, "hollow-kingdom", file),
			join(www, "assets/hollow-kingdom", file),
		);
	}
	await copy(
		join(root, "src/editor/fonts/OFL-Inter.txt"),
		join(staging, "notices/Inter.txt"),
	);
	// Tailwind contributes CSS, so it has no JavaScript module in the chunks above.
	packages.add(join(root, "node_modules/tailwindcss"));
	for (const dir of packages) {
		const pkg = JSON.parse(await readFile(join(dir, "package.json"), "utf8"));
		const notices = (await readdir(dir)).filter((file) =>
			/^(license|licence|notice|copying)(\.|$)/i.test(file),
		);
		for (const file of notices)
			await copy(
				join(dir, file),
				join(staging, "notices", pkg.name, pkg.version, file),
			);
	}
	const files = Object.create(null);
	await collect(staging, files);
	const bytes = zipSync(files, { level: 6, mtime: new Date(2000, 0, 1) });
	const output = resolve(root, "release");
	await mkdir(output, { recursive: true });
	const zip = join(output, `${name}.zip`);
	const digest = createHash("sha256").update(bytes).digest("hex");
	const pending = join(output, `.${name}-${process.pid}.zip`);
	await writeFile(pending, bytes);
	await rename(pending, zip);
	await writeFile(`${zip}.sha256`, `${digest}  ${basename(zip)}\n`);
	console.log(
		`Packed ${Object.keys(files).length} files in ${zip} (${bytes.length} bytes)\nSHA-256 ${digest}`,
	);
} finally {
	await rm(staging, { recursive: true, force: true });
}
