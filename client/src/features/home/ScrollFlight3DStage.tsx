import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildPhotorealCup } from "./three/buildPhotorealCup";

export interface ScrollFlight3DStageProps {
  flavorColor: string;
  flavorName: string;
  toneId?: string;
  flightEnabled?: boolean;
}

const ANCHOR_NAMES = [
  "hero",
  "chapter-1",
  "chapter-2",
  "chapter-3",
  "shelves",
  "finale",
] as const;

interface Waypoint {
  scrollY: number;
  x: number;
  y: number;
  scale: number;
  tiltZ: number;
  pitchX: number;
  explode: number;
  lift: number;
  opacity: number;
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

export function ScrollFlight3DStage({
  flavorColor,
  flavorName,
  toneId,
  flightEnabled = true,
}: ScrollFlight3DStageProps) {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const cupCtrlRef = useRef<ReturnType<typeof buildPhotorealCup> | null>(null);
  const prevFlavorRef = useRef({ color: flavorColor, tone: toneId });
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
    camera.position.set(0, 0.18, 9.2);

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);

    // Studio IBL reflections without external HDR files
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    // Warm editorial studio lighting
    const ambient = new THREE.AmbientLight(0xfffcf4, 0.9);
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(4.5, 6.5, 5.5);
    const rimLight = new THREE.DirectionalLight(0xd8e84f, 0.9);
    rimLight.position.set(-4.5, 2.5, -3.5);
    const fillLight = new THREE.DirectionalLight(0xffe7d0, 0.75);
    fillLight.position.set(0.5, -3.5, 4.0);
    scene.add(ambient, keyLight, rimLight, fillLight);

    const cup = buildPhotorealCup(flavorColor, toneId);
    cupCtrlRef.current = cup;
    scene.add(cup.root);
    scene.add(cup.shadowMesh);

