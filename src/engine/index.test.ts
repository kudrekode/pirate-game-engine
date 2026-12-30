import { describe, expect, it } from "vitest";
import { createBeaconRelay } from "../examples/beaconRelay";
import { createHarbourStarter } from "../examples/harbourStarter";
import { runRuntimeObjectBehaviour } from "../runtime/runtimeObjectInteractions";
import { createRuntimeSession } from "../runtime/runtimeSession";
import {
	createAdventure,
	importProjectJson,
	placeObject,
	validateProject,
} from "./index";

describe("preview authoring API", () => {
	it.each([
		createHarbourStarter,
		createBeaconRelay,
	])("round trips the playable example through the editor", (create) => {
		const project = create();
		expect(validateProject(project)).toEqual([]);
		const imported = importProjectJson(JSON.stringify(project));
		expect(imported.metadata).toEqual(project.metadata);
		expect(importProjectJson(JSON.stringify(imported))).toEqual(imported);
	});
	it("creates independent content and reports placement errors before changing an area", () => {
		const project = createHarbourStarter(),
			area = project.areas[0];
		const place = (id: string, x: number, definition = "notice") =>
			placeObject(project, area.id, definition, { id, x, y: 1 });
		expect(() => place("quayside-notice", 1)).toThrow(/unique/);
		expect(() => place("new-sign", 0.5)).toThrow(RangeError);
		expect(() =>
			placeObject(project, area.id, "notice", {
				id: "large-sign",
				x: area.width - 1,
				y: 1,
				widthTiles: 2,
			}),
		).toThrow(/footprint/);
		expect(() =>
			placeObject(project, "unknown", "notice", {
				id: "new-sign",
				x: 0,
				y: 0,
			}),
		).toThrow(/Unknown area/);
		expect(() => place("new-sign", 1, "missing")).toThrow(
			/Unknown object definition/,
		);
		expect(area.objects).toHaveLength(1);
		expect(place("new-sign", 3)).toMatchObject({
			blocksMovement: true,
			areaId: area.id,
		});
		expect(createHarbourStarter().areas[0].objects).toHaveLength(1);
		expect(() =>
			createAdventure("Camp", {
				id: "camp",
				name: "Camp",
				spawn: { x: -1, y: 0 },
			}),
		).toThrow(RangeError);
	});
	it("makes the lens unlock the waypost only in the current play session", () => {
		const project = createBeaconRelay();
		const session = createRuntimeSession(project);
		const objects = session.project.areas[0].objects;
		const chest = objects.find((obj) => obj.id === "lens-chest");
		const gate = objects.find((obj) => obj.id === "signal-gate");
		if (!chest || !gate) throw new Error("Missing relay placements");
		const events: string[] = [];
		const interact = (object: typeof chest) =>
			runRuntimeObjectBehaviour(session, object, (event) =>
				events.push(event.type),
			);
		interact(gate);
		expect(events).not.toContain("teleportRequested");
		interact(chest);
		interact(chest);
		expect(events.filter((type) => type === "containerOpened")).toHaveLength(1);
		interact(gate);
		expect(events).toContain("teleportRequested");
		expect(project.gameState.inventory).toEqual({});
	});
});
