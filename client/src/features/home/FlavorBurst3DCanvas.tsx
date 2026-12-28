import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface FlavorBurst3DCanvasProps {
  flavorColor: string;
  flavorName: string;
  slideId?: string;
  scrollProgress?: number;
}

type AccentStyle = "mango" | "espresso" | "avocado" | "default";

function resolveAccentStyle(slideId?: string): AccentStyle {
  if (slideId === "mango" || slideId === "espresso" || slideId === "avocado") {
    return slideId;
  }
  return "default";
}

function createAccentGeometry(style: AccentStyle): THREE.BufferGeometry {
  if (style === "mango") {
    // Amber wedges / octahedrons
    const geo = new THREE.OctahedronGeometry(0.17, 0);
    geo.scale(0.82, 1.38, 0.72);
    return geo;
  }
  if (style === "espresso") {
    // Dark oval coffee beans
    const geo = new THREE.SphereGeometry(0.16, 18, 14);
    geo.scale(1, 1.36, 0.72);
    return geo;
  }
  if (style === "avocado") {
    // Soft green botanical slices
    const geo = new THREE.SphereGeometry(0.17, 20, 14);
    geo.scale(1.35, 0.9, 0.24);
    return geo;
  }
  const geo = new THREE.OctahedronGeometry(0.15, 0);
  geo.scale(1, 1.15, 0.85);
  return geo;
}

