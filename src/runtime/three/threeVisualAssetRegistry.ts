import {
	GOLDEN_COMBAT_V1_ASSET,
	GOLDEN_COMBAT_V2_ASSET,
	GOLDEN_COMBAT_V3_ASSET,
	GOLDEN_INTERACTION_V1_ASSET,
	GOLDEN_MOVEMENT_V1_ASSET,
	GOLDEN_REFERENCE_HUMANOID_ASSET,
	GOLDEN_REFERENCE_IDLE_BAKED_ASSET,
	GOLDEN_REFERENCE_WALK_BAKED_ASSET,
	PROCEDURAL_MANNEQUIN_HAIR_V0_ASSET,
	PROCEDURAL_MANNEQUIN_V0_ASSET,
} from "@adventure-game-builder/three-asset-preview";

export type {
	ThreeCharacterAnimationMapping,
	ThreeCharacterAnimationState,
	ThreeVisualAssetCategory,
} from "@adventure-game-builder/three-asset-preview";

import type { ThreeVisualAssetDefinition as VisualAssetDefinition } from "@adventure-game-builder/three-asset-preview";
import {
	type AssetTraversalProfile,
	WORLD_ASSET_TRAVERSAL,
} from "../../data/worldAssetTraversal";
export type ThreeVisualAssetDefinition = VisualAssetDefinition & {
	traversal?: AssetTraversalProfile;
	/** Single-primitive distant scenery in the same local coordinates as this GLB. */
	distantModel?: VisualAssetDefinition;
	mountedSeat?: { height: number; node?: string };
	gaitSpeeds?: { walk: number; run: number };
	attackClipSources?: Record<string, string>;
	swordWard?: { assetId: string; clipName: string };
	variant?: AssetCreatorVariant;
	attachmentAsset?: ThreeVisualAssetDefinition;
};

import { characterAssetProblem } from "../../data/characterAssets";
import type { AssetCreatorVariant, CharacterGameAsset } from "../../types/game";

