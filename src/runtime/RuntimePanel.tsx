import type Phaser from "phaser";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import type { GameArea, GameProject } from "../types/game";
import type { AdventureScene } from "./AdventureScene";
import { getPlayerCombatStats, type RuntimeCombatHudState } from "./combat";
import type { RuntimeDebugEvent } from "./debugLog";
import {
	createGameSave,
	type GameSave,
	type GameSaveStorage,
	loadGameSave,
	storeGameSave,
} from "./gameSave";
import { InventoryPanel } from "./InventoryPanel";
import {
	QuestObjectiveTracker,
	useQuestPresentation,
} from "./QuestPresentation";
import type { QuestView } from "./questEngine";
import { getCurrencyHudEntries } from "./runtimeHud";
import {
	createRuntimeSession,
	type RuntimeSessionState,
} from "./runtimeSession";
import type { RuntimeShopPanelState } from "./shopRuntime";
import type { StoryDebugSnapshot } from "./storyRuntime";
import { ThreeRuntimePanel } from "./three/ThreeRuntimePanel";
import { CinematicRendererOwner } from "./three/threeRendererOwner";
import {
	InventoryNotifications,
	useInventoryPresentation,
} from "./useInventoryPresentation";

const RUNTIME_SCREEN_WIDTH = 640;
const RUNTIME_SCREEN_HEIGHT = 480;

type RuntimePanelProps = {
	exitLabel?: string;
	saveStorage?: GameSaveStorage;
	initialMode?: "2d" | "3d";
	project: GameProject;
	onClose: () => void;
	onStoryDebug?: (snapshot: StoryDebugSnapshot) => void;
};

export function RuntimePanel(props: RuntimePanelProps) {
	const [entry, setEntry] = useState(() => {
		try {
			const save = loadGameSave(
				props.project,
				props.saveStorage ?? localStorage,
			);
			return { save, choosing: !!save, error: "" };
		} catch (error) {
			return {
				save: null,
				choosing: true,
				error:
					error instanceof Error ? error.message : "Could not read save game.",
			};
		}
	});
	const [continued, setContinued] = useState<GameSave | undefined>();
	if (entry.choosing)
		return (
			<section className="runtime-panel">
				<div className="runtime-toolbar">
					<strong>{props.project.metadata.name}</strong>
					<button type="button" onClick={props.onClose}>
						{props.exitLabel ?? "Back to Edit"}
					</button>
				</div>
				<div className="runtime-entry">
					<h2>Ready to play</h2>
					{entry.error && <p role="alert">{entry.error}</p>}
					{entry.save && (
						<button
							type="button"
							onClick={() => {
								setContinued(entry.save ?? undefined);
								setEntry({ ...entry, choosing: false });
							}}
						>
							Continue
						</button>
					)}
					<button
						type="button"
						onClick={() => {
							setContinued(undefined);
							setEntry({ ...entry, choosing: false });
						}}
					>
						New Game
					</button>
					<p>
						New Game keeps your previous save. Save Game will ask before
						replacing it.
					</p>
				</div>
			</section>
		);
	return (
		<RuntimePlayPanel
			{...props}
			initialSave={continued}
			protectPreviousSave={!continued && (!!entry.save || !!entry.error)}
		/>
	);
}

function encounterStart(project: GameProject, area: GameArea | undefined) {
	if (!area?.encounter) return undefined;
	const spawn = area.eventBlocks.find((b) => b.kind === "spawn");
	const session = createRuntimeSession(project);
	session.currentAreaId = area.id;
	session.playerPosition = {
		x: spawn?.x ?? Math.floor(area.width / 2),
		y: spawn?.y ?? Math.floor(area.height / 2),
	};
	session.equippedWeaponId = area.encounter.weaponItemId;
	return createGameSave(project, session);
}

