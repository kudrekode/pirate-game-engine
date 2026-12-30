import { createAdventure, placeObject } from "../engine/index.js";

export function createHarbourStarter() {
	const project = createAdventure("Harbour Starter", {
		id: "quay",
		name: "The Quay",
		spawn: { x: 10, y: 8 },
		theme: { atmosphere: "golden-hour" },
	});
	project.objects.push({
		id: "notice",
		name: "Harbour notice",
		category: "sign",
		widthTiles: 1,
		heightTiles: 1,
		blocksMovement: true,
		threeVisual: { mode: "asset", assetId: "world-sign" },
		defaultBehaviour: {
			type: "sign",
			text: "High water at dusk. Meet me by the steps.",
		},
		defaultInteraction: {
			type: "object_behaviour",
			activationMode: "on_interact",
			prompt: "Read the harbour notice",
		},
	});
	placeObject(project, "quay", "notice", {
		id: "quayside-notice",
		x: 10,
		y: 7,
	});
	return project;
}