// Built-in/demo registry only. These assets live under public/ so Vite serves
// them from the same stable URLs in dev and production builds.
const builtInAssets: ThreeVisualAssetDefinition[] = [
	...(
		[
			["chapel-arch", "Ashen Chapel Arch"],
			["chapel-wall", "Ruined Lancet Wall"],
			["vigil-altar", "Vigil Altar"],
			["mere-mouth", "Schist Cavern Mouth"],
			["cinder-crystal", "Cinder Crystal"],
			["cave-vault", "Schist Cavern Vault"],
		] as const
	).map(
		([key, name]): ThreeVisualAssetDefinition => ({
			id: `chapter-${key}`,
			name,
			kind: "glb",
			category: "environment",
			browserCategory: key.startsWith("chapel-") ? "Buildings" : "Props",
			url: `/assets/hollow-kingdom/chapter-one/${key}.glb`,
			castShadow: true,
			receiveShadow: true,
			traversal: WORLD_ASSET_TRAVERSAL[`chapter-${key}`],
			tags: ["hollow-kingdom"],
		}),
	),
	{
		id: "mere-fen-hound",
		name: "Fen Hound",
		kind: "glb",
		category: "character",
		url: "/assets/hollow-kingdom/art-library/creatures/fen-hound.glb",
		thumbnailUrl: "/assets/hollow-kingdom/art-library/creatures/fen-hound.jpg",
		defaultRotationOffset: 180,
		animations: {
			idle: { clipName: "Idle" },
			walk: { clipName: "Walk" },
			run: { clipName: "Run" },
			attack: { clipName: "Attack" },
		},
		castShadow: true,
		receiveShadow: true,
		tags: ["hollow-kingdom", "merewatch-art-library", "creature", "hound"],
	},
	{
		id: "chapter-mere-drake",
		name: "Mere Drake",
		kind: "glb",
		category: "character",
		url: "/assets/hollow-kingdom/chapter-one/drake.glb",
		defaultRotationOffset: 180,
		animations: {
			idle: { clipName: "Idle" },
			walk: { clipName: "Walk" },
			attack: { clipName: "Bite" },
			hit: { clipName: "Hit" },
			defeated: { clipName: "Death" },
		},
		castShadow: true,
		receiveShadow: true,
		tags: ["hollow-kingdom", "creature"],
	},
	...(
		[
			["wayfarer", "Cloaked Wayfarer"],
			["ferryman", "Merewatch Ferryman"],
			["poacher", "Ashwood Poacher"],
		] as const
	).map(
		([key, name]): ThreeVisualAssetDefinition => ({
			...PROCEDURAL_MANNEQUIN_V0_ASSET,
			id: `mere-${key}`,
			name,
			url: `/assets/hollow-kingdom/${key}.glb`,
			animations: {
				...PROCEDURAL_MANNEQUIN_V0_ASSET.animations,
				...(key === "wayfarer" && {
					ride: { assetId: "mere-rider-actions", clipName: "Ride" },
				}),
			},
			materialProfile: "preserve",
			tags: ["hollow-kingdom", "golden-skeleton"],
		}),
	),
	...(
		[
			["cottage", "Crooked Cottage", "Buildings"],
			["cobbles", "Merewatch Cobbles", "Buildings"],
			["well", "Winding Well", "Props"],
			["lantern", "Horn Lantern", "Props"],
			["dock", "Mooring Deck", "Buildings"],
			["watchtower", "Beacon Tower", "Buildings"],
			["spruce", "Merewatch Spruce", "Nature"],
			["verge", "Heath and Loose Stone", "Nature"],
			["crag", "Schist Outcrop", "Nature"],
			["barrel", "Coopered Cask", "Props"],
		] as const
	).map(
		([key, name, browserCategory]): ThreeVisualAssetDefinition => ({
			id: `mere-${key}`,
			name,
			kind: "glb",
			category: "environment",
			browserCategory,
			url: `/assets/hollow-kingdom/${key}.glb`,
			defaultScale: 1,
			castShadow: true,
			receiveShadow: true,
			traversal: WORLD_ASSET_TRAVERSAL[`mere-${key}`],
			distantModel:
				key === "spruce"
					? {
							id: "mere-spruce-distant",
							name: "Distant spruce",
							kind: "glb",
							url: "/assets/hollow-kingdom/cottage-lane/spruce-far.glb",
						}
					: undefined,
			tags: [
				"hollow-kingdom",
				"merewatch",
				...(key === "spruce" ? ["foliage", "tree"] : []),
				...(key === "verge" ? ["foliage", "groundcover"] : []),
			],
		}),
	),
	...(
		[
			["cottage", "Merewatch Hearth Cottage", "Buildings", []],
			["ash", "Wind-shaped Ash", "Nature", ["foliage", "tree"]],
			["bank", "Fern and Schist Bank", "Nature", ["foliage", "groundcover"]],
			["wall", "Dry Schist Wall", "Buildings", []],
			["woodpile", "Riven Cordwood Stack", "Props", []],
		] as const
	).map(
		([key, name, browserCategory, tags]): ThreeVisualAssetDefinition => ({
			id: `mere-lane-${key}`,
			name,
			kind: "glb",
			category: "environment",
			browserCategory,
			url: `/assets/hollow-kingdom/cottage-lane/${key}.glb`,
			defaultScale: 1,
			castShadow: true,
			receiveShadow: true,
			traversal: WORLD_ASSET_TRAVERSAL[`mere-lane-${key}`],
			distantModel:
				key === "ash"
					? {
							id: "mere-lane-ash-distant",
							name: "Distant ash",
							kind: "glb",
							url: "/assets/hollow-kingdom/cottage-lane/ash-far.glb",
						}
					: undefined,
			tags: [
				"hollow-kingdom",
				"merewatch",
				...(key === "cottage" ? [] : ["static-scenery"]),
				...tags,
			],
		}),
	),
	{
		id: "mere-skiff",
		name: "Oswin's Lake Skiff",
		kind: "glb",
		url: "/assets/hollow-kingdom/skiff.glb",
		category: "vehicle",
		defaultScale: 1,
		defaultHeightOffset: -0.19,
		defaultRotationOffset: 180,
		mountedSeat: { height: 0.49 },
		castShadow: true,
		receiveShadow: true,
		tags: ["hollow-kingdom", "boat"],
	},
	{
		id: "courser-actions",
		name: "Courser forehoof actions",
		kind: "glb",
		category: "character",
		animationOnly: true,
		hiddenFromBrowser: true,
		url: "/assets/hollow-kingdom/courser-actions.glb",
	},
	{
		id: "mere-courser",
		name: "Chapel Courser",
		kind: "glb",
		category: "character",
		url: "/assets/hollow-kingdom/horse.glb",
		defaultRotationOffset: 180,
		castShadow: true,
		receiveShadow: true,
		gaitSpeeds: { walk: 3.8, run: 6.6 },
		animations: {
			idle: { clipName: "HorseIdle" },
			walk: { clipName: "HorseWalk" },
			run: { clipName: "HorseCanter" },
			attack: { assetId: "courser-actions", clipName: "PawStrike" },
		},
		attackClipSources: {
			PawLift: "courser-actions",
			PawStrike: "courser-actions",
		},
	},
	{
		id: "mere-horse",
		name: "Bracken, Merewatch Mare",
		kind: "glb",
		url: "/assets/hollow-kingdom/horse.glb",
		category: "vehicle",
		defaultScale: 1,
		defaultRotationOffset: 180,
		mountedSeat: { height: 1.52, node: "Saddle" },
		gaitSpeeds: { walk: 3.8, run: 6.6 },
		animations: {
			idle: { clipName: "HorseIdle" },
			walk: { clipName: "HorseWalk" },
			run: { clipName: "HorseCanter" },
		},
		castShadow: true,
		receiveShadow: true,
		tags: ["hollow-kingdom", "horse"],
	},
	{
		id: "mere-rider-actions",
		name: "Merewatch Rider",
		kind: "glb",
		url: "/assets/hollow-kingdom/rider.glb",
		category: "character",
		animationOnly: true,
		hiddenFromBrowser: true,
		tags: ["animation", "golden-skeleton"],
	},
	{
		id: "weapon-bow-v1",
		name: "Bow",
		kind: "glb",
		category: "item",
		browserCategory: "Props",
		url: "/assets/weapons/bow-v1.glb",
		defaultScale: 1,
		defaultRotationOffset: 0,
		castShadow: true,
		tags: ["bow", "weapon", "pickup"],
	},
	{
		id: "weapon-arrow-v1",
		name: "Arrow",
		kind: "glb",
		category: "item",
		hiddenFromBrowser: true,
		url: "/assets/weapons/arrow-v1.glb",
		defaultScale: 1,
		defaultRotationOffset: 0,
		tags: ["arrow", "projectile"],
	},
	{
		id: "golden-bow-actions-v1",
		name: "Golden Bow V1",
		kind: "glb",
		category: "character",
		animationOnly: true,
		hiddenFromBrowser: true,
		url: "/assets/derived/humanoid-animations/golden-bow-v1/actions.glb",
		tags: ["animation", "golden-skeleton", "bow"],
	},
	...(["challenger", "keeper", "freeblade"] as const).map(
		(role): ThreeVisualAssetDefinition => ({
			...PROCEDURAL_MANNEQUIN_V0_ASSET,
			swordWard: { assetId: "bell-ward", clipName: "OutsideWard" },
			id: `bell-${role}`,
			name: `Bell Court ${role}`,
			url: `/assets/hollow-kingdom/bell-court/${role}.glb`,
			materialProfile: "preserve",
			tags: ["hollow-kingdom", "golden-skeleton"],
		}),
	),
	{
		id: "bell-ward",
		name: "Outside ward",
		kind: "glb",
		category: "character",
		animationOnly: true,
		hiddenFromBrowser: true,
		url: "/assets/hollow-kingdom/bell-court/ward.glb",
	},
	{
		id: "bell-hanger",
		name: "Bell Court hanger",
		kind: "glb",
		category: "item",
		browserCategory: "Props",
		url: "/assets/hollow-kingdom/bell-court/hanger.glb",
		castShadow: true,
		tags: ["sword", "weapon"],
	},
	{
		id: "weapon-sword-v1",
		name: "Sword",
		kind: "glb",
		category: "item",
		browserCategory: "Props",
		url: "/assets/weapons/sword-v1.glb",
		defaultScale: 1,
		defaultRotationOffset: 0,
		castShadow: true,
		tags: ["sword", "weapon", "pickup"],
	},
	{
		id: "golden-sword-actions-v1",
		name: "Golden Sword V1",
		kind: "glb",
		category: "character",
		animationOnly: true,
		hiddenFromBrowser: true,
		url: "/assets/derived/humanoid-animations/golden-sword-v1/actions.glb",
		tags: ["animation", "golden-skeleton", "sword"],
	},
	{
		id: "world-animated-chest",
		name: "Animated Chest",
		kind: "glb",
		category: "object",
		browserCategory: "Props",
		url: "/assets/pirate-demo/crate.glb",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		propAnimations: { open: "open" },
		traversal: WORLD_ASSET_TRAVERSAL["world-animated-chest"],
		tags: ["chest", "container", "animated", "kenney"],
	},
	{
		hiddenFromBrowser: true,
		category: "object",
		defaultHeightOffset: 0.45,
		defaultScale: 0.45,
		tags: ["demo", "primitive"],
		id: "demo-box",
		kind: "glb",
		name: "Demo Box",
		url: "/assets/demo/Box.glb",
	},
	{
		hiddenFromBrowser: true,
		category: "object",
		castShadow: true,
		defaultScale: 0.22,
		id: "pirate-chest",
		kind: "glb",
		name: "Pirate Chest",
		receiveShadow: true,
		tags: ["container", "treasure"],
		url: "/assets/pirate-demo/chest.glb",
	},
	{
		hiddenFromBrowser: true,
		category: "object",
		defaultScale: 0.45,
		id: "pirate-barrel",
		kind: "glb",
		name: "Pirate Barrel",
		receiveShadow: true,
		tags: ["prop", "storage"],
		url: "/assets/pirate-demo/barrel.glb",
	},
	{
		hiddenFromBrowser: true,
		category: "object",
		defaultScale: 0.45,
		id: "pirate-crate",
		kind: "glb",
		name: "Pirate Crate",
		receiveShadow: true,
		tags: ["prop", "storage"],
		url: "/assets/pirate-demo/crate.glb",
	},
	{
		hiddenFromBrowser: true,
		category: "environment",
		castShadow: true,
		defaultScale: 0.24,
		id: "pirate-palm",
		kind: "glb",
		name: "Pirate Palm",
		receiveShadow: true,
		tags: ["foliage", "land"],
		url: "/assets/pirate-demo/palm-straight.glb",
	},
	{
		hiddenFromBrowser: true,
		category: "environment",
		castShadow: true,
		defaultScale: 0.35,
		id: "pirate-rocks",
		kind: "glb",
		name: "Pirate Rocks",
		receiveShadow: true,
		tags: ["environment", "land", "shore"],
		url: "/assets/pirate-demo/rocks-a.glb",
	},
	{
		hiddenFromBrowser: true,
		category: "vehicle",
		castShadow: true,
		defaultScale: 0.12,
		id: "pirate-small-ship",
		kind: "glb",
		name: "Pirate Small Ship",
		receiveShadow: true,
		tags: ["boat", "pirate", "water"],
		url: "/assets/pirate-demo/ship-pirate-small.glb",
	},
	{
		hiddenFromBrowser: true,
		category: "object",
		defaultScale: 0.4,
		id: "pirate-dock",
		kind: "glb",
		name: "Pirate Dock",
		receiveShadow: true,
		tags: ["platform", "waterfront"],
		url: "/assets/pirate-demo/structure-platform-dock.glb",
	},
	{
		hiddenFromBrowser: true,
		category: "object",
		defaultScale: 0.45,
		id: "pirate-flag",
		kind: "glb",
		name: "Pirate Flag",
		receiveShadow: true,
		tags: ["decoration", "flag"],
		url: "/assets/pirate-demo/flag-pirate.glb",
	},
	{ ...GOLDEN_REFERENCE_HUMANOID_ASSET, hiddenFromBrowser: true },
	{ ...GOLDEN_REFERENCE_IDLE_BAKED_ASSET, hiddenFromBrowser: true },
	{ ...GOLDEN_COMBAT_V1_ASSET, hiddenFromBrowser: true },
	{ ...GOLDEN_COMBAT_V2_ASSET, hiddenFromBrowser: true },
	{ ...GOLDEN_COMBAT_V3_ASSET, hiddenFromBrowser: true },
	{ ...GOLDEN_MOVEMENT_V1_ASSET, hiddenFromBrowser: true },
	{ ...GOLDEN_INTERACTION_V1_ASSET, hiddenFromBrowser: true },
	{ ...GOLDEN_REFERENCE_WALK_BAKED_ASSET, hiddenFromBrowser: true },
	{ ...PROCEDURAL_MANNEQUIN_V0_ASSET, hiddenFromBrowser: true },
	{ ...PROCEDURAL_MANNEQUIN_HAIR_V0_ASSET, hiddenFromBrowser: true },
	{
		hiddenFromBrowser: true,
		category: "character",
		animations: {
			attack: {
				assetId: "pirate-character-attack",
				clipName: "Armature|Attack|baselayer",
			},
			defeated: {
				assetId: "pirate-character-dead",
				clipName: "Armature|Dead|baselayer",
			},
			walk: {
				assetId: "pirate-character-walk",
				clipName: "Armature|walking_man|baselayer",
			},
		},
		defaultHeightOffset: 0,
		// Patchbeard's visible forward is native +Z; Three grid north is -Z.
		defaultRotationOffset: 180,
		defaultScale: 0.75,
		id: "pirate-character-base",
		kind: "glb",
		materialProfile: "standard",
		name: "Captain Patchbeard (Base)",
		receiveShadow: false,
		tags: ["base", "character", "pirate", "skinned"],
		url: "/assets/pirate-character/Meshy_AI_Captain_Patchbeard_biped_Character_output.glb",
	},
	{
		hiddenFromBrowser: true,
		category: "character",
		animations: {
			attack: {
				assetId: "pirate-character-attack",
				clipName: "Armature|Attack|baselayer",
			},
			defeated: {
				assetId: "pirate-character-dead",
				clipName: "Armature|Dead|baselayer",
			},
			walk: {
				assetId: "pirate-character-walk",
				clipName: "Armature|walking_man|baselayer",
			},
		},
		defaultHeightOffset: 0,
		// Patchbeard's visible forward is native +Z; Three grid north is -Z.
		defaultRotationOffset: 180,
		defaultScale: 0.75,
		id: "pirate-character-walk",
		kind: "glb",
		materialProfile: "standard",
		name: "Captain Patchbeard (Walk)",
		receiveShadow: false,
		tags: ["animation", "character", "pirate", "skinned", "walk"],
		url: "/assets/pirate-character/Meshy_AI_Captain_Patchbeard_biped_Animation_Walking_withSkin.glb",
	},
	{
		animationOnly: true,
		hiddenFromBrowser: true,
		category: "character",
		id: "pirate-character-attack",
		kind: "glb",
		materialProfile: "standard",
		name: "Captain Patchbeard Attack (Animation Source)",
		receiveShadow: false,
		tags: ["animation", "attack", "character", "pirate", "skinned"],
		url: "/assets/pirate-character/Meshy_AI_Captain_Patchbeard_biped_Animation_Attack_withSkin.glb",
	},
	{
		animationOnly: true,
		hiddenFromBrowser: true,
		category: "character",
		id: "pirate-character-dead",
		kind: "glb",
		materialProfile: "standard",
		name: "Captain Patchbeard Dead (Animation Source)",
		receiveShadow: false,
		tags: ["animation", "character", "dead", "pirate", "skinned"],
		url: "/assets/pirate-character/Meshy_AI_Captain_Patchbeard_biped_Animation_Dead_withSkin.glb",
	},
	// Harbour v1: metre-space content; legacy identities above remain loadable.
	{
		id: "world-barrel",
		traversal: WORLD_ASSET_TRAVERSAL["world-barrel"],
		name: "Wooden Barrel",
		kind: "glb",
		url: "/assets/world-kit/barrel.glb",
		category: "object",
		browserCategory: "Props",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/barrel.png",
		tags: ["barrel", "wood", "container", "pirate", "harbour", "world-kit"],
	},
	{
		id: "world-crate",
		traversal: WORLD_ASSET_TRAVERSAL["world-crate"],
		name: "Supply Crate",
		kind: "glb",
		url: "/assets/world-kit/crate.glb",
		category: "object",
		browserCategory: "Props",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/crate.png",
		tags: ["crate", "wood", "cargo", "storage", "harbour", "world-kit"],
	},
	{
		id: "world-chest",
		traversal: WORLD_ASSET_TRAVERSAL["world-chest"],
		name: "Treasure Chest",
		kind: "glb",
		url: "/assets/world-kit/chest.glb",
		category: "object",
		browserCategory: "Props",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/chest.png",
		tags: ["chest", "treasure", "container", "iron", "harbour", "world-kit"],
	},
	{
		id: "world-dock",
		traversal: WORLD_ASSET_TRAVERSAL["world-dock"],
		name: "Dock Section",
		kind: "glb",
		url: "/assets/world-kit/dock.glb",
		category: "object",
		browserCategory: "Buildings",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/dock.png",
		tags: ["dock", "pier", "wood", "platform", "harbour", "world-kit"],
	},
	{
		id: "world-floor",
		traversal: WORLD_ASSET_TRAVERSAL["world-floor"],
		name: "Wooden Floor",
		kind: "glb",
		url: "/assets/world-kit/floor.glb",
		category: "object",
		browserCategory: "Buildings",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/floor.png",
		tags: ["floor", "platform", "wood", "deck", "harbour", "world-kit"],
	},
	{
		id: "world-palm",
		name: "Coastal Palm",
		kind: "glb",
		url: "/assets/world-kit/palm.glb",
		category: "environment",
		browserCategory: "Nature",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/palm.png",
		tags: ["palm", "tree", "tropical", "foliage", "harbour", "world-kit"],
	},
	{
		id: "world-bush",
		name: "Coastal Bush",
		kind: "glb",
		url: "/assets/world-kit/bush.glb",
		category: "environment",
		browserCategory: "Nature",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/bush.png",
		tags: ["bush", "plant", "foliage", "harbour", "world-kit"],
	},
	{
		id: "world-grass",
		name: "Grass Clump",
		kind: "glb",
		url: "/assets/world-kit/grass.glb",
		category: "environment",
		browserCategory: "Nature",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/grass.png",
		tags: ["grass", "plant", "foliage", "harbour", "world-kit"],
	},
	{
		id: "world-rowboat",
		name: "Rowboat",
		kind: "glb",
		url: "/assets/world-kit/rowboat.glb",
		category: "object",
		browserCategory: "Props",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/rowboat.png",
		tags: ["boat", "harbour", "wood", "shore", "harbour", "world-kit"],
	},
	{
		id: "world-railing",
		traversal: WORLD_ASSET_TRAVERSAL["world-railing"],
		name: "Wooden Railing",
		kind: "glb",
		url: "/assets/world-kit/railing.glb",
		category: "object",
		browserCategory: "Buildings",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/railing.png",
		tags: ["fence", "rail", "wood", "dock", "harbour", "world-kit"],
	},
	{
		id: "world-wall",
		traversal: WORLD_ASSET_TRAVERSAL["world-wall"],
		name: "Timber Wall",
		kind: "glb",
		url: "/assets/world-kit/wall.glb",
		category: "object",
		browserCategory: "Buildings",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/wall.png",
		tags: ["wall", "wood", "modular", "structure", "harbour", "world-kit"],
	},
	{
		id: "world-post",
		traversal: WORLD_ASSET_TRAVERSAL["world-post"],
		name: "Timber Post",
		kind: "glb",
		url: "/assets/world-kit/post.glb",
		category: "object",
		browserCategory: "Buildings",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/post.png",
		tags: ["post", "pillar", "wood", "support", "harbour", "world-kit"],
	},
	{
		id: "world-stairs",
		traversal: WORLD_ASSET_TRAVERSAL["world-stairs"],
		name: "Wooden Steps",
		kind: "glb",
		url: "/assets/world-kit/stairs.glb",
		category: "object",
		browserCategory: "Buildings",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/stairs.png",
		tags: ["stairs", "steps", "wood", "dock", "harbour", "world-kit"],
	},
	{
		id: "world-table",
		traversal: WORLD_ASSET_TRAVERSAL["world-table"],
		name: "Tavern Table",
		kind: "glb",
		url: "/assets/world-kit/table.glb",
		category: "object",
		browserCategory: "Props",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/table.png",
		tags: ["table", "furniture", "wood", "tavern", "harbour", "world-kit"],
	},
	{
		id: "world-stool",
		traversal: WORLD_ASSET_TRAVERSAL["world-stool"],
		name: "Wooden Stool",
		kind: "glb",
		url: "/assets/world-kit/stool.glb",
		category: "object",
		browserCategory: "Props",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/stool.png",
		tags: ["stool", "chair", "furniture", "wood", "harbour", "world-kit"],
	},
	{
		id: "world-sack",
		name: "Grain Sack",
		kind: "glb",
		url: "/assets/world-kit/sack.glb",
		category: "object",
		browserCategory: "Props",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/sack.png",
		tags: ["sack", "fabric", "cargo", "supplies", "harbour", "world-kit"],
	},
	{
		id: "world-lantern",
		name: "Harbour Lantern",
		kind: "glb",
		url: "/assets/world-kit/lantern.glb",
		category: "object",
		browserCategory: "Props",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/lantern.png",
		tags: ["lantern", "lamp", "iron", "decoration", "harbour", "world-kit"],
	},
	{
		id: "world-sign",
		name: "Harbour Signpost",
		kind: "glb",
		url: "/assets/world-kit/sign.glb",
		category: "object",
		browserCategory: "Props",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/sign.png",
		tags: ["sign", "post", "wood", "wayfinding", "harbour", "world-kit"],
	},
	{
		id: "world-rope",
		name: "Rope Coil",
		kind: "glb",
		url: "/assets/world-kit/rope.glb",
		category: "object",
		browserCategory: "Props",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/rope.png",
		tags: ["rope", "dock", "nautical", "cargo", "harbour", "world-kit"],
	},
	{
		id: "world-rock-small",
		traversal: WORLD_ASSET_TRAVERSAL["world-rock-small"],
		name: "Small Rock",
		kind: "glb",
		url: "/assets/world-kit/rock-small.glb",
		category: "environment",
		browserCategory: "Nature",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/rock-small.png",
		tags: ["rock", "stone", "shore", "harbour", "world-kit"],
	},
	{
		id: "world-rock-large",
		traversal: WORLD_ASSET_TRAVERSAL["world-rock-large"],
		name: "Large Rock",
		kind: "glb",
		url: "/assets/world-kit/rock-large.glb",
		category: "environment",
		browserCategory: "Nature",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/rock-large.png",
		tags: ["rock", "stone", "shore", "harbour", "world-kit"],
	},
	{
		id: "world-shack",
		traversal: WORLD_ASSET_TRAVERSAL["world-shack"],
		name: "Small Shack",
		kind: "glb",
		url: "/assets/world-kit/shack.glb",
		category: "object",
		browserCategory: "Buildings",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/shack.png",
		tags: ["shack", "hut", "building", "wood", "harbour", "world-kit"],
	},
	{
		id: "world-stall",
		name: "Market Stall",
		kind: "glb",
		url: "/assets/world-kit/stall.glb",
		category: "object",
		browserCategory: "Buildings",
		defaultScale: 1,
		castShadow: true,
		receiveShadow: true,
		thumbnailUrl: "/assets/world-kit/thumbnails/stall.png",
		tags: [
			"market",
			"stall",
			"shelter",
			"canvas",
			"shop",
			"harbour",
			"world-kit",
		],
	},
];

