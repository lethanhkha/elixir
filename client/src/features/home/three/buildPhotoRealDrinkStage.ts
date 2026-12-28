import * as THREE from "three";

export type DrinkFlavorTone =
  | "mango"
  | "espresso"
  | "avocado"
  | "citrus"
  | "botanical";

export interface DrinkFrameState {
  scrollVelocity: number;
  explodeFactor: number;
  liftFactor: number;
  mouseX: number;
  mouseY: number;
  dragYaw: number;
  dragPitch: number;
  opacity?: number;
}

export interface PhotoRealDrinkStageController {
  root: THREE.Group;
  shadowMesh: THREE.Mesh;
  setTargetFlavor: (
    colorHex: string,
    toneId?: string,
    triggerMorph?: boolean,
  ) => void;
  update: (dt: number, state: DrinkFrameState) => void;
  dispose: () => void;
}

const TONE_LIST: DrinkFlavorTone[] = [
  "mango",
  "espresso",
  "avocado",
  "citrus",
  "botanical",
];

const TONE_IMAGE_MAP: Record<DrinkFlavorTone, string> = {
  mango: "/images/hero-3d/mango.png",
  espresso: "/images/hero-3d/espresso.png",
  avocado: "/images/hero-3d/avocado.png",
  citrus: "/images/hero-3d/citrus.png",
  botanical: "/images/hero-3d/botanical.png",
};

function resolveTone(toneId?: string): DrinkFlavorTone {
  if (
    toneId === "mango" ||
    toneId === "espresso" ||
    toneId === "avocado" ||
    toneId === "citrus" ||
    toneId === "botanical"
  ) {
    return toneId;
  }
  return "mango";
}

