const menu = document.querySelector("#menu");
const screen = document.querySelector("#screen");
const status = document.querySelector("#status");
let opening = false;

async function act(work) {
	if (opening) return;
	opening = true;
	status.textContent = "Opening project…";
	try {
		await work();
		status.textContent = "";
	} catch (error) {
		status.textContent = `Could not open project. ${error instanceof Error ? error.message : error}`;
	} finally {
		opening = false;
	}
}
async function play(project, opener) {
	const { mountAdventure } = await import("./engine/player.js");
	mountAdventure(screen, project, {
		onExit() {
			menu.hidden = false;
			opener.focus();
		},
	});
	menu.hidden = true;
}
async function starter() {
	return (await import("./examples/harbourStarter.js")).createHarbourStarter();
}
document.querySelector("#starter").onclick = (event) => {
	const opener = event.currentTarget;
	act(async () => play(await starter(), opener));
};
document.querySelector("#demo").onclick = (event) => {
	const opener = event.currentTarget;
	act(async () =>
		play(
			(await import("./examples/beaconRelay.js")).createBeaconRelay(),
			opener,
		),
	);
};
document.querySelector("#project-file").onchange = (event) => {
	const input = event.currentTarget;
	const file = input.files[0];
	input.value = "";
	if (file)
		act(async () => {
			const { importProjectJson } = await import("./engine/index.js");
			await play(importProjectJson(await file.text()), input);
		});
};
document.querySelector("#export").onclick = () =>
	act(async () => {
		const data = new Blob([JSON.stringify(await starter(), null, 2)], {
			type: "application/json",
		});
		const url = URL.createObjectURL(data);
		const link = document.createElement("a");
		link.href = url;
		link.download = "harbour-starter.project.json";
		link.click();
		setTimeout(() => URL.revokeObjectURL(url), 0);
	});
