import {
	createAdventure,
	createScene,
	type GameArea,
	type ObjectDefinition,
	placeObject,
} from "../engine/index.js";

/** A playable delivery from the salt market at sunset to the night watch on the headland. */
export function createBeaconRelay() {
	const project = createAdventure("The Beacon Relay", {
		id: "salt-market",
		name: "Salt Market",
		spawn: { x: 10, y: 3 },
		theme: { atmosphere: "golden-hour", fog: { near: 15, far: 58 } },
	});
	const quay = project.areas[0];
	const headland = createScene({
		id: "headland",
		name: "Lantern Head",
		spawn: { x: 10, y: 10 },
		theme: { atmosphere: "blue-hour", fog: { near: 18, far: 65 } },
	});
	project.areas.push(headland);
	project.player.name = "The post mare";
	project.player.threeVisual = { mode: "asset", assetId: "mere-courser" };
	project.camera.three = {
		...project.camera.three,
		style: "thirdPerson",
		distance: 5.8,
		height: 1.6,
		lookAtHeight: 1.15,
		pitchDegrees: 15,
	};
	for (const area of project.areas) {
		area.overlayTiles = [];
		for (const tile of area.terrainTiles) {
			const coast =
				area === quay
					? 14 + Math.round(Math.cos(tile.y * 0.55))
					: 4 + Math.round(Math.sin(tile.y * 0.7));
			const inland = area === quay ? coast - tile.x : tile.x - coast;
			if (inland < 0) tile.tileId = "water";
			else if (inland === 0) tile.tileId = "sand";
			else tile.tileId = Math.abs(tile.x - 10) <= 1 ? "dirt" : "grass";
		}
	}

	function define(
		id: string,
		name: string,
		assetId: string,
		options: Partial<ObjectDefinition> = {},
	) {
		project.objects.push({
			id,
			name,
			category: "prop",
			widthTiles: 1,
			heightTiles: 1,
			blocksMovement: true,
			threeVisual: { mode: "asset", assetId },
			...options,
		});
	}
	define("cottage", "Customs house", "mere-lane-cottage");
	define("stall", "Sailmaker's stall", "world-stall");
	define("lamp", "Horn lantern", "mere-lantern");
	define("tower", "Signal tower", "mere-watchtower");
	define("bank", "Coastal scrub", "mere-lane-bank", { blocksMovement: false });
	define("tree", "Wind-shaped ash", "mere-lane-ash");
	define("rock", "Schist outcrop", "mere-crag");
	define("barrel", "Salt cask", "world-barrel");
	define("boat", "Ferry at anchor", "mere-skiff");
	define("dispatch", "Harbour dispatch chest", "world-chest", {
		category: "container",
		defaultBehaviour: {
			type: "container",
			once: true,
			contents: [{ itemId: "lens", quantity: 1 }],
		},
		defaultInteraction: {
			type: "object_behaviour",
			activationMode: "on_interact",
			prompt: "Collect the beacon lens",
		},
	});
	define("gate", "Headland waypost", "world-sign", {
		category: "door",
		defaultBehaviour: {
			type: "door",
			requiredItemId: "lens",
			targetAreaId: headland.id,
			targetEventBlockId: headland.eventBlocks[0].id,
		},
		defaultInteraction: {
			type: "object_behaviour",
			activationMode: "on_interact",
			prompt: "Carry the lens to Lantern Head",
		},
	});
	define("return", "Salt Market waypost", "world-sign", {
		category: "door",
		defaultBehaviour: {
			type: "door",
			targetAreaId: quay.id,
			targetEventBlockId: quay.eventBlocks[0].id,
		},
		defaultInteraction: {
			type: "object_behaviour",
			activationMode: "on_interact",
			prompt: "Return to Salt Market",
		},
	});
	function dress(
		area: GameArea,
		definition: string,
		cells: [number, number][],
	) {
		for (const [x, y] of cells)
			placeObject(project, area.id, definition, {
				id: `${area.id}-${definition}-${x}-${y}`,
				x,
				y,
			});
	}
	dress(quay, "cottage", [[5, 7]]);
	dress(quay, "stall", [[5, 2]]);
	dress(quay, "tower", [[10, 13]]);
	dress(quay, "lamp", [
		[8, 4],
		[12, 8],
		[9, 10],
	]);
	dress(quay, "barrel", [
		[7, 3],
		[6, 4],
		[4, 11],
	]);
	dress(quay, "boat", [[17, 7]]);
	dress(quay, "tree", [
		[2, 11],
		[2, 4],
		[6, 12],
	]);
	dress(quay, "bank", [
		[1, 8],
		[12, 12],
		[14, 4],
	]);
	dress(quay, "rock", [
		[13, 13],
		[15, 1],
	]);
	placeObject(project, quay.id, "dispatch", { id: "lens-chest", x: 11, y: 3 });
	placeObject(project, quay.id, "gate", { id: "signal-gate", x: 10, y: 9 });
	dress(headland, "tower", [[10, 3]]);
	dress(headland, "cottage", [[16, 6]]);
	dress(headland, "lamp", [
		[8, 6],
		[12, 6],
		[12, 10],
	]);
	dress(headland, "tree", [
		[16, 2],
		[18, 10],
	]);
	dress(headland, "rock", [
		[4, 7],
		[6, 2],
		[3, 13],
	]);
	dress(headland, "bank", [
		[6, 10],
		[15, 3],
		[14, 11],
	]);
	dress(headland, "boat", [[2, 5]]);
	placeObject(project, headland.id, "return", {
		id: "return-waypost",
		x: 9,
		y: 11,
	});
	project.items.push({
		id: "lens",
		name: "Beacon lens",
		description: "Amber glass in a padded dispatch case.",
		category: "key",
		stackable: false,
	});
	project.trackedQuestId = "relay";
	project.quests.push({
		id: "relay",
		name: "The last light",
		status: "active",
		objectiveMode: "sequence",
		objectives: [
			{
				id: "collect",
				description: "Collect the lens from the chest beside the mare (E).",
				condition: { type: "has_item", itemId: "lens", quantity: 1 },
			},
			{
				id: "deliver",
				description: "Follow the lanterns to the waypost below the tower (E).",
				condition: { type: "enter_area", areaId: headland.id },
			},
		],
		completionMessage: "Lens delivered. The night ferry can sail.",
		completionActions: [{ type: "play_cutscene", cutsceneId: "first-light" }],
	});
	project.cutscenes.push({
		id: "first-light",
		name: "First light",
		backgroundImageId: "forest_path",
		text: "A light for the night ferry.",
		cinematic: {
			areaId: headland.id,
			shots: [
				{
					id: "arrival",
					durationMs: 2200,
					from: {
						position: { x: -6, y: 3, z: 5 },
						lookAt: { x: 0, y: 1, z: 2 },
					},
					to: { position: { x: -5, y: 2, z: 4 }, lookAt: { x: 0, y: 1, z: 1 } },
					ease: "smooth",
				},
				{
					id: "light",
					durationMs: 2600,
					from: {
						position: { x: -7, y: 2, z: 1 },
						lookAt: { x: 0, y: 4, z: -4 },
					},
					to: {
						position: { x: -8, y: 4, z: 3 },
						lookAt: { x: 0, y: 5, z: -4 },
					},
					ease: "smooth",
				},
			],
			cues: [
				{
					type: "subtitle",
					startMs: 300,
					durationMs: 4100,
					speaker: "The night watch",
					text: "There. One light on the headland, and the ferry knows her way home.",
				},
			],
		},
	});
	return project;
}