// Library editions inherit the original scale, orientation, traversal and animation
// contracts. Both editions remain selectable in the editor and usable in saved games.
const merewatchEditions = new Map([
	["mere-well", ["mere-heron-well", "Heron Well", "waterworks/heron-well"]],
	[
		"mere-lantern",
		["mere-tide-lantern", "Tide Lantern", "waterworks/tide-lantern"],
	],
	[
		"mere-ferryman",
		["mere-oswin-ferryman", "Oswin, Ferry Warden", "humans/oswin"],
	],
	[
		"chapter-mere-drake",
		["chapter-blackwater-wyrm", "Blackwater Wyrm", "creatures/blackwater-wyrm"],
	],
	[
		"mere-horse",
		["mere-road-mare", "Bracken, Road Mare", "creatures/bracken-road-mare"],
	],
	[
		"bell-keeper",
		["bell-tide-keeper", "Edric, Bell Court Keeper", "humans/keeper/keeper"],
	],
	[
		"bell-hanger",
		["mere-heron-hanger", "Heron Hanger", "armoury/heron-hanger"],
	],
]);

export const THREE_VISUAL_ASSET_REGISTRY: ThreeVisualAssetDefinition[] = [
	...builtInAssets,
	...builtInAssets.flatMap((base) => {
		const edition = merewatchEditions.get(base.id);
		if (!edition) return [];
		const [id, name, file] = edition;
		return [
			{
				...base,
				id,
				name,
				url: `/assets/hollow-kingdom/art-library/${file}.glb`,
				thumbnailUrl: `/assets/hollow-kingdom/art-library/${file}.jpg`,
				tags: [...(base.tags ?? []), "merewatch-art-library"],
			},
		];
	}),
];

