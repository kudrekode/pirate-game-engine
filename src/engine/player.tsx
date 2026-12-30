import { useState } from "react";
import { createRoot } from "react-dom/client";
import { cloneProject } from "../data/migrateProject";
import type { GameSaveStorage } from "../runtime/gameSave";
import { RuntimePanel } from "../runtime/RuntimePanel";
import type { GameProject } from "../types/game";
import "../editorTheme.css";
import "../styles.css";
import "./player.css";

const mounted = new WeakSet<HTMLElement>();

function EmbeddedPlayer(props: {
	project: GameProject;
	saveStorage?: GameSaveStorage;
	exit: () => void;
}) {
	const [controls, setControls] = useState(false);
	return (
		<div className="embedded-adventure" data-controls={controls}>
			<RuntimePanel
				project={props.project}
				initialMode="3d"
				saveStorage={props.saveStorage}
				exitLabel="Exit play"
				onClose={props.exit}
			/>
			<button
				type="button"
				className="embedded-controls"
				aria-pressed={controls}
				onClick={() => setControls(!controls)}
			>
				Play controls
			</button>
		</div>
	);
}

/** Mounts the editor's playable runtime in a DOM element. The caller owns the host. */
export function mountAdventure(
	host: HTMLElement,
	project: GameProject,
	options: {
		onExit?: () => void;
		saveStorage?: GameSaveStorage;
	} = {},
): () => void {
	if (mounted.has(host))
		throw new Error(
			"Dispose the current adventure before reusing this element.",
		);
	const snapshot = cloneProject(project);
	const root = createRoot(host);
	mounted.add(host);
	let live = true;
	function dispose() {
		if (!live) return;
		live = false;
		root.unmount();
		mounted.delete(host);
	}
	root.render(
		<EmbeddedPlayer
			project={snapshot}
			saveStorage={options.saveStorage}
			exit={() => {
				dispose();
				options.onExit?.();
			}}
		/>,
	);
	return dispose;
}
