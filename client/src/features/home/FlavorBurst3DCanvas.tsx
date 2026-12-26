import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

interface FlavorBurst3DCanvasProps {
  flavorColor: string;
  flavorName: string;
}

export function FlavorBurst3DCanvas({
  flavorColor,
  flavorName,
}: FlavorBurst3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const colorRef = useRef(flavorColor);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    colorRef.current = flavorColor;
  }, [flavorColor]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 320;
    const height = container.clientHeight || 280;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 50);
    camera.position.set(0, 0.4, 5.2);

    const ambient = new THREE.AmbientLight(0xfffdf8, 1.4);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(3, 5, 4);
    const rimLight = new THREE.DirectionalLight(0xd8e84f, 0.9);
    rimLight.position.set(-3, 2, -2);
    scene.add(ambient, keyLight, rimLight);

    const group = new THREE.Group();
    scene.add(group);

    // Translucent outer cup
    const cupGeo = new THREE.CylinderGeometry(0.95, 0.68, 2.0, 32, 1, false);
    const cupMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.25,
      roughness: 0.15,
      metalness: 0.05,
    });
    const cup = new THREE.Mesh(cupGeo, cupMat);
    group.add(cup);

    // Liquid inside cup colored by active flavor slide
    const liquidGeo = new THREE.CylinderGeometry(0.86, 0.62, 1.55, 32);
    const liquidMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorRef.current),
      roughness: 0.28,
      metalness: 0.05,
    });
    const liquid = new THREE.Mesh(liquidGeo, liquidMat);
    liquid.position.y = -0.15;
    group.add(liquid);

    // Lid rim
    const lidGeo = new THREE.TorusGeometry(0.95, 0.06, 12, 32);
    const lidMat = new THREE.MeshStandardMaterial({ color: 0x232720, roughness: 0.4 });
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.rotation.x = Math.PI / 2;
    lid.position.y = 1.0;
    group.add(lid);

    // Straw
    const strawGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.7, 16);
    const strawMat = new THREE.MeshStandardMaterial({ color: 0xd8e84f, roughness: 0.35 });
    const straw = new THREE.Mesh(strawGeo, strawMat);
    straw.position.set(0.28, 0.6, 0);
    straw.rotation.z = -0.18;
    group.add(straw);

    // Floating flavor orbs
    const orbs: THREE.Mesh[] = [];
    const orbGeo = new THREE.SphereGeometry(0.18, 20, 20);
    const orbPositions = [
      [-1.35, 0.55, 0.4],
      [1.35, -0.35, 0.3],
      [-1.1, -0.75, -0.3],
      [1.15, 0.75, -0.2],
    ] as const;
    for (const [x, y, z] of orbPositions) {
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(colorRef.current),
        roughness: 0.3,
      });
      const orb = new THREE.Mesh(orbGeo, mat);
      orb.position.set(x, y, z);
      group.add(orb);
      orbs.push(orb);
    }

    let rafId = 0;
    const clock = new THREE.Clock();
    const targetColor = new THREE.Color(colorRef.current);

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      targetColor.set(colorRef.current);
      liquidMat.color.lerp(targetColor, 0.08);
      for (let i = 0; i < orbs.length; i++) {
        const orb = orbs[i]!;
        (orb.material as THREE.MeshStandardMaterial).color.lerp(targetColor, 0.08);
        orb.position.y += Math.sin(t * 1.6 + i * 1.5) * 0.0025;
      }
      group.rotation.y = t * 0.38;
      group.rotation.z = Math.sin(t * 0.7) * 0.06;
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 320;
      const h = container.clientHeight || 280;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      cupGeo.dispose();
      cupMat.dispose();
      liquidGeo.dispose();
      liquidMat.dispose();
      lidGeo.dispose();
      lidMat.dispose();
      strawGeo.dispose();
      strawMat.dispose();
      orbGeo.dispose();
      for (const orb of orbs) {
        (orb.material as THREE.Material).dispose();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFailed) {
    return (
      <div
        className="flex h-40 w-40 items-center justify-center rounded-full border border-[var(--ink)]/20"
        style={{
          background: `radial-gradient(circle at 32% 28%, #FFFDF8 0%, ${flavorColor} 58%, #232720 140%)`,
        }}
        aria-label={`Minh họa ${flavorName}`}
      />
    );
  }

  return (
    <div
      ref={containerRef}
      data-testid="hero-3d-canvas"
      className="h-56 w-full max-w-[340px] sm:h-64"
      aria-label={`Mô hình 3D ${flavorName}`}
    />
  );
}
