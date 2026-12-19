import * as THREE from "three";

// settings
const FRONT = 0.5;
const TILT = 0.35;
const SPRING = 8;
const FRICTION = 3;
const SUNLIGHT = 2.3;
const ROOMLIGHT = 0.4;
const SUN_COLOR = "#ffdfba";

const SIZE = 0.182;
const DETAIL = 144;
const SEAM_WIDTH = 0.035;
const SEAM_DEPTH = 0.025;
const PUFF = 0.012;
const GRAIN = 0.3;
const STRIPES = ["#f2c12e", "#f3efe6", "#1d4ea6"];

const ball = document.querySelector("#ball");
const rest = document.querySelector("#rest");
const { damp, smoothstep } = THREE.MathUtils;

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
sun.map = await new THREE.TextureLoader().loadAsync("window.webp");
sun.map.colorSpace = THREE.SRGBColorSpace;
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.radius = 4;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.002;
sun.shadow.camera.near = 1.5;
sun.shadow.camera.far = 4;
scene.add(sun);

// leather
function makeLeather() {
  const size = 256;
  const bump = document.createElement("canvas");
  bump.width = bump.height = 16;
  const dot = bump.getContext("2d");
  const soft = dot.createRadialGradient(8, 8, 0, 8, 8, 8);
  soft.addColorStop(0, "rgba(255, 255, 255, 1)");
  soft.addColorStop(1, "rgba(255, 255, 255, 0)");
  dot.fillStyle = soft;
  dot.fillRect(0, 0, 16, 16);

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const pen = canvas.getContext("2d");
  pen.fillRect(0, 0, size, size);

  for (let i = 0; i < 2200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 2 + Math.random() * 4;
    pen.globalAlpha = 0.25 + Math.random() * 0.5;
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        pen.drawImage(bump, x + dx - r, y + dy - r, r * 2, r * 2);
      }
    }
  }

  const height = pen.getImageData(0, 0, size, size).data;
  const normals = pen.createImageData(size, size);
  const at = (x, y) => height[(((y + size) % size) * size + ((x + size) % size)) * 4] / 255;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (at(x - 1, y) - at(x + 1, y)) * 2;
      const ny = (at(x, y + 1) - at(x, y - 1)) * 2;
      const length = Math.hypot(nx, ny, 1);
      const i = (y * size + x) * 4;
      normals.data[i] = (nx / length * 0.5 + 0.5) * 255;
      normals.data[i + 1] = (ny / length * 0.5 + 0.5) * 255;
      normals.data[i + 2] = (1 / length * 0.5 + 0.5) * 255;
      normals.data[i + 3] = 255;
    }
  }
  pen.putImageData(normals, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4);
  return texture;
}

// ball
function makeBall() {
  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];
  const point = new THREE.Vector3();
  const color = new THREE.Color();
  const stripe = Math.PI / 12;
  const edge = Math.PI / 4;

  for (let side = 0; side < 6; side++) {
    const axis = side % 3;
    const sign = side < 3 ? 1 : -1;
    const first = positions.length / 3;

    for (let i = 0; i <= DETAIL; i++) {
      for (let j = 0; j <= DETAIL; j++) {
        const across = (i / DETAIL - 0.5) * Math.PI / 2;
        const along = (j / DETAIL - 0.5) * Math.PI / 2;

        point.setComponent(axis, sign);
        point.setComponent((axis + 1) % 3, Math.tan(across));
        point.setComponent((axis + 2) % 3, Math.tan(along) * sign);

        const toSeam = Math.min(
          Math.abs(across - stripe),
          Math.abs(across + stripe),
          edge - Math.abs(across),
          edge - Math.abs(along),
        );
        const seam = 1 - smoothstep(toSeam, 0, SEAM_WIDTH);
        const puff = Math.sin(Math.min(toSeam / stripe, 1) * Math.PI / 2);

        point.setLength(SIZE * (1 - SEAM_DEPTH * seam + PUFF * puff));
        positions.push(point.x, point.y, point.z);
        uvs.push(i / DETAIL, j / DETAIL);

        color.set(STRIPES[across < -stripe ? 0 : across > stripe ? 2 : 1]);
        color.multiplyScalar(1 - 0.4 * seam);
        colors.push(color.r, color.g, color.b);
      }
    }

    for (let i = 0; i < DETAIL; i++) {
      for (let j = 0; j < DETAIL; j++) {
        const a = first + i * (DETAIL + 1) + j;
        const b = a + DETAIL + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const material = new THREE.MeshPhysicalMaterial({
  vertexColors: true,
  normalMap: makeLeather(),
  normalScale: new THREE.Vector2(GRAIN, GRAIN),
  roughness: 0.5,
  clearcoat: 0.25,
  clearcoatRoughness: 0.4,
});

const model = new THREE.Mesh(makeBall(), material);
model.castShadow = true;
model.receiveShadow = true;
model.position.y = -0.055;
scene.add(model);

// shadow
const blur = document.createElement("canvas");
blur.width = blur.height = 128;
const pen = blur.getContext("2d");
const fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
fade.addColorStop(0, "rgba(0, 0, 0, 0.75)");
fade.addColorStop(0.4, "rgba(0, 0, 0, 0.35)");
fade.addColorStop(1, "rgba(0, 0, 0, 0)");
pen.fillStyle = fade;
pen.fillRect(0, 0, 128, 128);

const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(0.62, 0.62),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(blur), transparent: true, depthWrite: false }),
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = model.position.y - SIZE * (1 + PUFF);
scene.add(shadow);

ball.replaceChildren(renderer.domElement);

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
  shadow.scale.setScalar(size);

  // letters
  rest.style.transform = `translateX(${(size - 1) * 0.6}em)`;

  renderer.render(scene, camera);
}

function resize() {
  const width = renderer.domElement.clientWidth;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(width, width, false);
  renderer.render(scene, camera);
}

// mouse
ball.addEventListener("pointerdown", (event) => {
  ball.setPointerCapture(event.pointerId);
  dragging = true;
  speed = 0;
});

ball.addEventListener("pointermove", (event) => {
  if (!dragging) return;
  turn += event.movementX * 0.01;
  tilt = THREE.MathUtils.clamp(tilt + event.movementY * 0.01, -1.2, 1.8);
  speed = speed * 0.6 + event.movementX * 0.25;
});

ball.addEventListener("lostpointercapture", () => (dragging = false));

ball.addEventListener("keydown", (event) => {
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
