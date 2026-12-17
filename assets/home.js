import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// settings
const FRONT = -2.03;
const TILT = 0.13;
const SPRING = 8;
const FRICTION = 3;
const SUNLIGHT = 2.3;
const ROOMLIGHT = 0.4;
const SUN_COLOR = "#ffdfba";

const n = document.querySelector("#n");
const mac = document.querySelector("#mac");
const v = document.querySelector("#v");
const { damp } = THREE.MathUtils;

// canvas
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 10);
camera.position.z = 2.142;

// room
const room = new THREE.Scene();
room.background = new THREE.Color("#e9dccd").multiplyScalar(0.36);

function addLight(color, brightness, width, height, x, y, z) {
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  material.color.set(color).multiplyScalar(brightness);
  const light = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
  light.position.set(x, y, z);
  light.lookAt(0, 0, 0);
  room.add(light);
}

addLight("#fff0da", 10, 3.2, 3.7, -3.1, 4.9, 5);
addLight("#ffe9cf", 3.2, 3, 6, -6, 2, 2.5);
addLight("#ffdcb8", 2.6, 2, 5, 6.4, 2, 0.5);
addLight("#fff6ea", 0.7, 12, 12, 0, -5, 0);

const baker = new THREE.PMREMGenerator(renderer);
scene.environment = baker.fromScene(room, 0.015).texture;
scene.environmentIntensity = ROOMLIGHT;

// sun
const sun = new THREE.SpotLight(SUN_COLOR, SUNLIGHT, 0, 0.2, 0.4, 0);
sun.position.set(-1.5, 1.25, 1.75);
sun.map = await new THREE.TextureLoader().loadAsync("assets/mac/window.webp");
sun.map.colorSpace = THREE.SRGBColorSpace;
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 4;
sun.shadow.bias = -0.001;
sun.shadow.camera.near = 1.5;
sun.shadow.camera.far = 4;
scene.add(sun);

// model
const { scene: model } = await new GLTFLoader().loadAsync("assets/mac/mac.glb");
model.position.y = -0.22;
scene.add(model);

model.traverse((part) => {
  part.castShadow = part.name !== "shadow";
  part.receiveShadow = true;
});

mac.replaceChildren(renderer.domElement);

let turn = FRONT - 4;
let tilt = TILT;
let speed = 0;
let size = 0;
let dragging = false;
let mouseX = 0;
let mouseY = 0;
let lastTime = 0;

function draw(time) {
  const seconds = Math.min((time - lastTime) / 1000, 0.05);
  lastTime = time;

  const spins = Math.round((turn - FRONT) / (Math.PI * 2));
  const targetTurn = FRONT + spins * Math.PI * 2 + mouseX * 0.2;
  const targetTilt = TILT + mouseY * 0.07;

  if (!dragging) {
    speed += ((targetTurn - turn) * SPRING * seconds) / (1 + speed * speed);
    speed = damp(speed, 0, FRICTION, seconds);
    turn += speed * seconds;
    tilt = damp(tilt, targetTilt, 5, seconds);
  }
  size = damp(size, 1, 5, seconds);

  const resting = size > 0.999 && Math.abs(speed) < 0.002 && Math.abs(targetTilt - tilt) < 0.001;
  if (resting && !dragging) return;

  model.rotation.set(tilt, turn, 0);
  model.scale.setScalar(size);

  // letters
  const width = Math.abs(Math.sin(turn)) * 0.45 + Math.abs(Math.cos(turn)) * 0.55;
  const gap = (width + 0.06) * size - 0.6;
  n.style.transform = `translateX(${-gap / 2}em)`;
  v.style.transform = `translateX(${gap / 2}em)`;

  renderer.render(scene, camera);
}

function resize() {
  const width = renderer.domElement.clientWidth;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(width, width, false);
  renderer.render(scene, camera);
}

// mouse
mac.addEventListener("pointerdown", (event) => {
  mac.setPointerCapture(event.pointerId);
  dragging = true;
  speed = 0;
});

mac.addEventListener("pointermove", (event) => {
  if (!dragging) return;
  turn += event.movementX * 0.01;
  tilt = THREE.MathUtils.clamp(tilt + event.movementY * 0.005, -0.1, 0.8);
  speed = speed * 0.6 + event.movementX * 0.25;
});

mac.addEventListener("lostpointercapture", () => (dragging = false));

mac.addEventListener("keydown", (event) => {
  if (event.key === "ArrowLeft") speed -= 5;
  if (event.key === "ArrowRight") speed += 5;
});

addEventListener("mousemove", (event) => {
  mouseX = (event.clientX / innerWidth) * 2 - 1;
  mouseY = (event.clientY / innerHeight) * 2 - 1;
});

addEventListener("resize", resize);

resize();
renderer.setAnimationLoop(draw);