function RuntimePlayPanel({
	project,
	exitLabel = "Back to Edit",
	onClose,
	onStoryDebug,
	saveStorage,
	initialMode = "2d",
	initialSave,
	protectPreviousSave,
}: RuntimePanelProps & {
	initialSave?: GameSave;
	protectPreviousSave: boolean;
}) {
	const encounters = project.areas.filter((area) => area.encounter);
	const [trialId, setTrialId] = useState<string | undefined>(
		initialSave?.player.areaId ?? encounters[0]?.id,
	);
	const trial = encounters.find((area) => area.id === trialId);
	const PlayRenderer = trial ? CinematicRendererOwner : Fragment;
	const [resumeSave, setResumeSave] = useState(
		() => initialSave ?? encounterStart(project, trial),
	);
	const hasSave = useRef(!!initialSave || protectPreviousSave);
	const [protectSave, setProtectSave] = useState(protectPreviousSave);
	const [saveMessage, setSaveMessage] = useState("");
	const [phaserState, setPhaserState] = useState<"loading" | "ready" | "error">(
		"loading",
	);
	const [replacePending, setReplacePending] = useState(false);
	const saveSessionRef = useRef<(() => RuntimeSessionState) | null>(null);
	function saveGame(replace = false) {
		try {
			const session = saveSessionRef.current?.();
			if (!session) throw new Error("Game is still starting.");
			if (protectSave && !replace) {
				setReplacePending(true);
				return;
			}
			storeGameSave(
				project,
				createGameSave(project, session),
				saveStorage ?? localStorage,
			);
			hasSave.current = true;
			setProtectSave(false);
			setReplacePending(false);
			setSaveMessage("Game saved.");
		} catch (error) {
			setSaveMessage(
				error instanceof Error ? error.message : "Could not save game.",
			);
		}
	}
	function restartGame(next = trial) {
		setTrialId(next?.id);
		setResumeSave(encounterStart(project, next));
		setReplacePending(false);
		setProtectSave(next ? hasSave.current : true);
		setSaveMessage("");
		setRuntimeKey((key) => key + 1);
	}
	const containerRef = useRef<HTMLDivElement>(null);
	const sceneRef = useRef<AdventureScene | null>(null);
	const [playMode, setPlayMode] = useState<"2d" | "3d">(
		trial ? "3d" : initialMode,
	);
	const {
		inventory,
		updateInventory: setInventory,
		resetInventory,
		showItemFeedback,
		notices,
	} = useInventoryPresentation(project.gameState.inventory);
	const [isInventoryOpen, setIsInventoryOpen] = useState(false);
	const inventoryOpenRef = useRef(false);
	const [, refreshEquipment] = useState(0);
	const { quests, setQuests, resetQuests } =
		useQuestPresentation(showItemFeedback);
	const [isQuestPanelOpen, setIsQuestPanelOpen] = useState(false);
	const [shopState, setShopState] = useState<RuntimeShopPanelState | null>(
		null,
	);
	const [debugEvents, setDebugEvents] = useState<RuntimeDebugEvent[]>([]);
	const [runtimeKey, setRuntimeKey] = useState(0);
	const initialCombat = getPlayerCombatStats(project.player);
	const [combat, setCombat] = useState<RuntimeCombatHudState>({
		playerHealth: initialCombat.health,
		playerMaxHealth: initialCombat.maxHealth,
		gameOver: false,
	});

	const toggleInventory = useCallback(() => {
		const next = !inventoryOpenRef.current;
		if (!sceneRef.current?.setInventoryOpen(next)) return;
		inventoryOpenRef.current = next;
		setIsInventoryOpen(next);
	}, []);

	useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => {
			if (
				playMode !== "2d" ||
				event.repeat ||
				event.defaultPrevented ||
				(event.target instanceof HTMLElement &&
					/INPUT|TEXTAREA|SELECT/.test(event.target.tagName))
			)
				return;
			if (event.key.toLowerCase() === "i") {
				event.preventDefault();
				toggleInventory();
			}
			if (event.key.toLowerCase() === "j") {
				setIsQuestPanelOpen((isOpen) => !isOpen);
			}
		};

		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [playMode, toggleInventory]);

	useEffect(() => {
		// Restart signal for Phaser sessions.
		void runtimeKey;
		if (!containerRef.current || playMode !== "2d") {
			return undefined;
		}
		void runtimeKey;

		resetInventory(
			resumeSave?.state.inventory ?? project.gameState.inventory ?? {},
		);
		inventoryOpenRef.current = false;
		setIsInventoryOpen(false);
		resetQuests([]);
		setShopState(null);
		setDebugEvents([]);
		setCombat({
			playerHealth: initialCombat.health,
			playerMaxHealth: initialCombat.maxHealth,
			gameOver: false,
		});

		let restoringQuests = !!resumeSave;
		const presentQuests = (next: QuestView[]) => {
			if (restoringQuests) {
				resetQuests(next);
				restoringQuests = false;
			} else setQuests(next);
		};
		const host = containerRef.current;
		let active = true;
		let game: Phaser.Game | undefined;
		setPhaserState("loading");
		Promise.all([import("phaser"), import("./AdventureScene")])
			.then(([{ default: Phaser }, { AdventureScene }]) => {
				if (!active) return;
				const scene = new AdventureScene(
					project,
					setInventory,
					presentQuests,
					setShopState,
					setCombat,
					setDebugEvents,
					showItemFeedback,
					resumeSave,
					onStoryDebug,
				);
				sceneRef.current = scene;
				saveSessionRef.current = () => scene.getSaveSession();
				game = new Phaser.Game({
					type: Phaser.AUTO,
					parent: host,
					width: RUNTIME_SCREEN_WIDTH,
					height: RUNTIME_SCREEN_HEIGHT,
					backgroundColor: "#111827",
					scene: [scene],
					scale: {
						mode: Phaser.Scale.FIT,
						autoCenter: Phaser.Scale.CENTER_BOTH,
					},
				});
				setPhaserState("ready");
			})
			.catch(() => {
				if (!active) return;
				sceneRef.current = null;
				saveSessionRef.current = null;
				setPhaserState("error");
			});
		return () => {
			active = false;
			game?.destroy(true);
			sceneRef.current = null;
			saveSessionRef.current = null;
		};
	}, [
		initialCombat.health,
		initialCombat.maxHealth,
		playMode,
		project,
		runtimeKey,
		resumeSave,
		resetInventory,
		resetQuests,
		setInventory,
		setQuests,
		showItemFeedback,
		onStoryDebug,
	]);

	const currencyHudEntries = getCurrencyHudEntries(project, inventory);
	const activeQuests = quests.filter((quest) => quest.status === "active");
	const completedQuests = quests.filter(
		(quest) => quest.status === "completed",
	);
	const activeShop = shopState
		? project.shops.find((shop) => shop.id === shopState.shopId)
		: undefined;
	const shopCurrency = activeShop
		? project.items.find((item) => item.id === activeShop.currencyItemId)
		: undefined;

	function renderQuest(quest: QuestView) {
		return (
			<div className="quest-runtime-entry" key={quest.id}>
				<strong>{quest.name}</strong>
				{quest.description ? <p>{quest.description}</p> : null}
				<div className="quest-runtime-objectives">
					{quest.objectives.map((objective) => (
						<span key={objective.id}>
							[{objective.complete ? "x" : " "}] {objective.description}
						</span>
					))}
				</div>
			</div>
		);
	}

	return (
		<section className="runtime-panel">
			<div className="runtime-toolbar-shell">
				<div className="runtime-toolbar">
					<div>
						<strong className="play-mode-badge">Playing</strong>
						<span>{project.metadata.name}</span>
					</div>
					<div className="runtime-mode-selector">
						<button
							className={playMode === "2d" ? "selected" : ""}
							onClick={() => {
								if (playMode !== "2d") {
									setPlayMode("2d");
									setProtectSave(true);
									setSaveMessage("");
								}
							}}
							type="button"
						>
							Play 2D
						</button>
						<button
							className={playMode === "3d" ? "selected" : ""}
							onClick={() => {
								if (playMode !== "3d") {
									setPlayMode("3d");
									setProtectSave(true);
									setSaveMessage("");
								}
							}}
							type="button"
						>
							Play 3D Experimental
						</button>
					</div>
					{encounters.length > 0 && playMode === "2d" && (
						<>
							<label>
								Encounter{" "}
								<select
									aria-label="Encounter"
									value={trialId}
									onChange={(event) =>
										restartGame(
											encounters.find((area) => area.id === event.target.value),
										)
									}
								>
									{encounters.map((area) => (
										<option key={area.id} value={area.id}>
											{area.name}
										</option>
									))}
								</select>
							</label>
							<button type="button" onClick={() => restartGame()}>
								Reset encounter
							</button>
						</>
					)}
					<button type="button" onClick={() => saveGame()}>
						Save Game
					</button>
					<button onClick={onClose} type="button">
						{exitLabel}
					</button>
				</div>
				<div className="runtime-save-status" role="status">
					{saveMessage}
				</div>
				{replacePending && (
					<div
						role="dialog"
						aria-label="Replace saved game"
						className="runtime-save-confirm"
					>
						<p>Replace your previous saved progress with this game?</p>
						<button type="button" onClick={() => saveGame(true)}>
							Replace save
						</button>
						<button type="button" onClick={() => setReplacePending(false)}>
							Cancel
						</button>
					</div>
				)}
			</div>
			<div className="runtime-stage">
				{playMode === "3d" ? (
					<PlayRenderer>
						<ThreeRuntimePanel
							onSelectEncounter={restartGame}
							key={runtimeKey}
							onRestart={restartGame}
							initialSave={resumeSave}
							saveSessionRef={saveSessionRef}
							onStoryDebug={onStoryDebug}
							project={project}
						/>
					</PlayRenderer>
				) : (
					<>
						{phaserState === "loading" && (
							<p role="status">Loading 2D runtime…</p>
						)}
						{phaserState === "error" && (
							<p role="alert">
								The 2D runtime could not start.{" "}
								<button
									type="button"
									onClick={() => setRuntimeKey((key) => key + 1)}
								>
									Retry 2D runtime
								</button>
							</p>
						)}
						<div className="phaser-host" ref={containerRef} />
						<div className="inventory-hud">
							<button type="button" onClick={toggleInventory}>
								Inventory <kbd>I</kbd>
							</button>
							{currencyHudEntries.length > 0 ? (
								currencyHudEntries.map((entry) => (
									<span key={entry.id}>
										{entry.name}: {entry.quantity}
									</span>
								))
							) : (
								<span>Currency: none</span>
							)}
						</div>
						<div className="combat-hud">
							<strong>
								Health {combat.playerHealth}/{combat.playerMaxHealth}
							</strong>
							{combat.recentEnemy ? (
								<span>
									{combat.recentEnemy.name} {combat.recentEnemy.health}/
									{combat.recentEnemy.maxHealth}
								</span>
							) : (
								<span>Space: attack</span>
							)}
						</div>
						{combat.gameOver ? (
							<button
								className="runtime-restart-button"
								onClick={() => restartGame()}
								type="button"
							>
								Restart
							</button>
						) : null}
						<details className="runtime-debug-log">
							<summary>Flow Log ({debugEvents.length})</summary>
							<div className="runtime-debug-events">
								{debugEvents.length > 0 ? (
									debugEvents.map((event) => (
										<div className="runtime-debug-event" key={event.id}>
											{event.message}
										</div>
									))
								) : (
									<p>No events yet.</p>
								)}
							</div>
						</details>
						<QuestObjectiveTracker project={project} quests={quests} />
						<InventoryNotifications items={project.items} notices={notices} />
						{isInventoryOpen && (
							<InventoryPanel
								items={project.items}
								inventory={inventory}
								equippedWeaponId={sceneRef.current?.getEquippedWeaponId()}
								onEquipWeapon={(itemId) => {
									if (sceneRef.current?.equipWeapon(itemId))
										refreshEquipment((v) => v + 1);
								}}
								onClose={toggleInventory}
							/>
						)}
						{isQuestPanelOpen ? (
							<aside className="quest-panel">
								<div className="inventory-heading">
									<strong>Quests</strong>
									<span>Press J to close</span>
								</div>
								<div className="quest-runtime-section">
									<strong>Active Quests</strong>
									{activeQuests.length > 0 ? (
										activeQuests.map(renderQuest)
									) : (
										<p>No active quests.</p>
									)}
								</div>
								<div className="quest-runtime-section">
									<strong>Completed Quests</strong>
									{completedQuests.length > 0 ? (
										completedQuests.map(renderQuest)
									) : (
										<p>No completed quests.</p>
									)}
								</div>
							</aside>
						) : null}
						{activeShop && shopState ? (
							<aside className="shop-panel">
								<div className="inventory-heading">
									<strong>{activeShop.name}</strong>
									<button
										onClick={() => sceneRef.current?.closeShop()}
										type="button"
									>
										Close
									</button>
								</div>
								<p className="shop-currency">
									{shopCurrency?.name ?? activeShop.currencyItemId}:{" "}
									{inventory[activeShop.currencyItemId] ?? 0}
								</p>
								{shopState.message ? (
									<p className="validation-message">{shopState.message}</p>
								) : null}
								<div className="inventory-list">
									{activeShop.entries.map((entry) => {
										const item = project.items.find(
											(candidate) => candidate.id === entry.itemId,
										);
										const stock =
											entry.stock === undefined
												? undefined
												: (shopState.stockByEntryId[entry.id] ?? 0);
										const disabled = stock !== undefined && stock <= 0;
										return (
											<div className="shop-row" key={entry.id}>
												<span>
													<strong>{item?.name ?? entry.itemId}</strong>
													<small>
														Price: {entry.buyPrice}
														{stock !== undefined ? ` | Stock: ${stock}` : ""}
													</small>
												</span>
												<button
													disabled={disabled}
													onClick={() =>
														sceneRef.current?.buyShopEntry(entry.id)
													}
													type="button"
												>
													Buy
												</button>
											</div>
										);
									})}
									{activeShop.entries.length === 0 ? (
										<p className="inventory-empty">No shop entries.</p>
									) : null}
								</div>
							</aside>
						) : null}
					</>
				)}
			</div>
		</section>
	);
}
