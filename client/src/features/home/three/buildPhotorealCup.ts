import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  createCondensationMaps,
  createElixirSilkscreenTexture,
  createSoftShadowTexture,
} from "./proceduralTextures";

export type CupFlavorTone =
  | "mango"
  | "espresso"
  | "avocado"
  | "citrus"
  | "botanical"
  | "default";

export interface CupFrameState {
  scrollVelocity: number;
  explodeFactor: number;
  liftFactor: number;
  mouseX: number;
  mouseY: number;
  dragYaw: number;
  dragPitch: number;
  opacity?: number;
}

export interface PhotorealCupController {
  root: THREE.Group;
  shadowMesh: THREE.Mesh;
  setTargetFlavor: (
    colorHex: string,
    toneId?: string,
    triggerWhipSpin?: boolean,
  ) => void;
  update: (dt: number, state: CupFrameState) => void;
  dispose: () => void;
}

function resolveTone(toneId?: string): CupFlavorTone {
  if (
    toneId === "mango" ||
    toneId === "espresso" ||
    toneId === "avocado" ||
    toneId === "citrus" ||
    toneId === "botanical"
  ) {
    return toneId;
  }
  return "default";
}

function createIngredientGeometry(tone: CupFlavorTone): THREE.BufferGeometry {
  if (tone === "mango") {
    const g = new RoundedBoxGeometry(0.24, 0.2, 0.16, 2, 0.04);
    return g;
  }
  if (tone === "espresso") {
    const g = new THREE.SphereGeometry(0.14, 16, 12);
    g.scale(0.88, 1.38, 0.65);
    return g;
  }
  if (tone === "avocado") {
    const g = new THREE.SphereGeometry(0.19, 18, 12);
    g.scale(1.35, 0.92, 0.24);
    return g;
  }
  if (tone === "citrus") {
    const g = new THREE.CylinderGeometry(0.2, 0.2, 0.055, 18);
    g.rotateX(Math.PI / 2);
    return g;
  }
  if (tone === "botanical") {
    const g = new THREE.SphereGeometry(0.16, 14, 10);
    g.scale(1.6, 0.72, 0.16);
    return g;
  }
  return new THREE.OctahedronGeometry(0.16, 0);
}

function getAccentPalette(
  baseColor: THREE.Color,
  tone: CupFlavorTone,
): THREE.Color {
  if (tone === "espresso") return new THREE.Color("#3a241b");
  if (tone === "mango") return new THREE.Color("#f3b03d");
  if (tone === "avocado") return new THREE.Color("#6e8e44");
  if (tone === "citrus") return new THREE.Color("#f18c3c");
  if (tone === "botanical") return new THREE.Color("#5c8e63");
  return baseColor.clone().offsetHSL(0.02, 0.05, 0.08);
}

