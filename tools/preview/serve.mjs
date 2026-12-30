import { createReadStream } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("./www/", import.meta.url));
const files = new Map();
async function index(directory, prefix) {
	for (const entry of await readdir(directory, { withFileTypes: true })) {
		const path = join(directory, entry.name),
			url = `${prefix}/${entry.name}`;
		if (entry.isDirectory()) await index(path, url);
		else if (entry.isFile()) files.set(url, path);
	}
}
await index(root, "");
files.set("/", files.get("/index.html"));
const types = {
	".html": "text/html",
	".js": "text/javascript",
	".css": "text/css",
	".json": "application/json",
	".glb": "model/gltf-binary",
	".jpg": "image/jpeg",
	".png": "image/png",
	".woff2": "font/woff2",
};
const server = createServer(async (request, response) => {
	if (request.method !== "GET" && request.method !== "HEAD") {
		response.writeHead(405, { Allow: "GET, HEAD" }).end();
		return;
	}
	try {
		const path = files.get(
			decodeURIComponent(new URL(request.url, "http://localhost").pathname),
		);
		if (!path) {
			response.writeHead(404).end();
			return;
		}
		const { size } = await stat(path);
		response.writeHead(200, {
			"Content-Type": types[extname(path)] ?? "application/octet-stream",
			"Content-Length": size,
			"Cache-Control": "no-cache",
		});
		if (request.method === "HEAD") response.end();
		else
			createReadStream(path)
				.on("error", () => response.destroy())
				.pipe(response);
	} catch {
		if (!response.headersSent) response.writeHead(404);
		response.end();
	}
});
const requested = Number(process.argv[2] ?? 4173);
if (!Number.isInteger(requested) || requested < 0 || requested > 65535)
	throw new Error("Supply a port between 0 and 65535.");
server.on("error", (error) => {
	console.error(`Could not start the preview. ${error.message}`);
	if (error.code === "EADDRINUSE")
		console.error("Choose a free port, for example: node serve.mjs 4174");
	process.exitCode = 1;
});
server.listen(requested, "127.0.0.1", () =>
	console.log(
		`Open http://127.0.0.1:${server.address().port}/\nPress Ctrl+C to stop.`,
	),
);