let activeRegistry = THREE_VISUAL_ASSET_REGISTRY;

function getAssetMap(): Map<string, ThreeVisualAssetDefinition> {
	return new Map(activeRegistry.map((asset) => [asset.id, asset]));
}

export function listThreeVisualAssets(
	projectAssets: CharacterGameAsset[] = [],
	variants: AssetCreatorVariant[] = [],
): ThreeVisualAssetDefinition[] {
	const bases = [
		...activeRegistry,
		...projectAssets.flatMap((asset) => {
			if (characterAssetProblem(asset)) return [];
			return [
				{
					...PROCEDURAL_MANNEQUIN_V0_ASSET,
					id: asset.id,
					name: asset.name,
					url: asset.glbUrl,
					tags: ["character", "finalised", asset.geometryFamily],
				},
			];
		}),
	];
	if (!variants.length) return bases;
	const byId = new Map(bases.map((asset) => [asset.id, asset]));
	const definitions = variants.flatMap(
		(variant): ThreeVisualAssetDefinition[] => {
			const base = byId.get(variant.baseAssetId);
			if (!base || base.animationOnly || byId.has(variant.id)) return [];
			return [
				{
					...base,
					id: variant.id,
					name: variant.name,
					hiddenFromBrowser: false,
					defaultScale: (base.defaultScale ?? 1) * variant.scale,
					browserCategory:
						variant.category === "Humans"
							? "Characters"
							: variant.category === "Foliage"
								? "Nature"
								: variant.category === "Animals"
									? "Props"
									: variant.category,
					variant,
				},
			];
		},
	);
	const props = new Map(
		[...bases, ...definitions].map((asset) => [asset.id, asset]),
	);
	return [
		...bases,
		...definitions.map((asset) => {
			const attachmentId = asset.variant?.attachment?.assetId;
			const prop = attachmentId ? props.get(attachmentId) : undefined;
			return prop &&
				prop.id !== asset.id &&
				!prop.animationOnly &&
				prop.category !== "character"
				? { ...asset, attachmentAsset: prop }
				: asset;
		}),
	];
}

export function getThreeVisualAssetDefinition(
	assetId: string | undefined,
	projectAssets: CharacterGameAsset[] = [],
	variants: AssetCreatorVariant[] = [],
): ThreeVisualAssetDefinition | undefined {
	return assetId
		? (getAssetMap().get(assetId) ??
				listThreeVisualAssets(projectAssets, variants).find(
					(asset) => asset.id === assetId,
				))
		: undefined;
}

export function setThreeVisualAssetRegistryForTests(
	assets: ThreeVisualAssetDefinition[],
): () => void {
	const previous = activeRegistry;
	activeRegistry = assets;
	return () => {
		activeRegistry = previous;
	};
}
