import * as THREE from "three";
import { describe, expect, test, vi } from "vitest";
import {
	analyzeThreeVisualAssetRoot,
	clearThreeVisualAssetCacheForTests,
	cloneThreeVisualAssetRoot,
	disposeThreeVisualAssetCacheEntry,
	GOLDEN_COMBAT_V1_ASSET,
	GOLDEN_COMBAT_V2_ASSET,
	GOLDEN_COMBAT_V3_ASSET,
	GOLDEN_MOVEMENT_V1_ASSET,
	GOLDEN_REFERENCE_HUMANOID_ASSET,
	GOLDEN_REFERENCE_IDLE_BAKED_ASSET,
	GOLDEN_REFERENCE_WALK_BAKED_ASSET,
	PROCEDURAL_MANNEQUIN_HAIR_V0_ASSET,
	PROCEDURAL_MANNEQUIN_V0_ASSET,
	prepareThreeVisualAssetMaterials,
	requestThreeVisualAsset,
	resolveThreeVisualAssetResourceUrl,
	setThreeVisualAssetLoaderFactoryForTests,
} from "./index";

describe("shared Three asset preview", () => {
	test.each([
		"evicted",
		"timed out",
	])("disposes a late %s load without replacing the retried asset", async (reason) => {
		vi.useFakeTimers();
		const definition = {
			id: "late",
			name: "Late",
			kind: "glb" as const,
			url: "/late.glb",
		};
		const old = new THREE.Mesh(
			new THREE.BoxGeometry(),
			new THREE.MeshStandardMaterial({ map: new THREE.Texture() }),
		);
		const fresh = new THREE.Mesh(
			new THREE.BoxGeometry(),
			new THREE.MeshStandardMaterial(),
		);
		const geometry = vi.spyOn(old.geometry, "dispose"),
			texture = vi.spyOn(old.material.map as THREE.Texture, "dispose");
		const keep = vi.spyOn(fresh.geometry, "dispose");
		let finish!: (value: { scene: THREE.Object3D }) => void;
		const pending = new Promise<{ scene: THREE.Object3D }>((resolve) => {
			finish = resolve;
		});
		const loadAsync = vi
			.fn()
			.mockReturnValueOnce(pending)
			.mockResolvedValueOnce({ scene: fresh });
		const restore = setThreeVisualAssetLoaderFactoryForTests(() => ({
			loadAsync,
		}));
		try {
			const notify = vi.fn();
			requestThreeVisualAsset(definition, { onStateChange: notify });
			await vi.advanceTimersByTimeAsync(0);
			if (reason === "timed out") await vi.advanceTimersByTimeAsync(60_000);
			disposeThreeVisualAssetCacheEntry(definition);
			requestThreeVisualAsset(definition);
			await vi.advanceTimersByTimeAsync(0);
			finish({ scene: old });
			await vi.advanceTimersByTimeAsync(0);
			expect(notify).toHaveBeenCalledOnce();
			expect(geometry).toHaveBeenCalledOnce();
			expect(texture).toHaveBeenCalledOnce();
			expect(keep).not.toHaveBeenCalled();
			expect(requestThreeVisualAsset(definition).status).toBe("loaded");
		} finally {
			disposeThreeVisualAssetCacheEntry(definition);
			restore();
			vi.useRealTimers();
		}
	});
	test.each([
		["Golden", GOLDEN_REFERENCE_HUMANOID_ASSET, true],
		["Patchbeard", { materialProfile: "standard" as const }, true],
		["procedural", PROCEDURAL_MANNEQUIN_V0_ASSET, false],
		["procedural-hair", PROCEDURAL_MANNEQUIN_HAIR_V0_ASSET, false],
	])("preserves authored %s material color, roughness, and metalness", (_, definition, physical) => {
		const material = physical
			? new THREE.MeshPhysicalMaterial({
					color: new THREE.Color().setRGB(0.21, 0.34, 0.55),
					metalness: 0.17,
					roughness: 0.63,
				})
			: new THREE.MeshStandardMaterial({
					color: new THREE.Color().setRGB(0.21, 0.34, 0.55),
					metalness: 0.17,
					roughness: 0.63,
				});
		const root = new THREE.Group();
		const mesh = new THREE.Mesh(new THREE.BoxGeometry(), material);
		root.add(mesh);
		prepareThreeVisualAssetMaterials(root, definition);
		const prepared = mesh.material as THREE.MeshStandardMaterial;
		expect(prepared.color.toArray()).toEqual(material.color.toArray());
		expect(prepared.roughness).toBe(0.63);
		expect(prepared.metalness).toBe(0.17);
	});

	test("keeps Golden Reference resource aliases scoped and suffix-safe", () => {
		expect(
			resolveThreeVisualAssetResourceUrl(
				GOLDEN_REFERENCE_HUMANOID_ASSET,
				"textures/T_Eye_Normal_png.png?cache=1",
			),
		).toBe("textures/T_Eye_Normal.png?cache=1");
		expect(
			resolveThreeVisualAssetResourceUrl(
				GOLDEN_REFERENCE_HUMANOID_ASSET,
				"textures/unrelated.png",
			),
		).toBe("textures/unrelated.png");
	});

	test("maps the procedural mannequin to the canonical offline clips", () => {
		expect(PROCEDURAL_MANNEQUIN_V0_ASSET).toMatchObject({
			animations: GOLDEN_REFERENCE_HUMANOID_ASSET.animations,
			category: "character",
			id: "procedural-mannequin-v0",
			kind: "glb",
			tags: expect.arrayContaining(["face-readability-v0"]),
			url: expect.stringMatching(
				/procedural-humanoids\/mannequin-v0\/mannequin\.glb$/u,
			),
		});
		expect(PROCEDURAL_MANNEQUIN_HAIR_V0_ASSET).toMatchObject({
			id: "procedural-mannequin-quaternius-hair-v0",
			kind: "glb",
			materialProfile: "standard",
			url: "/assets/derived/procedural-humanoids/mannequin-hair-v0/mannequin.glb",
		});
	});

	test("defines explicit offline-baked animation sources", () => {
		expect(GOLDEN_REFERENCE_HUMANOID_ASSET.animations).toEqual({
			interact: {
				assetId: "golden-interaction-actions-v1",
				clipName: "GoldenInteraction_Interact_V1",
			},
			pickup: {
				assetId: "golden-interaction-actions-v1",
				clipName: "GoldenInteraction_Pickup_V1",
			},
			run: {
				assetId: "golden-movement-actions-v1",
				clipName: "GoldenMovement_Run_V1",
			},
			jump: {
				assetId: "golden-movement-actions-v1",
				clipName: "GoldenMovement_Jump_V1",
			},
			fall: {
				assetId: "golden-movement-actions-v1",
				clipName: "GoldenMovement_Fall_V1",
			},
			land: {
				assetId: "golden-movement-actions-v1",
				clipName: "GoldenMovement_Land_V1",
			},

			attack: {
				assetId: GOLDEN_COMBAT_V3_ASSET.id,
				clipName: "GoldenCombat_Attack_V1",
			},
			hit: {
				assetId: GOLDEN_COMBAT_V3_ASSET.id,
				clipName: "GoldenCombat_Hit_V1",
			},
			defeated: {
				assetId: GOLDEN_COMBAT_V3_ASSET.id,
				clipName: "GoldenCombat_Death_V1",
			},
			idle: {
				assetId: GOLDEN_REFERENCE_IDLE_BAKED_ASSET.id,
				clipName: "GoldenReference_Idle",
			},
			walk: {
				assetId: GOLDEN_REFERENCE_WALK_BAKED_ASSET.id,
				clipName: "GoldenReference_Walk_InPlace",
			},
		});
		expect(GOLDEN_COMBAT_V1_ASSET).toMatchObject({
			id: "golden-combat-actions-v1",
			animationOnly: true,
			kind: "glb",
			url: "/assets/derived/humanoid-animations/golden-combat-v1/actions.glb",
		});
		expect(GOLDEN_COMBAT_V2_ASSET).toMatchObject({
			animationOnly: true,
			id: "golden-combat-actions-v2",
			url: "/assets/derived/humanoid-animations/golden-combat-v2/actions.glb",
		});
		expect(GOLDEN_COMBAT_V3_ASSET).toMatchObject({
			animationOnly: true,
			id: "golden-combat-actions-v3",
			url: "/assets/derived/humanoid-animations/golden-combat-v3/actions.glb",
		});
		expect(GOLDEN_REFERENCE_IDLE_BAKED_ASSET).toMatchObject({
			animationOnly: true,
			kind: "glb",
			url: expect.stringMatching(/idle\.clip\.glb$/u),
		});
		expect(GOLDEN_REFERENCE_WALK_BAKED_ASSET).toMatchObject({
			animationOnly: true,
			kind: "glb",
			url: expect.stringMatching(/walk-in-place\.clip\.glb$/u),
		});
	});

	test("reports deterministic mesh and animation analysis", () => {
		const root = new THREE.Group();
		const geometry = new THREE.BufferGeometry();
		geometry.setAttribute(
			"position",
			new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 2, 0], 3),
		);
		root.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial()));
		const clip = new THREE.AnimationClip("Idle", 1, []);

		const analysis = analyzeThreeVisualAssetRoot(root, [clip]);

		expect(analysis).toMatchObject({
			animationClips: [{ duration: 1, name: "Idle", trackCount: 0 }],
			bounds: { dimensions: { x: 1, y: 2, z: 0 } },
			materialCount: 1,
			meshCount: 1,
			triangleCount: 1,
			vertexCount: 3,
		});
	});

	test("creates independent skeleton state for skinned clones", () => {
		const root = new THREE.Group();
		const bone = new THREE.Bone();
		bone.name = "pelvis";
		const geometry = new THREE.BufferGeometry();
		geometry.setAttribute(
			"position",
			new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3),
		);
		geometry.setAttribute(
			"skinIndex",
			new THREE.Uint16BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 4),
		);
		geometry.setAttribute(
			"skinWeight",
			new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4),
		);
		const mesh = new THREE.SkinnedMesh(
			geometry,
			new THREE.MeshStandardMaterial(),
		);
		mesh.add(bone);
		mesh.bind(new THREE.Skeleton([bone]));
		root.add(mesh);

		const first = cloneThreeVisualAssetRoot(root, "skeleton-utils");
		const second = cloneThreeVisualAssetRoot(root, "skeleton-utils");
		const firstMesh = first.getObjectByProperty(
			"isSkinnedMesh",
			true,
		) as THREE.SkinnedMesh;
		const secondMesh = second.getObjectByProperty(
			"isSkinnedMesh",
			true,
		) as THREE.SkinnedMesh;

		expect(firstMesh.geometry).toBe(secondMesh.geometry);
		expect(firstMesh.skeleton).not.toBe(secondMesh.skeleton);
		expect(firstMesh.skeleton.bones[0]).not.toBe(secondMesh.skeleton.bones[0]);
		firstMesh.skeleton.bones[0].rotation.x = 0.5;
		expect(secondMesh.skeleton.bones[0].rotation.x).toBeCloseTo(0);
	});

	test("disposes transient cached geometry, material, and skeleton resources", async () => {
		clearThreeVisualAssetCacheForTests();
		const root = new THREE.Group();
		const bone = new THREE.Bone();
		const geometry = new THREE.BufferGeometry();
		geometry.setAttribute(
			"position",
			new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3),
		);
		geometry.setAttribute(
			"skinIndex",
			new THREE.Uint16BufferAttribute(new Array(12).fill(0), 4),
		);
		geometry.setAttribute(
			"skinWeight",
			new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4),
		);
		const material = new THREE.MeshStandardMaterial();
		const mesh = new THREE.SkinnedMesh(geometry, material);
		mesh.add(bone);
		const skeleton = new THREE.Skeleton([bone]);
		mesh.bind(skeleton);
		root.add(mesh);
		const geometryDispose = vi.spyOn(geometry, "dispose");
		const materialDispose = vi.spyOn(material, "dispose");
		const skeletonDispose = vi.spyOn(skeleton, "dispose");
		const definition = {
			id: "transient-test",
			kind: "glb" as const,
			name: "Transient test",
			url: "/transient.glb",
		};
		const restoreLoader = setThreeVisualAssetLoaderFactoryForTests(
			async () => ({
				loadAsync: async () => ({ animations: [], scene: root }),
			}),
		);
		try {
			const completed = new Promise<void>((resolve) => {
				requestThreeVisualAsset(definition, { onStateChange: resolve });
			});
			await completed;
			expect(disposeThreeVisualAssetCacheEntry(definition)).toBe(true);
			expect(geometryDispose).toHaveBeenCalledOnce();
			expect(materialDispose).toHaveBeenCalledOnce();
			expect(skeletonDispose).toHaveBeenCalledOnce();
			expect(disposeThreeVisualAssetCacheEntry(definition)).toBe(false);
		} finally {
			restoreLoader();
			clearThreeVisualAssetCacheForTests();
		}
	});
});

test("maps all Golden identities to the separate mesh-free movement library", () => {
	expect(GOLDEN_MOVEMENT_V1_ASSET).toMatchObject({
		id: "golden-movement-actions-v1",
		animationOnly: true,
		url: "/assets/derived/humanoid-animations/golden-movement-v1/actions.glb",
	});
	for (const asset of [
		GOLDEN_REFERENCE_HUMANOID_ASSET,
		PROCEDURAL_MANNEQUIN_V0_ASSET,
		PROCEDURAL_MANNEQUIN_HAIR_V0_ASSET,
	])
		for (const [state, name] of [
			["run", "Run"],
			["jump", "Jump"],
			["fall", "Fall"],
			["land", "Land"],
		] as const)
			expect(asset.animations?.[state]).toEqual({
				assetId: GOLDEN_MOVEMENT_V1_ASSET.id,
				clipName: `GoldenMovement_${name}_V1`,
			});
});
