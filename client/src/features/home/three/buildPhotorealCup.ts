import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  createCitrusWheelTexture,
  createCondensationMaps,
  createElixirSilkscreenTexture,
  createLiquidSwirlTexture,
  createMintLeafTexture,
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

function getSwirlPalette(
  tone: CupFlavorTone,
  fallbackHex: string,
): { base: string; secondary: string; foam: string; attenuation: string } {
  if (tone === "espresso") {
    return {
      base: "#6b412c",
      secondary: "#e9d7bd", // rich condensed milk ribbons
      foam: "#dfc4a2",
      attenuation: "#3b2013",
    };
  }
  if (tone === "avocado") {
    return {
      base: "#8da65c",
      secondary: "#eef3d8", // velvety fresh milk swirl
      foam: "#c8d99c",
      attenuation: "#5a7234",
    };
  }
  if (tone === "citrus") {
    return {
      base: "#f09336",
      secondary: "#d95b1e",
      foam: "#ffe2a6",
      attenuation: "#c75812",
    };
  }
  if (tone === "botanical") {
    return {
      base: "#5f8c60",
      secondary: "#3a5e3c",
      foam: "#d7e8cf",
      attenuation: "#2e4e30",
    };
  }
  if (tone === "mango") {
    return {
      base: "#e79e2d",
      secondary: "#b86416",
      foam: "#ffe49e",
      attenuation: "#c97312",
    };
  }
  return {
    base: fallbackHex,
    secondary: "#5c4028",
    foam: "#fff2dc",
    attenuation: fallbackHex,
  };
}

/**
 * Applies deterministic smooth trig displacement to give each ice cube
 * organic hand-melted bevels instead of rigid factory boxes.
 */
