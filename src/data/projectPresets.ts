import { createBeaconRelay } from "../examples/beaconRelay";
import { createHarbourStarter } from "../examples/harbourStarter";
import type { GameProject } from "../types/game";
import { blankProject, createCleanArea } from "./blankProject";
import { defaultProject } from "./defaultProject";
import { cloneProject } from "./migrateProject";

export { blankProject } from "./blankProject";

const demoStartArea = createCleanArea("area_demo_blank", "Blank Demo Area");
const fullDemoProject = cloneProject(defaultProject);

export const demoProject: GameProject = {
	...fullDemoProject,
	areas: [demoStartArea, ...fullDemoProject.areas],
	activeAreaId: demoStartArea.id,
};

export type ProjectPresetId = "blank" | "demo" | "harbour" | "beacon";

export const projectPresets = [
	{ id: "blank", label: "Blank Project", project: blankProject },
	{ id: "demo", label: "Demo Project", project: demoProject },
	{
		id: "harbour",
		label: "Harbour Starter (3D)",
		get project() {
			return createHarbourStarter();
		},
	},
	{
		id: "beacon",
		label: "The Beacon Relay (3D)",
		get project() {
			return createBeaconRelay();
		},
	},
] satisfies { id: ProjectPresetId; label: string; project: GameProject }[];

export function createProjectFromPreset(id: ProjectPresetId): GameProject {
	return cloneProject(
		(projectPresets.find((preset) => preset.id === id) ?? projectPresets[0])
			.project,
	);
}
