import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { buildPhotoRealDrinkStage } from "./three/buildPhotoRealDrinkStage";

export interface ScrollFlight3DStageProps {
  flavorColor: string;
  flavorName: string;
  toneId?: string;
  targetImageKey?: string;
  flightEnabled?: boolean;
  onLandedChange?: (landed: boolean) => void;
}

function screenToWorld(
  clientX: number,
  clientY: number,
  vw: number,
  vh: number,
  camera: THREE.PerspectiveCamera,
): THREE.Vector3 {
  const ndc = new THREE.Vector3(
    (clientX / vw) * 2 - 1,
    -(clientY / vh) * 2 + 1,
    0.5,
  );
  ndc.unproject(camera);
  const dir = ndc.sub(camera.position).normalize();
  const dist = -camera.position.z / dir.z;
  return camera.position.clone().add(dir.multiplyScalar(dist));
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/**
 * Computes world-space scale so a ~2.4-unit tall 3D cup fits neatly inside
 * a DOM pedestal box of pixel height `rectHeight` without ever spilling over text.
 */
function computeFitScale(
  rectHeight: number,
  rectWidth: number,
  vh: number,
  camera: THREE.PerspectiveCamera,
): number {
  const fovRad = (camera.fov * Math.PI) / 180;
  const worldViewportH = 2 * Math.tan(fovRad / 2) * camera.position.z;
  const slotWorldH = (rectHeight / vh) * worldViewportH;
  const slotWorldW = (rectWidth / vh) * worldViewportH;
  const byHeight = (slotWorldH * 0.84) / 2.56;
  const byWidth = (slotWorldW * 0.78) / 1.92;
  return THREE.MathUtils.clamp(Math.min(byHeight, byWidth), 0.62, 1.48);
}

function computeThumbScale(
  rectHeight: number,
  rectWidth: number,
  vh: number,
  camera: THREE.PerspectiveCamera,
): number {
  const fovRad = (camera.fov * Math.PI) / 180;
  const worldViewportH = 2 * Math.tan(fovRad / 2) * camera.position.z;
  const targetWorldH = (rectHeight / vh) * worldViewportH;
  const targetWorldW = (rectWidth / vh) * worldViewportH;
  const byHeight = (targetWorldH * 0.96) / 2.56;
  const byWidth = (targetWorldW * 0.96) / 1.92;
  return THREE.MathUtils.clamp(Math.min(byHeight, byWidth), 0.2, 0.42);
}

export function ScrollFlight3DStage({
  flavorColor,
  flavorName,
  toneId,
  targetImageKey,
  flightEnabled = true,
  onLandedChange,
}: ScrollFlight3DStageProps) {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const cupCtrlRef = useRef<ReturnType<typeof buildPhotoRealDrinkStage> | null>(null);
  const prevFlavorRef = useRef({ color: flavorColor, tone: toneId });
  const targetKeyRef = useRef(targetImageKey);
  const landedCbRef = useRef(onLandedChange);
  const lastLandedRef = useRef(false);
  const dragRef = useRef({
    active: false,
    startX: 0,
    startY: 0,
    yaw: 0,
    pitch: 0,
    targetYaw: 0,
    targetPitch: 0,
  });
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    targetKeyRef.current = targetImageKey;
  }, [targetImageKey]);

  useEffect(() => {
    landedCbRef.current = onLandedChange;
  }, [onLandedChange]);

  // Trigger smooth whip-spin flavor morph when active flavor/hover changes
  useEffect(() => {
    const ctrl = cupCtrlRef.current;
    if (!ctrl) return;
    const changed =
      prevFlavorRef.current.color !== flavorColor ||
      prevFlavorRef.current.tone !== toneId;
    prevFlavorRef.current = { color: flavorColor, tone: toneId };
    ctrl.setTargetFlavor(flavorColor, toneId, changed);
  }, [flavorColor, toneId]);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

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

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
    camera.position.set(0, 0.15, 9.2);

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);

    const cup = buildPhotoRealDrinkStage(
      flavorColor,
      toneId,
      renderer.capabilities.getMaxAnisotropy(),
    );
    cupCtrlRef.current = cup;
    scene.add(cup.root);
    scene.add(cup.shadowMesh);

    const stagePos = new THREE.Vector3(0, 0, 0);
    const targetPos = new THREE.Vector3(0, 0, 0);
    let currentScale = 1.0;
    let currentTiltZ = -0.14;
    let currentPitchX = 0.04;
    let currentExplode = 0.04;
    let currentLift = 0;
    let initialized = false;

    let vw = window.innerWidth || 1280;
    let vh = window.innerHeight || 720;
    let isDesktopFlight = flightEnabled && vw >= 1024;

    const resize = () => {
      vw = window.innerWidth || 1280;
      vh = window.innerHeight || 720;
      isDesktopFlight = flightEnabled && vw >= 1024;
      const dpr = Math.min(window.devicePixelRatio || 1, vw < 1024 ? 1.5 : 2);
      renderer.setPixelRatio(dpr);

      if (isDesktopFlight) {
        renderer.setSize(vw, vh);
        camera.aspect = vw / vh;
        camera.position.set(0, 0.15, 9.2);
      } else {
        const w = host.clientWidth || Math.min(vw - 32, 360);
        const h = host.clientHeight || 340;
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.position.set(0, 0.2, 6.2);
      }
      camera.updateProjectionMatrix();
    };
    resize();

    const computeFlightToProductTarget = () => {
      if (!isDesktopFlight) {
        return {
          x: 0,
          y: 0.06,
          scale: 1.04,
          tiltZ: -0.09,
          pitchX: 0.05,
          explode: 0.05,
          lift: 0,
          opacity: 1,
          inputDamp: 1,
        };
      }

      const heroEl = document.querySelector<HTMLElement>(
        '[data-cup-slot="hero"]',
      );
      if (!heroEl) {
        return {
          x: 0,
          y: 0,
          scale: 0.9,
          tiltZ: 0,
          pitchX: 0.04,
          explode: 0.04,
          lift: 0,
          opacity: 0,
          inputDamp: 0,
        };
      }

      const heroRect = heroEl.getBoundingClientRect();
      const p0x = heroRect.left + heroRect.width / 2;
      const p0y = heroRect.top + heroRect.height / 2;
      const heroScale = computeFitScale(heroRect.height, heroRect.width, vh, camera);

      const key = targetKeyRef.current;
      const destEl = key
        ? document.querySelector<HTMLElement>(
            `[data-drink-target="${key.replace(/"/g, '\\"')}"]`,
          )
        : null;

      if (!destEl) {
        if (lastLandedRef.current) {
          lastLandedRef.current = false;
          landedCbRef.current?.(false);
        }
        const worldHero = screenToWorld(p0x, p0y, vw, vh, camera);
        return {
          x: worldHero.x,
          y: worldHero.y,
          scale: heroScale,
          tiltZ: -0.1,
          pitchX: 0.04,
          explode: 0.04,
          lift: 0,
          opacity: heroRect.bottom > 0 ? 1 : 0,
          inputDamp: 1,
        };
      }

      const destRect = destEl.getBoundingClientRect();
      const p2x = destRect.left + destRect.width / 2;
      const p2y = destRect.top + destRect.height / 2;
      const destDocCenterY = destRect.top + window.scrollY + destRect.height / 2;
      const endScroll = Math.max(160, destDocCenterY - vh * 0.52);

      const rawT = clamp01(window.scrollY / endScroll);
      const t = smoothstep(rawT);

      // Arc gently toward the right edge mid-flight so the cup avoids covering center copy
      const p1x = Math.min(vw - 110, Math.max(p0x, p2x) + 120);
      const p1y = vh * 0.46;

      const inv = 1 - t;
      const cx = inv * inv * p0x + 2 * inv * t * p1x + t * t * p2x;
      const cy = inv * inv * p0y + 2 * inv * t * p1y + t * t * p2y;

      const worldCenter = screenToWorld(cx, cy, vw, vh, camera);
      const destScale = computeThumbScale(
        destRect.height,
        destRect.width,
        vh,
        camera,
      );
      const scale = THREE.MathUtils.lerp(heroScale, destScale, t);

      const midArc = Math.sin(t * Math.PI);
      const tiltZ = -0.1 * (1 - t) + midArc * 0.16;
      const pitchX = 0.04 * (1 - t) + midArc * 0.06;
      const explode = 0.04 + midArc * 0.45;
      const lift = midArc;

      // Cross-fade into the real product card photo right as it lands
      const fadeT = clamp01((rawT - 0.88) / 0.12);
      const opacity = 1 - smoothstep(fadeT);

      const landed = rawT >= 0.9;
      if (landed !== lastLandedRef.current) {
        lastLandedRef.current = landed;
        landedCbRef.current?.(landed);
      }

      const inputDamp = rawT <= 0.08 ? 1 : Math.max(0, 1 - t * 1.15);

      return {
        x: worldCenter.x,
        y: worldCenter.y,
        scale,
        tiltZ,
        pitchX,
        explode,
        lift,
        opacity,
        inputDamp,
      };
    };

    let mouseX = 0;
    let mouseY = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;
    let lastScrollY = window.scrollY;
    let scrollVelocity = 0;

    const onPointerMove = (e: PointerEvent) => {
      mouseX = (e.clientX / vw - 0.5) * 2;
      mouseY = (e.clientY / vh - 0.5) * 2;
      if (dragRef.current.active) {
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        dragRef.current.targetYaw = THREE.MathUtils.clamp(
          dx * 0.004,
          -0.42,
          0.42,
        );
        dragRef.current.targetPitch = THREE.MathUtils.clamp(
          dy * 0.003,
          -0.22,
          0.22,
        );
      }
    };

    const onPointerUp = () => {
      if (dragRef.current.active) {
        dragRef.current.active = false;
        dragRef.current.targetYaw = 0;
        dragRef.current.targetPitch = 0;
      }
    };

    const heroSlot = document.querySelector<HTMLElement>(
      '[data-cup-slot="hero"]',
    );
    const onHeroDown = (e: PointerEvent) => {
      dragRef.current.active = true;
      dragRef.current.startX = e.clientX;
      dragRef.current.startY = e.clientY;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("resize", resize);
    heroSlot?.addEventListener("pointerdown", onHeroDown);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      running = false;
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);

    let lastTime = performance.now();
    const renderFrame = (now: number) => {
      if (!running || disposed) return;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const curScrollY = window.scrollY;
      scrollVelocity = THREE.MathUtils.lerp(
        scrollVelocity,
        (curScrollY - lastScrollY) / Math.max(dt, 0.008),
        0.22,
      );
      lastScrollY = curScrollY;

      smoothMouseX = THREE.MathUtils.lerp(
        smoothMouseX,
        mouseX,
        Math.min(dt * 4, 1),
      );
      smoothMouseY = THREE.MathUtils.lerp(
        smoothMouseY,
        mouseY,
        Math.min(dt * 4, 1),
      );
      dragRef.current.yaw = THREE.MathUtils.lerp(
        dragRef.current.yaw,
        dragRef.current.targetYaw,
        Math.min(dt * (dragRef.current.active ? 12 : 4.2), 1),
      );
      dragRef.current.pitch = THREE.MathUtils.lerp(
        dragRef.current.pitch,
        dragRef.current.targetPitch,
        Math.min(dt * (dragRef.current.active ? 12 : 4.2), 1),
      );

      const wp = computeFlightToProductTarget();
      if (!initialized) {
        stagePos.set(wp.x, wp.y, 0);
        currentScale = wp.scale;
        currentTiltZ = wp.tiltZ;
        currentPitchX = wp.pitchX;
        currentExplode = wp.explode;
        currentLift = wp.lift;
        initialized = true;
      } else {
        const followRate = Math.min(dt * 12, 1);
        targetPos.set(wp.x, wp.y, 0);
        stagePos.lerp(targetPos, followRate);
        currentScale = THREE.MathUtils.lerp(currentScale, wp.scale, followRate);
        currentTiltZ = THREE.MathUtils.lerp(currentTiltZ, wp.tiltZ, followRate);
        currentPitchX = THREE.MathUtils.lerp(
          currentPitchX,
          wp.pitchX,
          followRate,
        );
        currentExplode = THREE.MathUtils.lerp(
          currentExplode,
          wp.explode,
          followRate,
        );
        currentLift = THREE.MathUtils.lerp(currentLift, wp.lift, followRate);
      }

      cup.root.position.copy(stagePos);
      cup.root.scale.setScalar(currentScale);
      cup.root.rotation.z = currentTiltZ * 0.55;
      cup.root.rotation.x = currentPitchX * 0.35;

      cup.shadowMesh.position.set(
        stagePos.x,
        stagePos.y - 1.24 * currentScale,
        -0.4,
      );
      cup.shadowMesh.scale.setScalar(currentScale);

      cup.update(dt, {
        scrollVelocity,
        explodeFactor: currentExplode,
        liftFactor: currentLift,
        mouseX: smoothMouseX * wp.inputDamp,
        mouseY: smoothMouseY * wp.inputDamp,
        dragYaw: dragRef.current.yaw * wp.inputDamp,
        dragPitch: dragRef.current.pitch * wp.inputDamp,
        opacity: wp.opacity,
      });

      renderer.domElement.style.opacity = String(wp.opacity);
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(renderFrame);
    };

    const startLoop = () => {
      if (running || disposed || document.hidden) return;
      running = true;
      lastTime = performance.now();
      rafId = requestAnimationFrame(renderFrame);
    };

    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(rafId);
      } else {
        startLoop();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    startLoop();

    return () => {
      disposed = true;
      running = false;
      cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("resize", resize);
      heroSlot?.removeEventListener("pointerdown", onHeroDown);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      cup.dispose();
      cupCtrlRef.current = null;
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [flightEnabled]);

  if (webglFailed) {
    return (
      <div
        data-testid="hero-3d-canvas"
        aria-label={`Minh họa ${flavorName}`}
        className="flex h-64 w-64 items-center justify-center rounded-full border border-[var(--ink)]/20"
        style={{
          background: `radial-gradient(circle at 32% 28%, #FFFDF8 0%, ${flavorColor} 58%, #232720 140%)`,
        }}
      >
        <span className="bg-[var(--ink)]/85 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--cream)]">
          {flavorName}
        </span>
      </div>
    );
  }

  return (
    <div
      ref={canvasHostRef}
      data-testid="hero-3d-canvas"
      aria-label={`Mô hình 3D ly ${flavorName}`}
      className={
        flightEnabled
          ? "pointer-events-none hidden lg:fixed lg:inset-0 lg:z-20 lg:block lg:h-screen lg:w-screen"
          : "pointer-events-none h-[340px] w-full"
      }
    />
  );
}
