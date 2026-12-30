import {
	type AreaTemplateId,
	createAreaFromTemplate,
} from "../data/areaTemplates";
import { blankProject } from "../data/blankProject";
import { cloneProject } from "../data/migrateProject";
import type {
	AreaThemeConfig,
	GameArea,
	GameProject,
	ObjectInstance,
} from "../types/game";

export { importProjectJson } from "../data/projectImport";
export { type ValidationIssue, validateProject } from "../data/validateProject";
export type {
	GameArea,
	GameProject,
	Interaction,
	ObjectBehaviour,
	ObjectDefinition,
} from "../types/game";

export type SceneOptions = {
	id: string;
	name: string;
	template?: AreaTemplateId;
	spawn?: { x: number; y: number };
	theme?: AreaThemeConfig;
};

function checkCell(area: GameArea, { x, y }: { x: number; y: number }) {
	if (
		!Number.isInteger(x) ||
		!Number.isInteger(y) ||
		x < 0 ||
		y < 0 ||
		x >= area.width ||
		y >= area.height
	)
		throw new RangeError(
			`Use integer coordinates inside the ${area.width} × ${area.height} grid in ${area.id}. Received (${x}, ${y}).`,
		);
}

/** Creates ordinary editable area data with an entry spawn, including for blank maps. */
export function createScene(options: SceneOptions): GameArea {
	if (!options.id.trim() || !options.name.trim())
		throw new Error("A scene needs an id and a name.");
	const area = createAreaFromTemplate(
		options.template ?? "outdoor",
		options.id,
		options.name,
	);
	const point = options.spawn ??
		area.eventBlocks[0] ?? {
			x: Math.floor(area.width / 2),
			y: Math.floor(area.height / 2),
		};
	checkCell(area, point);
	area.eventBlocks = [
		{
			id: `${area.id}_spawn`,
			name: "Entry",
			kind: "spawn",
			tag: "entry",
			x: point.x,
			y: point.y,
		},
	];
	area.theme = { ...area.theme, ...options.theme };
	return area;
}

/** A fresh GameProject with the same defaults and progression contract as the editor. */
export function createAdventure(
	name: string,
	scene: SceneOptions = { id: "area_main", name: "Main Area" },
): GameProject {
	if (!name.trim()) throw new Error("A project needs a name.");
	const project = cloneProject(blankProject);
	const area = createScene(scene);
	project.metadata.name = name.trim();
	project.areas = [area];
	project.activeAreaId = area.id;
	project.progression = [
		{
			id: "step_spawn_player",
			action: {
				type: "spawn_player",
				areaId: area.id,
				eventBlockId: area.eventBlocks[0].id,
			},
		},
	];
	return project;
}

/** Places a definition with editable instance overrides. Invalid input leaves the area untouched. */
export function placeObject(
	project: GameProject,
	areaId: string,
	definitionId: string,
	placement: Omit<ObjectInstance, "areaId" | "objectDefinitionId">,
): ObjectInstance {
	const area = project.areas.find((candidate) => candidate.id === areaId);
	if (!area) throw new Error(`Unknown area "${areaId}".`);
	const definition = project.objects.find(
		(candidate) => candidate.id === definitionId,
	);
	if (!definition)
		throw new Error(`Unknown object definition "${definitionId}".`);
	checkCell(area, placement);
	const width = placement.widthTiles ?? definition.widthTiles;
	const height = placement.heightTiles ?? definition.heightTiles;
	if (
		!Number.isInteger(width) ||
		width < 1 ||
		!Number.isInteger(height) ||
		height < 1 ||
		placement.x + width > area.width ||
		placement.y + height > area.height
	)
		throw new RangeError(
			`The footprint of "${placement.id}" must fit inside ${areaId} using whole, positive tile dimensions.`,
		);
	if (
		!placement.id.trim() ||
		[
			area.objects,
			area.npcs,
			area.structures,
			area.pickups,
			area.eventBlocks,
		].some((entities) => entities.some((entity) => entity.id === placement.id))
	)
		throw new Error(
			`Placement id "${placement.id}" must be nonempty and unique in ${areaId}.`,
		);
	const object: ObjectInstance = {
		blocksMovement: definition.blocksMovement,
		...placement,
		widthTiles: width,
		heightTiles: height,
		areaId,
		objectDefinitionId: definitionId,
	};
	area.objects.push(object);
	return object;
}
