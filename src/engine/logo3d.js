// The official Majestic logo as a real 3D gold object. The shapes are traced from
// public/majestic-logo.png, so the crown and lettering are exactly the brand's own.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import shapes from './majesticLogoShape.json';

const SIZE = 1400; // square render, scaled into the video

const points = (flat) => {
  const out = [];
  for (let i = 0; i < flat.length; i += 2) out.push(new THREE.Vector2(flat[i], flat[i + 1]));
  return out;
};

function buildLogo() {
  const group = new THREE.Group();
  const face = new THREE.MeshStandardMaterial({ color: '#eba95a', metalness: 1, roughness: 0.22, envMapIntensity: 1.2 });
  const side = new THREE.MeshStandardMaterial({ color: '#b87a3a', metalness: 1, roughness: 0.3, envMapIntensity: 1.1 });
  for (const { o, h } of shapes) {
    const shape = new THREE.Shape(points(o));
    shape.holes = h.map((hole) => new THREE.Path(points(hole)));
    const top = Math.max(...o.filter((_, i) => i % 2));
    const isCrown = top > 10;
    const isSmall = top < -105; // JEWELLERS, SINCE 1970: thin, so they stay easy to read
    const depth = isCrown ? 44 : isSmall ? 9 : 22;
    const bevel = isCrown ? 3 : isSmall ? 0.4 : 0.9;
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel * 0.5,
      bevelSegments: 3,
      curveSegments: 1,
    });
    geometry.translate(0, 0, (isCrown ? 0 : 6) - depth / 2);
    group.add(new THREE.Mesh(geometry, [face, side]));
  }
  return group;
}

/** Returns draw(angle, light) -> canvas with a transparent background. Throws without WebGL. */
export function createLogo3D() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(30, 1, 100, 4000);
  camera.position.set(0, 0, 1250);
  const glint = new THREE.PointLight('#fff3d8', 0, 0, 0);
  scene.add(glint);
  const key = new THREE.DirectionalLight('#ffe9c4', 2.2);
  key.position.set(-300, 500, 800);
  scene.add(key);
  const logo = buildLogo();
  scene.add(logo);

  return (angle, sweep = 0) => {
    logo.rotation.set(Math.sin(angle) * 0.07, angle, 0);
    // A light that passes in front of the logo, so the gold flashes from left to right
    glint.position.set(-700 + 1400 * sweep, 120, 420);
    glint.intensity = 5 * Math.sin(Math.PI * Math.min(1, Math.max(0, sweep)));
    scene.environmentRotation.y = angle * 0.35 + Math.sin(Math.PI * sweep) * 0.5;
    renderer.render(scene, camera);
    return renderer.domElement;
  };
}
