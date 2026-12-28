import * as THREE from "three";

export interface StudioEnvironmentResult {
  texture: THREE.Texture;
  dispose: () => void;
}

/**
 * Builds a virtual commercial beverage photography studio (tall strip softboxes,
 * overhead diffuser, negative fill, warm tabletop bounce, and back rim kicker)
 * and bakes it into a PMREM radiance map with zero external HDR downloads.
 */
export function createStudioSoftboxEnvironment(
  renderer: THREE.WebGLRenderer,
): StudioEnvironmentResult {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const studio = new THREE.Scene();

  // Dark negative-fill dome so glass edges & ice facets gain crisp contrast
  const domeGeo = new THREE.SphereGeometry(18, 24, 16);
  const domeMat = new THREE.MeshBasicMaterial({
    color: 0x1b1e19,
    side: THREE.BackSide,
  });
  studio.add(new THREE.Mesh(domeGeo, domeMat));

  const softboxGeos: THREE.BufferGeometry[] = [domeGeo];
  const softboxMats: THREE.Material[] = [domeMat];

  const addLightPanel = (
    w: number,
    h: number,
    color: number,
    intensity: number,
    pos: [number, number, number],
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.lookAt(0, 0, 0);
    studio.add(mesh);
    softboxGeos.push(geo);
    softboxMats.push(mat);
  };

  // Left tall crisp vertical white strip softbox (signature glass highlight)
  addLightPanel(2.6, 9.5, 0xffffff, 4.6, [-6.2, 1.0, 2.5]);
  // Right tall warm-cream strip softbox
  addLightPanel(2.2, 8.8, 0xfff4e2, 3.8, [6.4, 0.8, 2.0]);
  // Secondary narrow rim strip to catch ice cube bevels
  addLightPanel(1.1, 7.2, 0xffffff, 3.2, [4.2, 2.2, -5.2]);
  // Overhead soft diffuser card
  addLightPanel(8.5, 5.5, 0xfffdf7, 2.6, [0, 6.8, 0.8]);
  // Warm cream studio tabletop bounce card
  addLightPanel(11, 11, 0xf7f3e7, 0.72, [0, -4.6, 0]);
  // Warm back kicker igniting Beer-Lambert edge glow through the liquid
  addLightPanel(3.4, 5.8, 0xfff0d6, 2.8, [-2.2, 1.8, -6.2]);

  const rt = pmrem.fromScene(studio, 0.025);

  softboxGeos.forEach((g) => g.dispose());
  softboxMats.forEach((m) => m.dispose());
  pmrem.dispose();

  return {
    texture: rt.texture,
    dispose: () => {
      rt.dispose();
    },
  };
}