export function FlavorBurst3DCanvas({
  flavorColor,
  flavorName,
  slideId,
  scrollProgress = 0,
}: FlavorBurst3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const colorRef = useRef(flavorColor);
  const slideIdRef = useRef(slideId);
  const scrollProgressRef = useRef(scrollProgress);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    colorRef.current = flavorColor;
    scrollProgressRef.current = scrollProgress;
    slideIdRef.current = slideId;
  }, [flavorColor, scrollProgress, slideId]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    let disposed = false;
    let running = false;
    let rafId = 0;
    let elapsed = 0;
    let scrollSmooth = THREE.MathUtils.clamp(scrollProgressRef.current, 0, 1);
    let tiltX = 0;
    let tiltZ = 0;

    const width = container.clientWidth || 320;
    const height = container.clientHeight || 280;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 50);
    camera.position.set(0, 0.45, 5.6);
    camera.lookAt(0, 0.02, 0);

    // Lighting: warm studio key + soft rim
    const ambient = new THREE.AmbientLight(0xfffdf8, 1.35);
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
    keyLight.position.set(3, 5, 4);
    const rimLight = new THREE.DirectionalLight(0xd8e84f, 0.85);
    rimLight.position.set(-3.2, 2.2, -2.4);
    const fillLight = new THREE.DirectionalLight(0xffe7d2, 0.55);
    fillLight.position.set(0.5, -2.5, 3.5);
    scene.add(ambient, keyLight, rimLight, fillLight);

    const root = new THREE.Group();
    scene.add(root);

    const cupGroup = new THREE.Group();
    const iceGroup = new THREE.Group();
    const accentPivot = new THREE.Group();
    accentPivot.position.y = 0.15;
    root.add(cupGroup, iceGroup, accentPivot);

    // ---- Sculpted iced beverage cup ----
    // Outer translucent glass cylinder (tapered)
    const glassGeo = new THREE.CylinderGeometry(0.98, 0.7, 2.15, 44, 1, true);
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.28,
      roughness: 0.08,
      metalness: 0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const glass = new THREE.Mesh(glassGeo, glassMat);
    cupGroup.add(glass);

    // Subtle glass base cap for volume
    const baseGeo = new THREE.CylinderGeometry(0.7, 0.68, 0.06, 40);
    const baseMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.32,
      roughness: 0.12,
      clearcoat: 1.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = -1.105;
    cupGroup.add(base);

    // Subtle rim torus + dark lid/cap ring
    const rimGeo = new THREE.TorusGeometry(0.98, 0.026, 14, 48);
    const rimMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
      roughness: 0.1,
      clearcoat: 1.0,
    });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.075;
    cupGroup.add(rim);

    const capRingGeo = new THREE.TorusGeometry(0.985, 0.036, 14, 48);
    const capRingMat = new THREE.MeshStandardMaterial({
      color: 0x232720,
      roughness: 0.42,
      metalness: 0.18,
    });
    const capRing = new THREE.Mesh(capRingGeo, capRingMat);
    capRing.rotation.x = Math.PI / 2;
    capRing.position.y = 1.035;
    cupGroup.add(capRing);

    // Layered flavored liquid: lower dense layer + upper bright translucent layer
    const lowerTarget = new THREE.Color(colorRef.current).multiplyScalar(0.8);
    const liquidLowerGeo = new THREE.CylinderGeometry(0.87, 0.63, 1.18, 40);
    const liquidLowerMat = new THREE.MeshPhysicalMaterial({
      color: lowerTarget.clone(),
      transparent: true,
      opacity: 0.94,
      roughness: 0.3,
      metalness: 0.02,
      clearcoat: 0.35,
    });
    const liquidLower = new THREE.Mesh(liquidLowerGeo, liquidLowerMat);
    liquidLower.position.y = -0.41;
    cupGroup.add(liquidLower);

    const upperTarget = new THREE.Color(colorRef.current).lerp(
      new THREE.Color(0xffffff),
      0.16,
    );
    const liquidUpperGeo = new THREE.CylinderGeometry(0.905, 0.865, 0.56, 40);
    const liquidUpperMat = new THREE.MeshPhysicalMaterial({
      color: upperTarget.clone(),
      transparent: true,
      opacity: 0.72,
      roughness: 0.1,
      metalness: 0,
      clearcoat: 0.8,
      clearcoatRoughness: 0.1,
    });
    const liquidUpper = new THREE.Mesh(liquidUpperGeo, liquidUpperMat);
    liquidUpper.position.y = 0.44;
    cupGroup.add(liquidUpper);

    // Angled minimalist straw
    const strawGeo = new THREE.CylinderGeometry(0.055, 0.055, 2.72, 20);
    const strawMat = new THREE.MeshStandardMaterial({
      color: 0xd8e84f,
      roughness: 0.35,
      metalness: 0.06,
    });
    const straw = new THREE.Mesh(strawGeo, strawMat);
    straw.position.set(0.3, 0.58, 0.02);
    straw.rotation.z = -0.2;
    straw.rotation.x = 0.06;
    cupGroup.add(straw);

    // ---- 6 floating translucent ice cubes ----
    const iceGeo = new THREE.BoxGeometry(0.27, 0.27, 0.27);
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: 0xf6fbff,
      transparent: true,
      opacity: 0.58,
      roughness: 0.08,
      metalness: 0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      depthWrite: false,
    });
    const iceConfigs = [
      { base: [-0.42, 0.48, 0.34], rot: [0.45, 0.7, 0.2] },
      { base: [0.38, 0.56, 0.28], rot: [0.9, 0.2, 0.55] },
      { base: [-0.08, 0.7, -0.26], rot: [0.25, 1.1, 0.35] },
      { base: [0.5, 0.26, -0.32], rot: [0.7, 0.45, 0.95] },
      { base: [-0.52, 0.24, -0.22], rot: [0.15, 0.85, 0.6] },
      { base: [0.04, 0.84, 0.14], rot: [1.1, 0.55, 0.25] },
    ] as const;
    const iceCubes: Array<{
      mesh: THREE.Mesh;
      base: THREE.Vector3;
      baseRot: THREE.Euler;
      dirX: number;
      dirZ: number;
      phase: number;
    }> = [];
    iceConfigs.forEach((cfg, index) => {
      const mesh = new THREE.Mesh(iceGeo, iceMat);
      const base = new THREE.Vector3(cfg.base[0], cfg.base[1], cfg.base[2]);
      const baseRot = new THREE.Euler(cfg.rot[0], cfg.rot[1], cfg.rot[2]);
      mesh.position.copy(base);
      mesh.rotation.copy(baseRot);
      iceGroup.add(mesh);
      const radial = new THREE.Vector2(base.x, base.z);
      if (radial.lengthSq() < 0.0001) radial.set(0.2, 0.6);
      radial.normalize();
      iceCubes.push({
        mesh,
        base,
        baseRot,
        dirX: radial.x,
        dirZ: radial.y,
        phase: index * 1.15,
      });
    });

    // ---- Orbiting ring of 6 flavor accent pieces ----
    const accentStyle = resolveAccentStyle(slideIdRef.current ?? slideId);
    const accentGeo = createAccentGeometry(accentStyle);
    const baseAccentColor = new THREE.Color(colorRef.current);
    const accentShades =
      accentStyle === "espresso"
        ? [0.72, 0.86, 0.78, 0.92, 0.68, 0.82]
        : accentStyle === "avocado"
          ? [0.92, 1.12, 1.02, 0.88, 1.16, 0.98]
          : [1, 1.12, 0.94, 1.08, 0.98, 1.15];
    const accentMeshes: Array<{
      mesh: THREE.Mesh;
      mat: THREE.MeshStandardMaterial;
      shade: number;
      angle: number;
      y: number;
      phase: number;
      lift: number;
    }> = [];
    const accentY = [0.28, -0.2, 0.62, -0.48, 0.1, -0.72];
    const accentLift = [0.34, -0.22, 0.5, -0.36, 0.18, -0.5];
    for (let i = 0; i < 6; i += 1) {
      const shade = accentShades[i] ?? 1;
      const mat = new THREE.MeshStandardMaterial({
        color: baseAccentColor.clone().multiplyScalar(shade),
        roughness: accentStyle === "espresso" ? 0.42 : 0.28,
        metalness: accentStyle === "espresso" ? 0.12 : 0.04,
      });
      const mesh = new THREE.Mesh(accentGeo, mat);
      const angle = (i / 6) * Math.PI * 2;
      const y = accentY[i] ?? 0;
      mesh.position.set(Math.cos(angle) * 1.56, y, Math.sin(angle) * 1.56);
      mesh.rotation.set(i * 0.7, i * 0.5, i * 0.35);
      mesh.scale.setScalar(1);
      accentPivot.add(mesh);
      accentMeshes.push({
        mesh,
        mat,
        shade,
        angle,
        y,
        phase: i * 1.05,
        lift: accentLift[i] ?? 0.2,
      });
    }

    // ---- Interaction: pointer parallax ----
    const pointer = { x: 0, y: 0 };
    const onPointerMove = (event: PointerEvent) => {
      if (!container.isConnected) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      pointer.x = THREE.MathUtils.clamp(
        (event.clientX - cx) / Math.max(rect.width, 260),
        -1,
        1,
      );
      pointer.y = THREE.MathUtils.clamp(
        (event.clientY - cy) / Math.max(rect.height, 220),
        -1,
        1,
      );
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const targetColor = new THREE.Color(colorRef.current);
    const tmpTarget = new THREE.Color();
    const white = new THREE.Color(0xffffff);
    const clock = new THREE.Clock();

    const renderFrame = () => {
      if (!running || disposed) return;
      rafId = window.requestAnimationFrame(renderFrame);
      const dt = Math.min(clock.getDelta(), 0.05);
      elapsed += dt;

      const t = elapsed;
      const targetScroll = THREE.MathUtils.clamp(scrollProgressRef.current, 0, 1);
      scrollSmooth += (targetScroll - scrollSmooth) * Math.min(1, dt * 6);

      // Damped parallax tilt
      const targetTiltX = pointer.y * 0.16;
      const targetTiltZ = -pointer.x * 0.14;
      const damp = Math.min(1, dt * 4.5);
      tiltX += (targetTiltX - tiltX) * damp;
      tiltZ += (targetTiltZ - tiltZ) * damp;

      // Live flavor tint
      try {
        targetColor.set(colorRef.current);
      } catch {
        // ignore malformed color
      }
      tmpTarget.copy(targetColor).multiplyScalar(0.8);
      liquidLowerMat.color.lerp(tmpTarget, Math.min(1, dt * 5));
      tmpTarget.copy(targetColor).lerp(white, 0.16);
      liquidUpperMat.color.lerp(tmpTarget, Math.min(1, dt * 5));

      // Gentle cup motion + scroll-driven rotation
      cupGroup.rotation.y = t * 0.24 + scrollSmooth * 0.55;
      cupGroup.position.y = Math.sin(t * 0.85) * 0.035;
      root.rotation.x = 0.04 + tiltX + Math.sin(t * 0.5) * 0.02;
      root.rotation.z = tiltZ + Math.sin(t * 0.65) * 0.025;
      root.rotation.y = Math.sin(t * 0.32) * 0.16 + scrollSmooth * 0.3;

      // Ice bobbing + vertical/radial explode with scroll
      for (const ice of iceCubes) {
        const bob = Math.sin(t * 1.5 + ice.phase) * 0.035;
        const spread = scrollSmooth * (0.42 + (ice.phase % 1) * 0.12);
        ice.mesh.position.x = ice.base.x + ice.dirX * spread;
        ice.mesh.position.z = ice.base.z + ice.dirZ * spread;
        ice.mesh.position.y =
          ice.base.y + bob + scrollSmooth * (0.24 + (ice.phase % 0.8) * 0.28);
        ice.mesh.rotation.x = ice.baseRot.x + t * 0.16 + ice.phase;
        ice.mesh.rotation.y = ice.baseRot.y + t * 0.22;
        ice.mesh.rotation.z = ice.baseRot.z + Math.sin(t * 0.9 + ice.phase) * 0.12;
      }

      // Orbiting flavor accents with scroll-driven rotation + vertical separation
      accentPivot.rotation.y = t * 0.48 + scrollSmooth * Math.PI * 0.85;
      accentPivot.rotation.x = Math.sin(t * 0.4) * 0.08;
      for (const accent of accentMeshes) {
        const radius = 1.56 + scrollSmooth * 0.34;
        accent.mesh.position.x = Math.cos(accent.angle) * radius;
        accent.mesh.position.z = Math.sin(accent.angle) * radius;
        accent.mesh.position.y =
          accent.y +
          Math.sin(t * 1.15 + accent.phase) * 0.07 +
          scrollSmooth * accent.lift;
        accent.mesh.rotation.y += dt * 0.6;
        accent.mesh.rotation.x += dt * 0.22;
        tmpTarget.copy(targetColor).multiplyScalar(accent.shade);
        tmpTarget.r = Math.min(1, tmpTarget.r);
        tmpTarget.g = Math.min(1, tmpTarget.g);
        tmpTarget.b = Math.min(1, tmpTarget.b);
        accent.mat.color.lerp(tmpTarget, Math.min(1, dt * 5));
      }

      renderer.render(scene, camera);
    };

    const start = () => {
      if (running || disposed || webglFailed) return;
      running = true;
      clock.getDelta();
      rafId = window.requestAnimationFrame(renderFrame);
    };
    const stop = () => {
      running = false;
      window.cancelAnimationFrame(rafId);
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    if (!document.hidden) start();

    const onResize = () => {
      if (disposed) return;
      const w = container.clientWidth || 320;
      const h = container.clientHeight || 280;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    const onContextLost = (event: Event) => {
      event.preventDefault();
      disposeAll();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);

    function disposeAll() {
      if (disposed) return;
      disposed = true;
      stop();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);

      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(material)) {
          material.forEach((m) => m.dispose());
        } else if (material) {
          material.dispose();
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    }

    return disposeAll;
  }, []);

  if (webglFailed) {
    return (
      <div
        data-testid="hero-3d-canvas"
        role="img"
        aria-label={`Minh họa ${flavorName}`}
        className="relative flex h-56 w-full max-w-[340px] items-center justify-center sm:h-64"
      >
        <div
          className="relative flex h-44 w-44 items-center justify-center rounded-full border border-[var(--ink)]/20 sm:h-52 sm:w-52"
          style={{
            background: `radial-gradient(circle at 34% 26%, #FFFDF8 0%, ${flavorColor} 56%, #232720 138%)`,
          }}
        >
          <div
            className="absolute inset-3 rounded-full border border-white/30"
            aria-hidden="true"
          />
          <span className="relative max-w-[74%] border border-[var(--cream)]/60 bg-[var(--ink)]/85 px-2.5 py-1 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--cream)]">
            {flavorName}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-testid="hero-3d-canvas"
      className="h-56 w-full max-w-[340px] touch-pan-y sm:h-64"
      aria-label={`Mô hình 3D ${flavorName}`}
    />
  );
}