export function buildPhotorealCup(
  initialColor: string,
  initialTone?: string,
): PhotorealCupController {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const condensation = createCondensationMaps();
  disposables.push(condensation);
  const decalTex = track(createElixirSilkscreenTexture());
  const shadowTex = track(createSoftShadowTexture());

  const root = new THREE.Group();
  const cupAssembly = new THREE.Group();
  const iceGroup = new THREE.Group();
  const accentPivot = new THREE.Group();
  accentPivot.position.y = 0.22;
  root.add(cupAssembly, iceGroup, accentPivot);

  // ---- 1. Thick Glass Wall (LatheGeometry with rounded thick base) ----
  const glassProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -1.16),
    new THREE.Vector2(0.56, -1.16),
    new THREE.Vector2(0.65, -1.11),
    new THREE.Vector2(0.68, -1.01),
    new THREE.Vector2(0.95, 1.08),
    new THREE.Vector2(0.96, 1.13),
    new THREE.Vector2(0.91, 1.15),
    new THREE.Vector2(0.89, 1.07),
    new THREE.Vector2(0.62, -0.94),
    new THREE.Vector2(0.53, -0.99),
    new THREE.Vector2(0.0, -0.99),
  ];
  const glassGeo = track(new THREE.LatheGeometry(glassProfile, 56));
  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.0,
      roughness: 0.09,
      transmission: 0.9,
      ior: 1.5,
      thickness: 0.42,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.4,
      normalMap: condensation.normalMap,
      normalScale: new THREE.Vector2(0.14, 0.14),
      roughnessMap: condensation.roughnessMap,
      transparent: true,
    }),
  );
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.renderOrder = 4;
  cupAssembly.add(glassMesh);

  // ---- 2. Minimalist Rim Ring & Angled Straw ----
  const rimGeo = track(new THREE.TorusGeometry(0.925, 0.022, 16, 56));
  const rimMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xfefdf9,
      roughness: 0.12,
      clearcoat: 1.0,
      transmission: 0.65,
      transparent: true,
    }),
  );
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.position.y = 1.12;
  cupAssembly.add(rimMesh);

  const strawGeo = track(new THREE.CylinderGeometry(0.044, 0.044, 2.55, 20));
  const strawMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x232720,
      roughness: 0.28,
      metalness: 0.55,
    }),
  );
  const strawMesh = new THREE.Mesh(strawGeo, strawMat);
  strawMesh.position.set(0.26, 0.48, -0.05);
  strawMesh.rotation.z = -0.19;
  cupAssembly.add(strawMesh);

  // ---- 3. Brand Silkscreen Decal (curved front face) ----
  const decalGeo = track(
    new THREE.CylinderGeometry(
      0.865,
      0.77,
      0.66,
      36,
      1,
      true,
      -Math.PI * 0.29,
      Math.PI * 0.58,
    ),
  );
  const decalMat = track(
    new THREE.MeshStandardMaterial({
      map: decalTex,
      transparent: true,
      roughness: 0.42,
      metalness: 0.05,
      depthWrite: false,
    }),
  );
  const decalMesh = new THREE.Mesh(decalGeo, decalMat);
  decalMesh.position.y = 0.08;
  decalMesh.renderOrder = 5;
  cupAssembly.add(decalMesh);

  // ---- 4. Two-Layer Liquid Volume + Sloshing Meniscus ----
  const targetColor = new THREE.Color(initialColor);
  const currentColor = targetColor.clone();
  const deepColor = currentColor.clone().multiplyScalar(0.58);
  const lightColor = currentColor.clone().lerp(new THREE.Color("#fff5df"), 0.22);

  const lowerLiquidProfile = [
    new THREE.Vector2(0.0, -0.96),
    new THREE.Vector2(0.56, -0.96),
    new THREE.Vector2(0.60, -0.90),
    new THREE.Vector2(0.71, -0.08),
    new THREE.Vector2(0.0, -0.08),
  ];
  const lowerLiquidGeo = track(new THREE.LatheGeometry(lowerLiquidProfile, 44));
  const lowerLiquidMat = track(
    new THREE.MeshPhysicalMaterial({
      color: deepColor,
      roughness: 0.22,
      metalness: 0.0,
      clearcoat: 0.45,
      envMapIntensity: 0.9,
    }),
  );
  const lowerLiquidMesh = new THREE.Mesh(lowerLiquidGeo, lowerLiquidMat);
  cupAssembly.add(lowerLiquidMesh);

  const upperLiquidProfile = [
    new THREE.Vector2(0.0, -0.10),
    new THREE.Vector2(0.71, -0.10),
    new THREE.Vector2(0.84, 0.72),
    new THREE.Vector2(0.0, 0.72),
  ];
  const upperLiquidGeo = track(new THREE.LatheGeometry(upperLiquidProfile, 44));
  const upperLiquidMat = track(
    new THREE.MeshPhysicalMaterial({
      color: currentColor,
      roughness: 0.14,
      metalness: 0.0,
      transmission: 0.28,
      ior: 1.35,
      thickness: 0.65,
      clearcoat: 0.7,
      transparent: true,
      opacity: 0.94,
    }),
  );
  const upperLiquidMesh = new THREE.Mesh(upperLiquidGeo, upperLiquidMat);
  cupAssembly.add(upperLiquidMesh);

  const meniscusGeo = track(new THREE.CircleGeometry(0.835, 44));
  const meniscusMat = track(
    new THREE.MeshPhysicalMaterial({
      color: lightColor,
      roughness: 0.08,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
  );
  const meniscusMesh = new THREE.Mesh(meniscusGeo, meniscusMat);
  meniscusMesh.rotation.x = -Math.PI / 2;
  meniscusMesh.position.y = 0.72;
  cupAssembly.add(meniscusMesh);

  // ---- 5. Sculpted Translucent Ice Cubes (RoundedBoxGeometry) ----
  const iceMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4fbff,
      roughness: 0.14,
      metalness: 0.0,
      transmission: 0.82,
      ior: 1.31,
      thickness: 0.36,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
      transparent: true,
    }),
  );

  interface IceData {
    mesh: THREE.Mesh;
    basePos: THREE.Vector3;
    baseRot: THREE.Euler;
    phase: number;
    explodeOffset: THREE.Vector3;
  }
  const iceCubes: IceData[] = [];
  const iceConfigs: Array<{ pos: [number, number, number]; s: number }> = [
    { pos: [-0.28, 0.7, 0.16], s: 0.34 },
    { pos: [0.24, 0.78, 0.22], s: 0.31 },
    { pos: [-0.04, 0.86, -0.22], s: 0.33 },
    { pos: [0.32, 0.56, -0.18], s: 0.29 },
    { pos: [-0.32, 0.44, -0.14], s: 0.3 },
    { pos: [0.02, 0.52, 0.3], s: 0.28 },
    { pos: [-0.14, 1.0, 0.08], s: 0.26 },
  ];

  iceConfigs.forEach((cfg, idx) => {
    const geo = track(new RoundedBoxGeometry(cfg.s, cfg.s * 0.92, cfg.s, 2, 0.055));
    const mesh = new THREE.Mesh(geo, iceMat);
    const basePos = new THREE.Vector3(...cfg.pos);
    const baseRot = new THREE.Euler(idx * 0.7, idx * 1.1, idx * 0.4);
    mesh.position.copy(basePos);
    mesh.rotation.copy(baseRot);
    mesh.renderOrder = 3;
    iceGroup.add(mesh);

    const angle = (idx / iceConfigs.length) * Math.PI * 2;
    iceCubes.push({
      mesh,
      basePos,
      baseRot,
      phase: idx * 1.05,
      explodeOffset: new THREE.Vector3(
        Math.cos(angle) * 0.48,
        0.55 + (idx % 3) * 0.28,
        Math.sin(angle) * 0.48,
      ),
    });
  });

  // ---- 6. 120 3D Condensation Droplets (InstancedMesh) ----
  const dropletCount = 120;
  const dropletGeo = track(new THREE.SphereGeometry(0.024, 8, 6));
  dropletGeo.scale(0.85, 1.25, 0.55);
  const dropletMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.03,
      metalness: 0.05,
      clearcoat: 1.0,
      transmission: 0.72,
      ior: 1.33,
      transparent: true,
      opacity: 0.85,
    }),
  );
  const droplets = new THREE.InstancedMesh(dropletGeo, dropletMat, dropletCount);
  droplets.renderOrder = 6;
  cupAssembly.add(droplets);

  const dropDummy = new THREE.Object3D();
  interface DropMeta {
    theta: number;
    y: number;
    scale: number;
    slideSpeed: number;
  }
  const dropMetas: DropMeta[] = [];
  for (let i = 0; i < dropletCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const y = -0.88 + Math.random() * 1.78;
    const isSlider = i < 12;
    dropMetas.push({
      theta,
      y,
      scale: isSlider ? 1.1 + Math.random() * 0.7 : 0.45 + Math.random() * 0.9,
      slideSpeed: isSlider ? 0.06 + Math.random() * 0.09 : 0,
    });
  }

  const updateDroplets = (dt: number) => {
    for (let i = 0; i < dropletCount; i++) {
      const m = dropMetas[i]!;
      if (m.slideSpeed > 0) {
        m.y -= m.slideSpeed * dt;
        if (m.y < -0.92) m.y = 0.88;
      }
      const t = (m.y + 1.01) / 2.09; // 0 bottom -> 1 top
      const r = THREE.MathUtils.lerp(0.68, 0.95, t) + 0.012;
      dropDummy.position.set(
        Math.cos(m.theta) * r,
        m.y,
        Math.sin(m.theta) * r,
      );
      dropDummy.lookAt(0, m.y, 0);
      dropDummy.scale.setScalar(m.scale);
      dropDummy.updateMatrix();
      droplets.setMatrixAt(i, dropDummy.matrix);
    }
    droplets.instanceMatrix.needsUpdate = true;
  };
  updateDroplets(0);

  // ---- 7. 80 Rising Internal Micro-Bubbles (InstancedMesh) ----
  const bubbleCount = 80;
  const bubbleGeo = track(new THREE.SphereGeometry(0.02, 6, 6));
  const bubbleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.05,
      metalness: 0.1,
      emissive: 0xfff8eb,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.62,
    }),
  );
  const bubbles = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbleCount);
  cupAssembly.add(bubbles);

  const bubbleDummy = new THREE.Object3D();
  const bubbleMetas = Array.from({ length: bubbleCount }, () => ({
    theta: Math.random() * Math.PI * 2,
    radial: 0.08 + Math.random() * 0.56,
    y: -0.9 + Math.random() * 1.56,
    speed: 0.18 + Math.random() * 0.34,
    scale: 0.45 + Math.random() * 0.9,
  }));

  const updateBubbles = (dt: number, time: number) => {
    for (let i = 0; i < bubbleCount; i++) {
      const b = bubbleMetas[i]!;
      b.y += b.speed * dt;
      if (b.y > 0.68) b.y = -0.9;
      const t = (b.y + 0.95) / 1.67;
      const maxR = THREE.MathUtils.lerp(0.52, 0.76, t);
      const r = Math.min(b.radial, maxR);
      const wobble = Math.sin(time * 2.2 + i) * 0.03;
      bubbleDummy.position.set(
        Math.cos(b.theta) * r + wobble,
        b.y,
        Math.sin(b.theta) * r,
      );
      bubbleDummy.scale.setScalar(b.scale);
      bubbleDummy.updateMatrix();
      bubbles.setMatrixAt(i, bubbleDummy.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;
  };

  // ---- 8. Orbiting Flavor Accents (7 pieces) ----
  let currentTone = resolveTone(initialTone);
  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: getAccentPalette(currentColor, currentTone),
      roughness: currentTone === "espresso" ? 0.32 : 0.44,
      metalness: 0.04,
      envMapIntensity: 0.9,
    }),
  );
  const accentCount = 7;
  let accentGeo = createIngredientGeometry(currentTone);
  const accents: Array<{
    mesh: THREE.Mesh;
    angle: number;
    yOffset: number;
    radiusBase: number;
    speed: number;
  }> = [];

  for (let i = 0; i < accentCount; i++) {
    const angle = (i / accentCount) * Math.PI * 2;
    const mesh = new THREE.Mesh(accentGeo, accentMat);
    const yOffset = ((i % 3) - 1) * 0.44;
    const radiusBase = 1.38 + (i % 2) * 0.24;
    mesh.position.set(
      Math.cos(angle) * radiusBase,
      yOffset,
      Math.sin(angle) * radiusBase,
    );
    mesh.rotation.set(i * 0.8, i * 0.5, i * 0.3);
    accentPivot.add(mesh);
    accents.push({
      mesh,
      angle,
      yOffset,
      radiusBase,
      speed: 0.85 + (i % 3) * 0.16,
    });
  }

  // ---- 9. Soft Contact Shadow Plane ----
  const shadowGeo = track(new THREE.PlaneGeometry(2.7, 1.05));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    }),
  );
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = -1.42;

  // ---- Animation State ----
  let time = 0;
  let whipSpin = 0;
  let burstPulse = 0;
  let sloshX = 0;
  let sloshZ = 0;

  const setTargetFlavor = (
    colorHex: string,
    toneId?: string,
    triggerWhipSpin = true,
  ) => {
    targetColor.set(colorHex);
    const nextTone = resolveTone(toneId);
    if (nextTone !== currentTone) {
      currentTone = nextTone;
      const oldGeo = accentGeo;
      accentGeo = createIngredientGeometry(nextTone);
      accents.forEach((a) => {
        a.mesh.geometry = accentGeo;
      });
      oldGeo.dispose();
    }
    if (triggerWhipSpin) {
      whipSpin = Math.PI * 2;
      burstPulse = 0.65;
    }
  };

  const update = (dt: number, state: CupFrameState) => {
    const safeDt = Math.min(dt, 0.05);
    time += safeDt;

    // Color morph
    const lerpSpeed = Math.min(safeDt * 4.5, 1);
    currentColor.lerp(targetColor, lerpSpeed);
    deepColor.copy(currentColor).multiplyScalar(0.56);
    lightColor.copy(currentColor).lerp(new THREE.Color("#fff5df"), 0.24);
    upperLiquidMat.color.copy(currentColor);
    lowerLiquidMat.color.copy(deepColor);
    meniscusMat.color.copy(lightColor);
    accentMat.color.lerp(getAccentPalette(currentColor, currentTone), lerpSpeed);

    // Decay whip-spin & burst pulse
    whipSpin = THREE.MathUtils.lerp(whipSpin, 0, Math.min(safeDt * 5.2, 1));
    burstPulse = THREE.MathUtils.lerp(burstPulse, 0, Math.min(safeDt * 3.8, 1));

    // Meniscus slosh reacting to scroll velocity & drag
    const targetSloshX = THREE.MathUtils.clamp(
      state.scrollVelocity * 0.0022 + state.dragPitch * 0.35,
      -0.22,
      0.22,
    );
    const targetSloshZ = THREE.MathUtils.clamp(
      state.mouseX * 0.12 - state.dragYaw * 0.04,
      -0.2,
      0.2,
    );
    sloshX = THREE.MathUtils.lerp(sloshX, targetSloshX, Math.min(safeDt * 6, 1));
    sloshZ = THREE.MathUtils.lerp(sloshZ, targetSloshZ, Math.min(safeDt * 6, 1));
    meniscusMesh.rotation.x = -Math.PI / 2 + sloshX + Math.sin(time * 2.4) * 0.025;
    meniscusMesh.rotation.z = sloshZ + Math.cos(time * 1.9) * 0.02;

    // Subtle idle float + mouse parallax + whip spin
    cupAssembly.position.y = Math.sin(time * 1.45) * 0.055;
    cupAssembly.rotation.y =
      state.dragYaw + whipSpin + state.mouseX * 0.24 + Math.sin(time * 0.5) * 0.06;
    cupAssembly.rotation.x =
      state.dragPitch + state.mouseY * 0.12;
    iceGroup.rotation.y = cupAssembly.rotation.y * 0.92;
    iceGroup.rotation.x = cupAssembly.rotation.x;

    // Ice cubes bob & explode outward during storytelling chapters
    const exp = THREE.MathUtils.clamp(state.explodeFactor + burstPulse * 0.45, 0, 1.35);
    iceCubes.forEach((ice) => {
      const bob = Math.sin(time * 1.85 + ice.phase) * 0.032;
      ice.mesh.position.set(
        ice.basePos.x + ice.explodeOffset.x * exp * 0.85,
        ice.basePos.y + bob + ice.explodeOffset.y * exp,
        ice.basePos.z + ice.explodeOffset.z * exp * 0.85,
      );
      ice.mesh.rotation.set(
        ice.baseRot.x + time * 0.12 + exp * 0.45,
        ice.baseRot.y + time * 0.18,
        ice.baseRot.z + exp * 0.25,
      );
    });

    // Orbiting ingredient halo expands wide on Chapter 1 & whip-spin
    accentPivot.rotation.y += safeDt * (0.28 + exp * 0.32);
    accentPivot.rotation.x = Math.sin(time * 0.65) * 0.08 + state.mouseY * 0.08;
    const haloScale = 1 + exp * 0.62 + burstPulse * 0.38;
    accents.forEach((a, i) => {
      const ang = a.angle;
      const r = a.radiusBase * haloScale;
      a.mesh.position.set(
        Math.cos(ang) * r,
        a.yOffset * (1 + exp * 0.55) + Math.sin(time * a.speed + i) * 0.11,
        Math.sin(ang) * r,
      );
      a.mesh.rotation.x += safeDt * (0.45 + (i % 2) * 0.25);
      a.mesh.rotation.z += safeDt * 0.32;
    });

    // Update 3D droplets & rising bubbles
    updateDroplets(safeDt);
    updateBubbles(safeDt, time);

    // Shadow shrinks & fades as cup lifts off hero
    const shadowVis = THREE.MathUtils.clamp(1 - state.liftFactor * 1.4, 0, 1);
    shadowMat.opacity = shadowVis * 0.85;
    shadowMesh.scale.setScalar(0.85 + shadowVis * 0.18);
    shadowMesh.visible = shadowVis > 0.02;

    if (state.opacity !== undefined) {
      root.visible = state.opacity > 0.02;
    }
  };

  const dispose = () => {
    accentGeo.dispose();
    disposables.forEach((d) => d.dispose());
  };

  return {
    root,
    shadowMesh,
    setTargetFlavor,
    update,
    dispose,
  };
}