function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2,
    );
    grad.addColorStop(0, "rgba(255, 255, 255, 1.0)");
    grad.addColorStop(0.32, "rgba(255, 250, 240, 0.72)");
    grad.addColorStop(0.68, "rgba(255, 236, 204, 0.18)");
    grad.addColorStop(1, "rgba(255, 236, 204, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.04,
      size / 2,
      size / 2,
      size * 0.48,
    );
    grad.addColorStop(0, "rgba(28, 22, 16, 0.42)");
    grad.addColorStop(0.45, "rgba(28, 22, 16, 0.18)");
    grad.addColorStop(0.78, "rgba(28, 22, 16, 0.04)");
    grad.addColorStop(1, "rgba(28, 22, 16, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCurvedDrinkGeometry(
  width = 1.92,
  height = 2.56,
  segX = 28,
  segY = 36,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(width, height, segX, segY);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const u = x / (width * 0.5); // -1..1
    // Gentle cylindrical curvature so tilting reveals genuine volumetric glass depth
    const z = Math.cos(u * Math.PI * 0.45) * 0.24 - 0.12;
    pos.setZ(i, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

const DRINK_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vViewPos;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalWorld = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const DRINK_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uTexA;
  uniform sampler2D uTexB;
  uniform float uMix;
  uniform vec2 uTilt;
  uniform float uTime;
  uniform vec3 uFlavorColor;
  uniform float uOpacity;

  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vViewPos;

  void main() {
    // Subtle liquid ripple wave during cross-morph transition between drinks
    float morphWave = sin(uMix * 3.14159265);
    vec2 ripple = vec2(
      sin(vUv.y * 18.0 + uTime * 8.0) * 0.012,
      cos(vUv.x * 14.0 - uTime * 6.0) * 0.008
    ) * morphWave;

    vec4 colA = texture2D(uTexA, clamp(vUv + ripple * uMix, 0.0, 1.0));
    vec4 colB = texture2D(uTexB, clamp(vUv - ripple * (1.0 - uMix), 0.0, 1.0));

    float smoothMix = smoothstep(0.0, 1.0, uMix);
    vec4 tex = mix(colA, colB, smoothMix);

    if (tex.a < 0.015) discard;

    // Slight scale-safe lighting highlight anchored to studio tilt
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(vViewPos);
    float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.4);

    // Dynamic commercial studio softbox specular streak sliding across the glass
    float streakCenter = 0.34 - uTilt.x * 0.42 + sin(uTime * 0.6) * 0.025;
    float streakDist = abs(vUv.x - streakCenter);
    float streakMain = smoothstep(0.11, 0.0, streakDist) * 0.22;
    float streakFine = smoothstep(0.028, 0.0, abs(vUv.x - (streakCenter - 0.06))) * 0.20;
    // Fade specular gently at the very top/bottom outer edges
    float vertMask = smoothstep(0.06, 0.22, vUv.y) * smoothstep(0.96, 0.78, vUv.y);
    float specular = (streakMain + streakFine) * vertMask;

    // Warm rim light along silhouette edge so the cutout feels lit by the scene
    float edgeMask = smoothstep(0.12, 0.85, tex.a);
    vec3 rimColor = mix(vec3(1.0, 0.96, 0.88), uFlavorColor, 0.38);
    vec3 finalRgb = tex.rgb;
    finalRgb += vec3(1.0, 0.98, 0.94) * specular * edgeMask;
    finalRgb += rimColor * fresnel * 0.26 * edgeMask;

    gl_FragColor = vec4(finalRgb, tex.a * uOpacity);
    #include <colorspace_fragment>
  }
`;

const AURA_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AURA_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    float d = length((vUv - 0.5) * vec2(1.15, 0.95));
    float glow = smoothstep(0.55, 0.0, d);
    glow = pow(glow, 1.8);
    gl_FragColor = vec4(uColor, glow * uOpacity);
    #include <colorspace_fragment>
  }
`;

interface ParticleMeta {
  baseX: number;
  baseY: number;
  baseZ: number;
  speed: number;
  phase: number;
  drift: number;
}

export function buildPhotoRealDrinkStage(
  initialColorHex: string,
  initialToneId?: string,
  maxAnisotropy = 4,
): PhotoRealDrinkStageController {
  const root = new THREE.Group();
  const initialTone = resolveTone(initialToneId);

  const loader = new THREE.TextureLoader();
  const textures: Partial<Record<DrinkFlavorTone, THREE.Texture>> = {};

  // Preload all 5 cutout PNGs so hover flavor morphs feel instantaneous
  TONE_LIST.forEach((tone) => {
    const tex = loader.load(TONE_IMAGE_MAP[tone]);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    textures[tone] = tex;
  });

  const startTex = textures[initialTone]!;
  const currentColor = new THREE.Color(initialColorHex);
  const targetColor = new THREE.Color(initialColorHex);

  // Curved 3D drink mesh
  const drinkGeo = createCurvedDrinkGeometry(1.92, 2.56, 28, 36);
  const drinkUniforms = {
    uTexA: { value: startTex as THREE.Texture },
    uTexB: { value: startTex as THREE.Texture },
    uMix: { value: 0 },
    uTilt: { value: new THREE.Vector2(0, 0) },
    uTime: { value: 0 },
    uFlavorColor: { value: currentColor.clone() },
    uOpacity: { value: 1 },
  };
  const drinkMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: drinkUniforms,
    vertexShader: DRINK_VERTEX_SHADER,
    fragmentShader: DRINK_FRAGMENT_SHADER,
  });
  const drinkMesh = new THREE.Mesh(drinkGeo, drinkMat);
  drinkMesh.renderOrder = 2;
  root.add(drinkMesh);

  // Subtle backlight studio aura tinted by the active drink flavor
  const auraGeo = new THREE.PlaneGeometry(3.2, 3.6);
  const auraUniforms = {
    uColor: { value: currentColor.clone() },
    uOpacity: { value: 0.22 },
  };
  const auraMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: auraUniforms,
    vertexShader: AURA_VERTEX_SHADER,
    fragmentShader: AURA_FRAGMENT_SHADER,
  });
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  auraMesh.position.set(0, -0.04, -0.45);
  auraMesh.renderOrder = 1;
  root.add(auraMesh);

  // 3D WebGL Floating Atmosphere: cool mist & sunlit droplets orbiting in depth
  const particleCount = 56;
  const positions = new Float32Array(particleCount * 3);
  const metas: ParticleMeta[] = [];

  for (let i = 0; i < particleCount; i++) {
    const angle = (i / particleCount) * Math.PI * 2 + (i % 7) * 0.43;
    const isFront = i % 2 === 0;
    const radius = 0.85 + ((i * 37) % 100) / 100 * 0.72;
    const baseX = Math.cos(angle) * radius;
    const baseY = (((i * 53) % 100) / 100 - 0.5) * 2.5;
    const baseZ = isFront
      ? 0.26 + ((i * 19) % 100) / 100 * 0.45
      : -0.26 - ((i * 29) % 100) / 100 * 0.45;

    positions[i * 3] = baseX;
    positions[i * 3 + 1] = baseY;
    positions[i * 3 + 2] = baseZ;
    metas.push({
      baseX,
      baseY,
      baseZ,
      speed: 0.28 + ((i * 17) % 100) / 100 * 0.45,
      phase: (i * 1.13) % (Math.PI * 2),
      drift: 0.06 + ((i * 13) % 100) / 100 * 0.12,
    });
  }

  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const glowTex = createSoftGlowTexture();
  const particleMat = new THREE.PointsMaterial({
    map: glowTex,
    color: new THREE.Color("#FFFDF6"),
    size: 0.11,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const particles = new THREE.Points(particleGeo, particleMat);
  particles.renderOrder = 3;
  root.add(particles);

  // Soft elliptical studio contact shadow directly under the cup
  const shadowGeo = new THREE.PlaneGeometry(2.4, 0.85);
  const shadowTex = createContactShadowTexture();
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.renderOrder = 0;

  let activeTone: DrinkFlavorTone = initialTone;
  let mixProgress = 1;
  let elapsed = 0;
  let morphImpulse = 0;
  let smoothYaw = 0;
  let smoothPitch = 0;

  const setTargetFlavor = (
    colorHex: string,
    toneId?: string,
    triggerMorph = false,
  ) => {
    targetColor.set(colorHex);
    const nextTone = resolveTone(toneId);
    if (nextTone !== activeTone) {
      const prevTex = textures[activeTone] ?? startTex;
      const nextTex = textures[nextTone] ?? startTex;
      drinkUniforms.uTexA.value = prevTex;
      drinkUniforms.uTexB.value = nextTex;
      drinkUniforms.uMix.value = 0;
      activeTone = nextTone;
      mixProgress = 0;
      if (triggerMorph) morphImpulse = 1;
    } else if (triggerMorph) {
      morphImpulse = 0.65;
    }
  };

  const update = (dt: number, state: DrinkFrameState) => {
    elapsed += dt;
    const opacity = state.opacity ?? 1;

    // Cross-morph progress (~0.45s liquid ripple transition)
    if (mixProgress < 1) {
      mixProgress = Math.min(1, mixProgress + dt * 2.35);
      drinkUniforms.uMix.value = mixProgress;
    }

    // Subtle color blend for backlight aura & Fresnel rim
    currentColor.lerp(targetColor, Math.min(dt * 4.5, 1));
    drinkUniforms.uFlavorColor.value.copy(currentColor);
    auraUniforms.uColor.value.copy(currentColor);
    particleMat.color.lerpColors(
      new THREE.Color("#FFFDF6"),
      currentColor,
      0.22,
    );

    // Gentle hover/drag tilt capped safely so the curved cutout never shows its thin edge
    morphImpulse = THREE.MathUtils.lerp(morphImpulse, 0, Math.min(dt * 4.8, 1));
    const targetYaw = THREE.MathUtils.clamp(
      state.mouseX * 0.22 + state.dragYaw + Math.sin(elapsed * 0.7) * 0.04,
      -0.44,
      0.44,
    );
    const targetPitch = THREE.MathUtils.clamp(
      state.mouseY * 0.14 + state.dragPitch + Math.cos(elapsed * 0.9) * 0.025,
      -0.24,
      0.24,
    );

    smoothYaw = THREE.MathUtils.lerp(smoothYaw, targetYaw, Math.min(dt * 7, 1));
    smoothPitch = THREE.MathUtils.lerp(
      smoothPitch,
      targetPitch,
      Math.min(dt * 7, 1),
    );

    // Subtle vertical levitation + micro bounce on flavor morph
    const bobY = Math.sin(elapsed * 1.45) * 0.032 + morphImpulse * 0.06;
    drinkMesh.position.y = bobY;
    drinkMesh.rotation.y = smoothYaw;
    drinkMesh.rotation.x = smoothPitch;

    // Update shader uniforms
    drinkUniforms.uTilt.value.set(smoothYaw, smoothPitch);
    drinkUniforms.uTime.value = elapsed;
    drinkUniforms.uOpacity.value = opacity;

    auraMesh.position.y = bobY - 0.04;
    auraMesh.scale.setScalar(1 + state.explodeFactor * 0.12 + morphImpulse * 0.08);
    auraUniforms.uOpacity.value =
      (0.2 + state.explodeFactor * 0.08) * opacity;

    // Update orbiting 3D droplets/mist particles
    const posAttr = particleGeo.attributes.position as THREE.BufferAttribute;
    const spread = 1 + state.explodeFactor * 0.42;
    const velBoost = THREE.MathUtils.clamp(
      Math.abs(state.scrollVelocity) * 0.0005,
      0,
      0.6,
    );
    for (let i = 0; i < particleCount; i++) {
      const m = metas[i]!;
      const t = elapsed * m.speed + m.phase;
      const x = m.baseX * spread + Math.sin(t) * m.drift;
      const y =
        ((m.baseY + elapsed * (0.09 + velBoost * 0.3) + 1.25) % 2.5) - 1.25;
      const z = m.baseZ * (1 + state.explodeFactor * 0.25) + Math.cos(t * 0.8) * 0.06;
      posAttr.setXYZ(i, x, y + bobY * 0.4, z);
    }
    posAttr.needsUpdate = true;
    particleMat.opacity = (0.52 + state.explodeFactor * 0.18) * opacity;

    // Contact shadow responds cleanly to lift factor
    const shadowScale = 1 - state.liftFactor * 0.14;
    shadowMesh.scale.multiplyScalar(1); // managed externally by stage scale
    shadowMat.opacity = (0.78 - state.liftFactor * 0.24) * opacity * shadowScale;
  };

  const dispose = () => {
    drinkGeo.dispose();
    drinkMat.dispose();
    auraGeo.dispose();
    auraMat.dispose();
    particleGeo.dispose();
    particleMat.dispose();
    glowTex.dispose();
    shadowGeo.dispose();
    shadowMat.dispose();
    shadowTex.dispose();
    Object.values(textures).forEach((tex) => tex?.dispose());
  };

  return {
    root,
    shadowMesh,
    setTargetFlavor,
    update,
    dispose,
  };
}
