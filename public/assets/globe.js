import * as THREE from '/vendor/three/three.module.js';
import { el } from './app.js';

const R = 2;
const toVector = (lon, lat, radius = R) => {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lon + 180) * Math.PI) / 180;
  return new THREE.Vector3(-radius * Math.sin(phi) * Math.cos(theta), radius * Math.cos(phi), radius * Math.sin(phi) * Math.sin(theta));
};

/** Toshkentdan yo'nalishlar va ular bo'ylab uchayotgan samolyotli 3D globus. */
export async function createGlobe(host, cities, onPick) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  camera.position.z = 7.2;
  const world = new THREE.Group();
  scene.add(world);

  world.add(new THREE.Mesh(new THREE.SphereGeometry(R * 0.99, 64, 64), new THREE.MeshBasicMaterial({ color: 0x111a4e })));
  // atmosfera nuri
  scene.add(new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.17, 64, 64),
    new THREE.ShaderMaterial({
      transparent: true, side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 n; void main(){n=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 n; void main(){float i=pow(clamp(-n.z*1.9,0.,1.),2.); gl_FragColor=vec4(.43,.66,1.,i*.55);}',
    }),
  ));

  const land = await fetch('/assets/land.json').then((r) => r.json());
  world.add(new THREE.Points(
    new THREE.BufferGeometry().setFromPoints(land.map(([lon, lat]) => toVector(lon, lat))),
    new THREE.PointsMaterial({ color: 0x8fb4ff, size: 0.028 }),
  ));

  const home = cities.TAS;
  const planes = [];
  const labels = [];
  const planeGeometry = new THREE.ConeGeometry(0.035, 0.13, 8);
  Object.entries(cities).forEach(([code, city], i) => {
    const position = toVector(city.lon, city.lat, R * 1.005);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(code === 'TAS' ? 0.05 : 0.028, 12, 12), new THREE.MeshBasicMaterial({ color: 0xff9e6d }));
    dot.position.copy(position);
    world.add(dot);
    // O'zbekiston ichidagi shaharlar bir-biriga juda yaqin: faqat TAS yoziladi.
    if (!['SKD', 'BHK', 'UGC'].includes(code)) {
      const label = el('button', { className: 'globe-label', onclick: () => onPick(code) }, city.name);
      host.append(label);
      labels.push({ label, position, shift: code === 'DOH' ? -34 : code === 'DXB' ? 34 : 0 });
    }
    if (code === 'TAS') return;
    const a = toVector(home.lon, home.lat);
    const b = toVector(city.lon, city.lat);
    const lift = R + 0.12 + a.distanceTo(b) * 0.28;
    const c1 = a.clone().lerp(b, 0.25).setLength(lift);
    const c2 = a.clone().lerp(b, 0.75).setLength(lift);
    const curve = new THREE.CubicBezierCurve3(a, c1, c2, b);
    world.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(curve.getPoints(60)),
      new THREE.LineBasicMaterial({ color: 0xff9e6d, transparent: true, opacity: 0.65 }),
    ));
    if (['SKD', 'BHK', 'UGC'].includes(code)) return; // yaqin yo'nalishlarda samolyot ko'rsatilmaydi
    const plane = new THREE.Mesh(planeGeometry, new THREE.MeshBasicMaterial({ color: 0xffffff }));
    world.add(plane);
    planes.push({ plane, curve, offset: i * 0.137 });
  });

  // Boshida O'zbekiston kameraga qarab turadi.
  const baseY = -((home.lon + 90) * Math.PI) / 180 - 0.25;
  world.rotation.set(0.45, baseY, 0);

  let dragging = null;
  host.addEventListener('pointerdown', (e) => {
    if (e.target.tagName !== 'BUTTON') dragging = { x: e.clientX, y: e.clientY };
  });
  addEventListener('pointerup', () => (dragging = null));
  addEventListener('pointercancel', () => (dragging = null));
  addEventListener('pointermove', (e) => {
    if (!dragging) return;
    world.rotation.y += (e.clientX - dragging.x) * 0.006;
    world.rotation.x = THREE.MathUtils.clamp(world.rotation.x + (e.clientY - dragging.y) * 0.004, -0.9, 0.9);
    dragging = { x: e.clientX, y: e.clientY };
  });

  new ResizeObserver(() => {
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.updateProjectionMatrix();
  }).observe(host);

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const up = new THREE.Vector3(0, 1, 0);
  const v = new THREE.Vector3();
  let time = 0;
  renderer.setAnimationLoop((ms) => {
    if (!still && !dragging) {
      world.rotation.y += Math.cos(ms / 6000) * 0.0006; // O'zbekiston atrofida sekin tebranadi
      time = ms / 9000;
    }
    for (const { plane, curve, offset } of planes) {
      const t = (time + offset) % 1;
      curve.getPoint(t, plane.position);
      plane.quaternion.setFromUnitVectors(up, curve.getTangent(t));
    }
    world.updateMatrixWorld();
    for (const { label, position, shift } of labels) {
      v.copy(position).applyMatrix4(world.matrixWorld);
      label.hidden = v.z < 0.7;
      v.project(camera);
      label.style.left = `${((v.x + 1) / 2) * host.clientWidth + shift}px`;
      label.style.top = `${((1 - v.y) / 2) * host.clientHeight}px`;
    }
    renderer.render(scene, camera);
  });
}
