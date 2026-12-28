import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { buildPhotorealCup } from "./three/buildPhotorealCup";
import { createStudioSoftboxEnvironment } from "./three/studioEnvironment";

export interface ScrollFlight3DStageProps {
  flavorColor: string;
  flavorName: string;
  toneId?: string;
  flightEnabled?: boolean;
  onActiveChapterChange?: (chapter: number) => void;
}

const SLOT_NAMES = ["hero", "story", "shelves", "finale"] as const;
type SlotName = (typeof SLOT_NAMES)[number];

interface SlotSample {
  name: SlotName;
  cx: number;
  cy: number;
  h: number;
  w: number;
  distFromCenter: number;
  visible: boolean;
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
  const byHeight = (slotWorldH * 0.64) / 2.45;
  const byWidth = (slotWorldW * 0.56) / 2.2;
  return THREE.MathUtils.clamp(Math.min(byHeight, byWidth), 0.58, 1.32);
}

export function ScrollFlight3DStage({
  flavorColor,
  flavorName,
  toneId,
  flightEnabled = true,
  onActiveChapterChange,
}: ScrollFlight3DStageProps) {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const cupCtrlRef = useRef<ReturnType<typeof buildPhotorealCup> | null>(null);
  const prevFlavorRef = useRef({ color: flavorColor, tone: toneId });
  const chapterCbRef = useRef(onActiveChapterChange);
  const lastChapterRef = useRef(1);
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
    chapterCbRef.current = onActiveChapterChange;
  }, [onActiveChapterChange]);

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

    // Custom virtual commercial studio softboxes for crisp vertical glass reflections
    const studioEnv = createStudioSoftboxEnvironment(renderer);
    scene.environment = studioEnv.texture;

    // Directional key/rim accents complementing softbox IBL
    const ambient = new THREE.AmbientLight(0xfffcf4, 0.55);
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    keyLight.position.set(4.5, 6.0, 5.2);
    const rimLight = new THREE.DirectionalLight(0xfff0d4, 1.35);
    rimLight.position.set(-4.8, 2.6, -4.0);
    const fillLight = new THREE.DirectionalLight(0xffe7d0, 0.65);
    fillLight.position.set(0.5, -3.5, 4.0);
    scene.add(ambient, keyLight, rimLight, fillLight);

    const cup = buildPhotorealCup(flavorColor, toneId);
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

    const detectActiveChapter = (): number => {
      const chapters = document.querySelectorAll<HTMLElement>(
        "[data-story-chapter]",
      );
      let best = 1;
      let bestDist = Infinity;
      const center = vh * 0.48;
      chapters.forEach((el) => {
        const r = el.getBoundingClientRect();
        const mid = r.top + r.height / 2;
        const dist = Math.abs(mid - center);
        if (dist < bestDist) {
          bestDist = dist;
          best = Number(el.dataset.storyChapter ?? "1") || 1;
        }
      });
      return best;
    };

    const computeLiveSlotTarget = () => {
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
        };
      }

      const samples: SlotSample[] = [];
      const viewCenter = vh * 0.5;
      for (const name of SLOT_NAMES) {
        const el = document.querySelector<HTMLElement>(
          `[data-cup-slot="${name}"]`,
        );
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 10 || r.height < 10) continue;
        const cy = r.top + r.height / 2;
        const visible = r.bottom > 40 && r.top < vh - 40;
        samples.push({
          name,
          cx: r.left + r.width / 2,
          cy,
          w: r.width,
          h: r.height,
          distFromCenter: Math.abs(cy - viewCenter),
          visible,
        });
      }

      if (samples.length === 0) {
        return {
          x: 0,
          y: 0,
          scale: 0.9,
          tiltZ: 0,
          pitchX: 0.04,
          explode: 0.04,
          lift: 0,
          opacity: 0,
        };
      }

      // Pick the slot whose center is closest to the viewport center
      // (sticky pedestals stay cleanly near viewport center while active!)
      const active = samples.reduce((best, cur) =>
        cur.distFromCenter < best.distFromCenter ? cur : best,
      );

      // Compute exact world position & pixel-locked scale matching the pedestal box
      const worldCenter = screenToWorld(active.cx, active.cy, vw, vh, camera);
      const fitScale = computeFitScale(active.h, active.w, vh, camera);

      let tiltZ = -0.14;
      let pitchX = 0.04;
      let explode = 0.04;
      let lift = 0;
      let opacity = 1;

      if (active.name === "hero") {
        tiltZ = -0.14;
        pitchX = 0.04;
        explode = 0.04;
        lift = 0;
      } else if (active.name === "story") {
        const ch = detectActiveChapter();
        if (ch !== lastChapterRef.current) {
          lastChapterRef.current = ch;
          chapterCbRef.current?.(ch);
        }
        lift = 1;
        if (ch === 1) {
          tiltZ = 0.14;
          pitchX = 0.08;
          explode = 0.72;
        } else if (ch === 2) {
          tiltZ = -0.1;
          pitchX = 0.28;
          explode = 0.34;
        } else {
          tiltZ = 0.06;
          pitchX = 0.06;
          explode = 0.08;
        }
      } else if (active.name === "shelves") {
        tiltZ = -0.08;
        pitchX = 0.04;
        explode = 0.05;
        lift = 1;
      } else if (active.name === "finale") {
        tiltZ = 0.1;
        pitchX = 0.02;
        explode = 0.14;
        lift = 1;
        // Fade cleanly only if finale pedestal is scrolling out past top
        const outT = clamp01((active.cy + active.h * 0.4) / (vh * 0.55));
        opacity = smoothstep(outT);
      }

      if (!active.visible) {
        opacity = 0;
      }

      return {
        x: worldCenter.x,
        y: worldCenter.y,
        scale: fitScale,
        tiltZ,
        pitchX,
        explode,
        lift,
        opacity,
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
        dragRef.current.targetYaw = dx * 0.014;
        dragRef.current.targetPitch = THREE.MathUtils.clamp(
          dy * 0.006,
          -0.35,
          0.35,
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

      const wp = computeLiveSlotTarget();
      if (!initialized) {
        stagePos.set(wp.x, wp.y, 0);
        currentScale = wp.scale;
        currentTiltZ = wp.tiltZ;
        currentPitchX = wp.pitchX;
        currentExplode = wp.explode;
        currentLift = wp.lift;
        initialized = true;
      } else {
        const followRate = Math.min(dt * 8.5, 1);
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
      cup.root.rotation.z = currentTiltZ;
      cup.root.rotation.x = currentPitchX;

      cup.shadowMesh.position.set(
        stagePos.x,
        stagePos.y - 1.38 * currentScale,
        -0.4,
      );
      cup.shadowMesh.scale.setScalar(currentScale);

      cup.update(dt, {
        scrollVelocity,
        explodeFactor: currentExplode,
        liftFactor: currentLift,
        mouseX: smoothMouseX,
        mouseY: smoothMouseY,
        dragYaw: dragRef.current.yaw,
        dragPitch: dragRef.current.pitch,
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
      studioEnv.dispose();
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
          ? "pointer-events-none h-[340px] w-full lg:fixed lg:inset-0 lg:z-20 lg:h-screen lg:w-screen"
          : "pointer-events-none h-[340px] w-full"
      }
    />
  );
}