    const stagePos = new THREE.Vector3(0, 0, 0);
    const targetPos = new THREE.Vector3(0, 0, 0);
    let currentScale = 1.0;
    let currentTiltZ = -0.15;
    let currentPitchX = 0.04;
    let currentExplode = 0.05;
    let currentLift = 0;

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
        camera.position.set(0, 0.18, 9.2);
      } else {
        const w = host.clientWidth || Math.min(vw - 32, 360);
        const h = host.clientHeight || 340;
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.position.set(0, 0.25, 6.2);
      }
      camera.updateProjectionMatrix();
    };
    resize();

    const readAnchorCenters = () => {
      const result: Record<string, { x: number; y: number; found: boolean }> = {};
      for (const name of ANCHOR_NAMES) {
        const el = document.querySelector<HTMLElement>(
          `[data-cup-anchor="${name}"]`,
        );
        if (el) {
          const r = el.getBoundingClientRect();
          result[name] = {
            x: r.left + r.width / 2,
            y: r.top + r.height / 2,
            found: true,
          };
        } else {
          result[name] = { x: vw * 0.72, y: vh * 0.5, found: false };
        }
      }
      return result;
    };

    const computeScrollTarget = (): Waypoint => {
      if (!isDesktopFlight) {
        return {
          scrollY: 0,
          x: 0,
          y: 0.08,
          scale: 1.08,
          tiltZ: -0.1,
          pitchX: 0.05,
          explode: 0.06,
          lift: 0,
          opacity: 1,
        };
      }

      const anchors = readAnchorCenters();
      const sy = window.scrollY;

      const world = (name: string) =>
        screenToWorld(anchors[name]!.x, anchors[name]!.y, vw, vh, camera);

      const heroEl = document.querySelector<HTMLElement>('[data-cup-anchor="hero"]');
      const ch1El = document.querySelector<HTMLElement>('[data-cup-anchor="chapter-1"]');
      const ch2El = document.querySelector<HTMLElement>('[data-cup-anchor="chapter-2"]');
      const ch3El = document.querySelector<HTMLElement>('[data-cup-anchor="chapter-3"]');
      const shEl = document.querySelector<HTMLElement>('[data-cup-anchor="shelves"]');
      const fnEl = document.querySelector<HTMLElement>('[data-cup-anchor="finale"]');

      const centerAt = (el: HTMLElement | null, fallbackDocY: number) => {
        if (!el) return fallbackDocY;
        const r = el.getBoundingClientRect();
        return r.top + sy + r.height / 2;
      };

      const yHero = centerAt(heroEl, vh * 0.42) - vh * 0.45;
      const yCh1 = centerAt(ch1El, vh * 1.1) - vh * 0.5;
      const yCh2 = centerAt(ch2El, vh * 1.7) - vh * 0.5;
      const yCh3 = centerAt(ch3El, vh * 2.3) - vh * 0.5;
      const ySh = centerAt(shEl, vh * 3.0) - vh * 0.45;
      const yFn = centerAt(fnEl, vh * 3.7) - vh * 0.55;

      const wHero = world("hero");
      const wCh1 = world("chapter-1");
      const wCh2 = world("chapter-2");
      const wCh3 = world("chapter-3");
      const wSh = world("shelves");
      const wFn = world("finale");

      // Keep waypoints sorted monotonically by scroll position
      const keys: Waypoint[] = [
        {
          scrollY: Math.max(0, yHero),
          x: wHero.x,
          y: wHero.y,
          scale: 1.24,
          tiltZ: -0.17,
          pitchX: 0.04,
          explode: 0.04,
          lift: 0,
          opacity: 1,
        },
        {
          scrollY: Math.max(100, yCh1),
          x: wCh1.x,
          y: wCh1.y,
          scale: 1.05,
          tiltZ: 0.22,
          pitchX: 0.1,
          explode: 0.95,
          lift: 1,
          opacity: 1,
        },
        {
          scrollY: Math.max(200, yCh2),
          x: wCh2.x,
          y: wCh2.y,
          scale: 1.08,
          tiltZ: -0.16,
          pitchX: 0.34,
          explode: 0.52,
          lift: 1,
          opacity: 1,
        },
        {
          scrollY: Math.max(300, yCh3),
          x: wCh3.x,
          y: wCh3.y,
          scale: 1.02,
          tiltZ: 0.08,
          pitchX: 0.08,
          explode: 0.14,
          lift: 1,
          opacity: 1,
        },
        {
          scrollY: Math.max(400, ySh),
          x: wSh.x,
          y: wSh.y,
          scale: 0.78,
          tiltZ: -0.09,
          pitchX: 0.04,
          explode: 0.06,
          lift: 1,
          opacity: 0.98,
        },
        {
          scrollY: Math.max(500, yFn),
          x: wFn.x,
          y: wFn.y,
          scale: 0.92,
          tiltZ: 0.14,
          pitchX: 0.02,
          explode: 0.18,
          lift: 1,
          opacity: 0.92,
        },
        {
          scrollY: Math.max(600, yFn + vh * 0.55),
          x: wFn.x,
          y: wFn.y + 0.6,
          scale: 0.76,
          tiltZ: 0.18,
          pitchX: 0.0,
          explode: 0.3,
          lift: 1,
          opacity: 0,
        },
      ];

      if (sy <= keys[0]!.scrollY) return keys[0]!;
      const last = keys[keys.length - 1]!;
      if (sy >= last.scrollY) return last;

      for (let i = 0; i < keys.length - 1; i++) {
        const a = keys[i]!;
        const b = keys[i + 1]!;
        if (sy >= a.scrollY && sy <= b.scrollY) {
          const span = Math.max(1, b.scrollY - a.scrollY);
          const t = smoothstep((sy - a.scrollY) / span);
          // Graceful S-curve lateral arc between anchors
          const arcX = Math.sin(t * Math.PI) * (i % 2 === 0 ? 0.35 : -0.35);
          return {
            scrollY: sy,
            x: THREE.MathUtils.lerp(a.x, b.x, t) + arcX,
            y: THREE.MathUtils.lerp(a.y, b.y, t),
            scale: THREE.MathUtils.lerp(a.scale, b.scale, t),
            tiltZ: THREE.MathUtils.lerp(a.tiltZ, b.tiltZ, t),
            pitchX: THREE.MathUtils.lerp(a.pitchX, b.pitchX, t),
            explode: THREE.MathUtils.lerp(a.explode, b.explode, t),
            lift: THREE.MathUtils.lerp(a.lift, b.lift, t),
            opacity: THREE.MathUtils.lerp(a.opacity, b.opacity, t),
          };
        }
      }
      return keys[0]!;
    };

    // Pointer parallax & drag-to-spin on hero anchor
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
        dragRef.current.targetPitch = THREE.MathUtils.clamp(dy * 0.006, -0.35, 0.35);
      }
    };

    const onPointerUp = () => {
      if (dragRef.current.active) {
        dragRef.current.active = false;
        dragRef.current.targetYaw = 0;
        dragRef.current.targetPitch = 0;
      }
    };

    const heroAnchor = document.querySelector<HTMLElement>('[data-cup-anchor="hero"]');
    const onHeroDown = (e: PointerEvent) => {
      dragRef.current.active = true;
      dragRef.current.startX = e.clientX;
      dragRef.current.startY = e.clientY;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("resize", resize);
    heroAnchor?.addEventListener("pointerdown", onHeroDown);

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

      smoothMouseX = THREE.MathUtils.lerp(smoothMouseX, mouseX, Math.min(dt * 4, 1));
      smoothMouseY = THREE.MathUtils.lerp(smoothMouseY, mouseY, Math.min(dt * 4, 1));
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

      const wp = computeScrollTarget();
      const followRate = Math.min(dt * 7.5, 1);
      targetPos.set(wp.x, wp.y, 0);
      stagePos.lerp(targetPos, followRate);
      currentScale = THREE.MathUtils.lerp(currentScale, wp.scale, followRate);
      currentTiltZ = THREE.MathUtils.lerp(currentTiltZ, wp.tiltZ, followRate);
      currentPitchX = THREE.MathUtils.lerp(currentPitchX, wp.pitchX, followRate);
      currentExplode = THREE.MathUtils.lerp(currentExplode, wp.explode, followRate);
      currentLift = THREE.MathUtils.lerp(currentLift, wp.lift, followRate);

      cup.root.position.copy(stagePos);
      cup.root.scale.setScalar(currentScale);
      cup.root.rotation.z = currentTiltZ;
      cup.root.rotation.x = currentPitchX;

      cup.shadowMesh.position.set(stagePos.x, stagePos.y - 1.38 * currentScale, -0.4);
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
      heroAnchor?.removeEventListener("pointerdown", onHeroDown);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      cup.dispose();
      cupCtrlRef.current = null;
      envTarget.dispose();
      pmrem.dispose();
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