function createOrganicIceGeometry(
  size: number,
  seed: number,
): THREE.BufferGeometry {
  const geo = new RoundedBoxGeometry(size, size * 0.92, size, 3, 0.068);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      Math.sin(x * 7.2 + seed) * Math.cos(y * 6.5 - seed * 0.7) * 0.018 +
      Math.sin(z * 8.1 + seed * 1.3) * 0.012;
    pos.setXYZ(i, x + n, y + n * 0.7, z - n * 0.6);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted roasted coffee bean with real central cleft groove.
 */
function createCoffeeBeanMesh(
  geoCache: THREE.BufferGeometry[],
  mat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const bodyGeo = new THREE.SphereGeometry(0.15, 22, 16);
  bodyGeo.scale(0.86, 1.38, 0.66);
  geoCache.push(bodyGeo);
  const body = new THREE.Mesh(bodyGeo, mat);

  // Dark cleft seam
  const cleftGeo = new THREE.BoxGeometry(0.032, 0.36, 0.05);
  geoCache.push(cleftGeo);
  const cleftMat = new THREE.MeshBasicMaterial({ color: 0x160c07 });
  const cleft = new THREE.Mesh(cleftGeo, cleftMat);
  cleft.position.z = 0.088;
  cleft.rotation.z = 0.14;
  g.add(body, cleft);
  return g;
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
  const citrusTex = track(createCitrusWheelTexture());
  const mintTex = track(createMintLeafTexture());

  // Pre-build marbled swirl textures for all 5 flavor tones for instant crisp morphs
  const swirlTextures: Record<CupFlavorTone, THREE.CanvasTexture> = {
    mango: track(
      createLiquidSwirlTexture("#e79e2d", "#b86416", "#ffe49e"),
    ),
    espresso: track(
      createLiquidSwirlTexture("#6b412c", "#e9d7bd", "#dfc4a2"),
    ),
    avocado: track(
      createLiquidSwirlTexture("#8da65c", "#eef3d8", "#c8d99c"),
    ),
    citrus: track(
      createLiquidSwirlTexture("#f09336", "#d95b1e", "#ffe2a6"),
    ),
    botanical: track(
      createLiquidSwirlTexture("#5f8c60", "#3a5e3c", "#d7e8cf"),
    ),
    default: track(
      createLiquidSwirlTexture(initialColor, "#5c4028", "#fff2dc"),
    ),
  };

  const root = new THREE.Group();
  const cupAssembly = new THREE.Group();
  const iceGroup = new THREE.Group();
  const accentPivot = new THREE.Group();
  accentPivot.position.y = 0.24;
  root.add(cupAssembly, iceGroup, accentPivot);

  // ---- 1. Heavy-Base Specialty Café Glass (LatheGeometry, 72 segments) ----
  const glassProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -1.2),
    new THREE.Vector2(0.55, -1.2),
    new THREE.Vector2(0.64, -1.16),
    new THREE.Vector2(0.69, -1.06),
    new THREE.Vector2(0.71, -0.9),
    new THREE.Vector2(0.8, -0.1),
    new THREE.Vector2(0.91, 0.72),
    new THREE.Vector2(0.96, 1.08),
    new THREE.Vector2(0.97, 1.13),
    new THREE.Vector2(0.93, 1.16),
    new THREE.Vector2(0.9, 1.12),
    new THREE.Vector2(0.88, 1.05),
    new THREE.Vector2(0.64, -0.9),
    new THREE.Vector2(0.55, -0.97),
    new THREE.Vector2(0.0, -0.97),
  ];
  const glassGeo = track(new THREE.LatheGeometry(glassProfile, 72));
  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.0,
      roughness: 0.055,
      transmission: 0.94,
      ior: 1.52,
      thickness: 0.52,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.85,
      normalMap: condensation.normalMap,
      normalScale: new THREE.Vector2(0.11, 0.11),
      roughnessMap: condensation.roughnessMap,
      transparent: true,
    }),
  );
  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.renderOrder = 4;
  cupAssembly.add(glassMesh);

  // Delicate glossy glass rim ring
  const rimGeo = track(new THREE.TorusGeometry(0.935, 0.018, 18, 64));
  const rimMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.04,
      transmission: 0.85,
      ior: 1.52,
      clearcoat: 1.0,
      envMapIntensity: 2.0,
      transparent: true,
    }),
  );
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.rotation.x = Math.PI / 2;
  rimMesh.position.y = 1.14;
  cupAssembly.add(rimMesh);

  // ---- 2. Clear Borosilicate Glass Straw ----
  const strawGeo = track(new THREE.CylinderGeometry(0.048, 0.048, 2.65, 24, 1, true));
  const strawMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4fafc,
      roughness: 0.04,
      metalness: 0.0,
      transmission: 0.92,
      ior: 1.47,
      thickness: 0.18,
      clearcoat: 1.0,
      envMapIntensity: 1.8,
      side: THREE.DoubleSide,
      transparent: true,
    }),
  );
  const strawMesh = new THREE.Mesh(strawGeo, strawMat);
  strawMesh.position.set(0.27, 0.52, -0.06);
  strawMesh.rotation.z = -0.19;
  strawMesh.renderOrder = 5;
  cupAssembly.add(strawMesh);

  // ---- 3. Brand Silkscreen Decal (curved front face) ----
  const decalGeo = track(
    new THREE.CylinderGeometry(
      0.86,
      0.77,
      0.66,
      40,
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
      roughness: 0.36,
      metalness: 0.05,
      depthWrite: false,
    }),
  );
  const decalMesh = new THREE.Mesh(decalGeo, decalMat);
  decalMesh.position.y = 0.06;
  decalMesh.renderOrder = 6;
  cupAssembly.add(decalMesh);

  // ---- 4. Beer-Lambert Marbled Liquid Volume + Micro-Foam Collar ----
  let currentTone = resolveTone(initialTone);
  const initPalette = getSwirlPalette(currentTone, initialColor);
  const targetColor = new THREE.Color(initPalette.base);
  const currentColor = targetColor.clone();
  const targetAtten = new THREE.Color(initPalette.attenuation);
  const currentAtten = targetAtten.clone();
  const targetFoam = new THREE.Color(initPalette.foam);
  const currentFoam = targetFoam.clone();

  const liquidProfile = [
    new THREE.Vector2(0.0, -0.94),
    new THREE.Vector2(0.55, -0.94),
    new THREE.Vector2(0.62, -0.86),
    new THREE.Vector2(0.75, -0.08),
    new THREE.Vector2(0.85, 0.72),
    new THREE.Vector2(0.0, 0.72),
  ];
  const liquidGeo = track(new THREE.LatheGeometry(liquidProfile, 64));
  const liquidMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: swirlTextures[currentTone],
      roughness: 0.14,
      metalness: 0.0,
      transmission: 0.42,
      ior: 1.35,
      thickness: 1.25,
      attenuationColor: currentAtten,
      attenuationDistance: 0.72,
      clearcoat: 0.75,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.35,
      transparent: true,
      opacity: 0.96,
    }),
  );
  const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
  liquidMesh.renderOrder = 1;
  cupAssembly.add(liquidMesh);

  // Creamy micro-foam meniscus collar
  const meniscusGeo = track(new THREE.CircleGeometry(0.845, 48));
  const meniscusMat = track(
    new THREE.MeshPhysicalMaterial({
      color: currentFoam,
      roughness: 0.16,
      metalness: 0.0,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    }),
  );
  const meniscusMesh = new THREE.Mesh(meniscusGeo, meniscusMat);
  meniscusMesh.rotation.x = -Math.PI / 2;
  meniscusMesh.position.y = 0.72;
  meniscusMesh.renderOrder = 2;
  cupAssembly.add(meniscusMesh);

  // ---- 5. 7 Organic Hand-Melted Ice Cubes ----
  const iceMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xf7fcff,
      roughness: 0.11,
      metalness: 0.0,
      transmission: 0.92,
      ior: 1.31,
      thickness: 0.45,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 2.2,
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
    { pos: [-0.26, 0.68, 0.18], s: 0.36 },
    { pos: [0.24, 0.76, 0.2], s: 0.33 },
    { pos: [-0.04, 0.84, -0.24], s: 0.35 },
    { pos: [0.3, 0.52, -0.2], s: 0.31 },
    { pos: [-0.32, 0.42, -0.14], s: 0.32 },
    { pos: [0.02, 0.48, 0.3], s: 0.3 },
    { pos: [-0.12, 0.98, 0.06], s: 0.28 },
  ];

  iceConfigs.forEach((cfg, idx) => {
    const geo = track(createOrganicIceGeometry(cfg.s, idx * 3.1 + 1.4));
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
        Math.cos(angle) * 0.5,
        0.58 + (idx % 3) * 0.26,
        Math.sin(angle) * 0.5,
      ),
    });
  });

  // ---- 6. 120 3D Sliding Condensation Droplets (InstancedMesh) ----
  const dropletCount = 120;
  const dropletGeo = track(new THREE.SphereGeometry(0.023, 8, 6));
  dropletGeo.scale(0.85, 1.3, 0.52);
  const dropletMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.02,
      metalness: 0.04,
      clearcoat: 1.0,
      transmission: 0.8,
      ior: 1.33,
      envMapIntensity: 2.0,
      transparent: true,
      opacity: 0.88,
    }),
  );
  const droplets = new THREE.InstancedMesh(dropletGeo, dropletMat, dropletCount);
  droplets.renderOrder = 7;
  cupAssembly.add(droplets);

  const dropDummy = new THREE.Object3D();
  const dropMetas = Array.from({ length: dropletCount }, (_, i) => ({
    theta: Math.random() * Math.PI * 2,
    y: -0.84 + Math.random() * 1.76,
    scale: i < 14 ? 1.05 + Math.random() * 0.7 : 0.45 + Math.random() * 0.85,
    slideSpeed: i < 14 ? 0.055 + Math.random() * 0.085 : 0,
  }));

  const updateDroplets = (dt: number) => {
    for (let i = 0; i < dropletCount; i++) {
      const m = dropMetas[i]!;
      if (m.slideSpeed > 0) {
        m.y -= m.slideSpeed * dt;
        if (m.y < -0.88) m.y = 0.9;
      }
      const t = (m.y + 0.9) / 1.98;
      const r = THREE.MathUtils.lerp(0.71, 0.955, t) + 0.014;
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
  const bubbleGeo = track(new THREE.SphereGeometry(0.019, 6, 6));
  const bubbleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.04,
      metalness: 0.1,
      emissive: 0xfff8eb,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0.65,
    }),
  );
  const bubbles = new THREE.InstancedMesh(bubbleGeo, bubbleMat, bubbleCount);
  bubbles.renderOrder = 2;
  cupAssembly.add(bubbles);

  const bubbleDummy = new THREE.Object3D();
  const bubbleMetas = Array.from({ length: bubbleCount }, () => ({
    theta: Math.random() * Math.PI * 2,
    radial: 0.08 + Math.random() * 0.56,
    y: -0.88 + Math.random() * 1.54,
    speed: 0.18 + Math.random() * 0.34,
    scale: 0.42 + Math.random() * 0.85,
  }));

  const updateBubbles = (dt: number, time: number) => {
    for (let i = 0; i < bubbleCount; i++) {
      const b = bubbleMetas[i]!;
      b.y += b.speed * dt;
      if (b.y > 0.68) b.y = -0.88;
      const t = (b.y + 0.94) / 1.66;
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

  // ---- 8. Detailed Photorealistic Orbiting Garnishes ----
  let garnishDisposables: Array<{ dispose: () => void }> = [];
  interface GarnishItem {
    obj: THREE.Object3D;
    angle: number;
    yOffset: number;
    radiusBase: number;
    speed: number;
  }
  let garnishes: GarnishItem[] = [];

  const clearGarnishes = () => {
    garnishes.forEach((g) => accentPivot.remove(g.obj));
    garnishes = [];
    garnishDisposables.forEach((d) => d.dispose());
    garnishDisposables = [];
  };

  const buildGarnishes = (tone: CupFlavorTone) => {
    clearGarnishes();
    const gTrack = <T extends { dispose: () => void }>(x: T): T => {
      garnishDisposables.push(x);
      return x;
    };

    const count = 6;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const yOffset = ((i % 3) - 1) * 0.44;
      const radiusBase = 1.38 + (i % 2) * 0.22;
      let obj: THREE.Object3D;

      if (tone === "espresso") {
        const mat = gTrack(
          new THREE.MeshPhysicalMaterial({
            color: 0x3b2318,
            roughness: 0.22,
            metalness: 0.06,
            clearcoat: 0.9,
            clearcoatRoughness: 0.14,
            envMapIntensity: 1.5,
          }),
        );
        const geoCache: THREE.BufferGeometry[] = [];
        obj = createCoffeeBeanMesh(geoCache, mat);
        geoCache.forEach((gg) => gTrack(gg));
      } else if (i % 2 === 0 && (tone === "mango" || tone === "citrus")) {
        // Realistic citrus wheel slice
        const geo = gTrack(new THREE.CylinderGeometry(0.24, 0.24, 0.045, 28));
        geo.rotateX(Math.PI / 2);
        const mat = gTrack(
          new THREE.MeshPhysicalMaterial({
            map: citrusTex,
            roughness: 0.24,
            clearcoat: 0.85,
            transparent: true,
          }),
        );
        obj = new THREE.Mesh(geo, mat);
      } else if (tone === "mango") {
        // Glossy diced mango cube
        const geo = gTrack(createOrganicIceGeometry(0.24, i * 2.2));
        const mat = gTrack(
          new THREE.MeshPhysicalMaterial({
            color: 0xf4a922,
            roughness: 0.18,
            clearcoat: 1.0,
            clearcoatRoughness: 0.08,
            envMapIntensity: 1.4,
          }),
        );
        obj = new THREE.Mesh(geo, mat);
      } else if (tone === "avocado" && i % 2 === 0) {
        // Curved velvety avocado crescent
        const geo = gTrack(new THREE.SphereGeometry(0.2, 20, 14));
        geo.scale(1.4, 0.85, 0.3);
        const mat = gTrack(
          new THREE.MeshPhysicalMaterial({
            color: 0x8ea954,
            roughness: 0.42,
            clearcoat: 0.45,
          }),
        );
        obj = new THREE.Mesh(geo, mat);
      } else {
        // Realistic veined mint leaf
        const geo = gTrack(new THREE.SphereGeometry(0.18, 16, 12));
        geo.scale(1.55, 0.8, 0.14);
        const mat = gTrack(
          new THREE.MeshPhysicalMaterial({
            map: mintTex,
            roughness: 0.35,
            clearcoat: 0.4,
          }),
        );
        obj = new THREE.Mesh(geo, mat);
      }

      obj.position.set(
        Math.cos(angle) * radiusBase,
        yOffset,
        Math.sin(angle) * radiusBase,
      );
      obj.rotation.set(i * 0.7, i * 0.5, i * 0.3);
      accentPivot.add(obj);
      garnishes.push({
        obj,
        angle,
        yOffset,
        radiusBase,
        speed: 0.82 + (i % 3) * 0.18,
      });
    }
  };
  buildGarnishes(currentTone);

  // ---- 9. Soft Contact Shadow Plane ----
  const shadowGeo = track(new THREE.PlaneGeometry(2.8, 1.05));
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

  // ---- Animation Controller ----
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
    const nextTone = resolveTone(toneId);
    const pal = getSwirlPalette(nextTone, colorHex);
    targetColor.set(pal.base);
    targetAtten.set(pal.attenuation);
    targetFoam.set(pal.foam);

    if (nextTone !== currentTone) {
      currentTone = nextTone;
      liquidMat.map = swirlTextures[nextTone];
      liquidMat.needsUpdate = true;
      buildGarnishes(nextTone);
    }
    if (triggerWhipSpin) {
      whipSpin = Math.PI * 2;
      burstPulse = 0.55;
    }
  };

  const update = (dt: number, state: CupFrameState) => {
    const safeDt = Math.min(dt, 0.05);
    time += safeDt;

    const lerpRate = Math.min(safeDt * 4.5, 1);
    currentColor.lerp(targetColor, lerpRate);
    currentAtten.lerp(targetAtten, lerpRate);
    currentFoam.lerp(targetFoam, lerpRate);
    liquidMat.attenuationColor.copy(currentAtten);
    meniscusMat.color.copy(currentFoam);

    whipSpin = THREE.MathUtils.lerp(whipSpin, 0, Math.min(safeDt * 5.2, 1));
    burstPulse = THREE.MathUtils.lerp(burstPulse, 0, Math.min(safeDt * 3.8, 1));

    const targetSloshX = THREE.MathUtils.clamp(
      state.scrollVelocity * 0.002 + state.dragPitch * 0.3,
      -0.2,
      0.2,
    );
    const targetSloshZ = THREE.MathUtils.clamp(
      state.mouseX * 0.1 - state.dragYaw * 0.035,
      -0.18,
      0.18,
    );
    sloshX = THREE.MathUtils.lerp(sloshX, targetSloshX, Math.min(safeDt * 6, 1));
    sloshZ = THREE.MathUtils.lerp(sloshZ, targetSloshZ, Math.min(safeDt * 6, 1));
    meniscusMesh.rotation.x = -Math.PI / 2 + sloshX + Math.sin(time * 2.2) * 0.022;
    meniscusMesh.rotation.z = sloshZ + Math.cos(time * 1.8) * 0.018;

    cupAssembly.position.y = Math.sin(time * 1.4) * 0.048;
    cupAssembly.rotation.y =
      state.dragYaw + whipSpin + state.mouseX * 0.22 + Math.sin(time * 0.45) * 0.05;
    cupAssembly.rotation.x = state.dragPitch + state.mouseY * 0.1;
    iceGroup.rotation.y = cupAssembly.rotation.y * 0.92;
    iceGroup.rotation.x = cupAssembly.rotation.x;

    const exp = THREE.MathUtils.clamp(state.explodeFactor + burstPulse * 0.38, 0, 1.2);
    iceCubes.forEach((ice) => {
      const bob = Math.sin(time * 1.8 + ice.phase) * 0.03;
      ice.mesh.position.set(
        ice.basePos.x + ice.explodeOffset.x * exp * 0.72,
        ice.basePos.y + bob + ice.explodeOffset.y * exp,
        ice.basePos.z + ice.explodeOffset.z * exp * 0.72,
      );
      ice.mesh.rotation.set(
        ice.baseRot.x + time * 0.12 + exp * 0.4,
        ice.baseRot.y + time * 0.16,
        ice.baseRot.z + exp * 0.22,
      );
    });

    accentPivot.rotation.y += safeDt * (0.24 + exp * 0.28);
    accentPivot.rotation.x = Math.sin(time * 0.6) * 0.07 + state.mouseY * 0.07;
    const haloScale = 1 + exp * 0.48 + burstPulse * 0.32;
    garnishes.forEach((g, i) => {
      const r = g.radiusBase * haloScale;
      g.obj.position.set(
        Math.cos(g.angle) * r,
        g.yOffset * (1 + exp * 0.42) + Math.sin(time * g.speed + i) * 0.1,
        Math.sin(g.angle) * r,
      );
      g.obj.rotation.x += safeDt * (0.38 + (i % 2) * 0.2);
      g.obj.rotation.z += safeDt * 0.28;
    });

    updateDroplets(safeDt);
    updateBubbles(safeDt, time);

    const shadowVis = THREE.MathUtils.clamp(1 - state.liftFactor * 1.4, 0, 1);
    shadowMat.opacity = shadowVis * 0.85;
    shadowMesh.scale.setScalar(0.85 + shadowVis * 0.18);
    shadowMesh.visible = shadowVis > 0.02;

    if (state.opacity !== undefined) {
      root.visible = state.opacity > 0.02;
    }
  };

  const dispose = () => {
    clearGarnishes();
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
