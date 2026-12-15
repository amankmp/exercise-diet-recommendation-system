import * as THREE from "https://unpkg.com/three@0.187.0/build/three.module.js";
import { GLTFLoader } from "https://unpkg.com/three@0.187.0/examples/jsm/loaders/GLTFLoader.js";

const canvas = document.querySelector("#deadlift-scene");
const story = document.querySelector("#lift-story");
const status = document.querySelector("#scene-status");
const phaseLabel = document.querySelector("#lift-phase");
if (!canvas || !story) throw new Error("Deadlift scene canvas is missing.");

const scene = new THREE.Scene();
scene.background = new THREE.Color("#C0C0C0");
const camera = new THREE.PerspectiveCamera(33, 1, 0.1, 70);
  camera.position.set(3.6, 2.45, 5.7);
camera.lookAt(0, 1.45, 0);

const renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: false, powerPreference: "high-performance"});
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.7));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

scene.add(new THREE.HemisphereLight(0xf4f4f4, 0x515151, 2.1));
const key = new THREE.DirectionalLight(0xffffff, 3.0);
key.position.set(-3.5, 7, 4);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = -4;
key.shadow.camera.right = 4;
key.shadow.camera.top = 5;
key.shadow.camera.bottom = -2;
scene.add(key);
const fill = new THREE.DirectionalLight(0xffffff, 1.5);
fill.position.set(4, 3.5, -4);
scene.add(fill);
const rim = new THREE.PointLight(0x8b0000, 16, 8, 2);
rim.position.set(-2.5, 2.8, -1.8);
scene.add(rim);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), new THREE.MeshStandardMaterial({color: "#A6A6A6", roughness: 0.84, metalness: 0.08}));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.02;
ground.receiveShadow = true;
scene.add(ground);
const platform = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.09, 2.2), new THREE.MeshStandardMaterial({color: "#AFAFAF", roughness: 0.72}));
platform.position.set(0, 0.035, 0);
platform.receiveShadow = true;
platform.castShadow = true;
scene.add(platform);
const trim = new THREE.Mesh(new THREE.BoxGeometry(3.72, 0.035, 0.045), new THREE.MeshStandardMaterial({color: "#8B0000", roughness: 0.55}));
trim.position.set(0, -0.01, 1.12);
scene.add(trim);

const barGroup = new THREE.Group();
scene.add(barGroup);
const metal = new THREE.MeshStandardMaterial({color: "#BFC1C3", metalness: 0.86, roughness: 0.28});
const darkMetal = new THREE.MeshStandardMaterial({color: "#292929", metalness: 0.78, roughness: 0.33});
const redPlate = new THREE.MeshStandardMaterial({color: "#8B0000", metalness: 0.35, roughness: 0.43});
function cylinderX(radius, length, material, x) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 40, 1), material);
  mesh.rotation.z = Math.PI / 2;
  mesh.position.x = x;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  barGroup.add(mesh);
  return mesh;
}
cylinderX(0.031, 2.05, metal, 0);
for (const side of [-1, 1]) {
  cylinderX(0.045, 0.10, darkMetal, side * 0.91);
  cylinderX(0.17, 0.115, redPlate, side * 0.97);
  cylinderX(0.135, 0.115, darkMetal, side * 0.83);
  cylinderX(0.095, 0.11, redPlate, side * 0.69);
  cylinderX(0.045, 0.15, metal, side * 1.105);
  cylinderX(0.055, 0.018, darkMetal, side * 1.185);
}
const collars = [-1, 1].map(side => {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.025, 32), metal);
  mesh.rotation.z = Math.PI / 2;
  mesh.position.x = side * 0.62;
  mesh.castShadow = true;
  barGroup.add(mesh);
  return mesh;
});
barGroup.position.set(0, 0.18, 0.24);

const liftRoot = new THREE.Group();
scene.add(liftRoot);
let rig = null;
let basePose = new Map();
const smooth = value => value * value * (3 - 2 * value);
const clamp = value => Math.max(0, Math.min(1, value));
const segment = (p, from, to) => smooth(clamp((p - from) / (to - from)));
const lerp = (a, b, t) => a + (b - a) * t;
const axis = new THREE.Vector3(1, 0, 0);
const jointNames = [
  "Hips", "Spine", "Chest", "UpperChest", "Neck", "Head",
  "LeftUpperArm", "LeftLowerArm", "LeftHand", "RightUpperArm", "RightLowerArm", "RightHand",
  "LeftUpperLeg", "LeftLowerLeg", "LeftFoot", "RightUpperLeg", "RightLowerLeg", "RightFoot"
];

function resize() {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  renderer.setSize(rect.width, rect.height, false);
  camera.aspect = rect.width / rect.height;
  camera.position.set(rect.width < 620 ? 3.1 : 3.6, rect.width < 620 ? 2.2 : 2.45, rect.width < 620 ? 6.3 : 5.7);
  camera.fov = rect.width < 620 ? 37 : 33;
  camera.lookAt(0, 1.48, 0);
  camera.updateProjectionMatrix();
}

function setJoint(name, angle, yAngle = 0) {
  const bone = rig?.getObjectByName(name);
  const rest = basePose.get(name);
  if (!bone || !rest) return;
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(angle, yAngle, 0, "XYZ"));
  bone.quaternion.copy(rest).multiply(turn);
}

function pose(progress) {
  if (!rig) return;
  const setup = segment(progress, 0.035, 0.25);
  const lift = segment(progress, 0.25, 0.58);
  const hold = segment(progress, 0.58, 0.69);
  const lower = segment(progress, 0.69, 0.94);
  const lowering = lower;
  const bend = setup * 0.92 + lift * -0.92 + lowering * 0.92;
  const knee = setup * 0.48 + lift * -0.48 + lowering * 0.48;
  const shoulder = setup * -0.4 + lift * 0.4 + lowering * -0.4;
  const elbow = setup * -0.16 + lift * 0.16 + lowering * -0.16;
  const spine = bend * 0.36;
  const chest = bend * 0.4;
  setJoint("Hips", bend * 0.18);
  setJoint("Spine", spine);
  setJoint("Chest", chest);
  setJoint("UpperChest", bend * 0.22);
  setJoint("Neck", -bend * 0.62);
  setJoint("Head", -bend * 0.18);
  setJoint("LeftUpperArm", shoulder, 0.05);
  setJoint("RightUpperArm", shoulder, -0.05);
  setJoint("LeftLowerArm", elbow);
  setJoint("RightLowerArm", elbow);
  setJoint("LeftHand", -shoulder * 0.45);
  setJoint("RightHand", -shoulder * 0.45);
  setJoint("LeftUpperLeg", -knee * 0.38);
  setJoint("RightUpperLeg", -knee * 0.38);
  setJoint("LeftLowerLeg", knee);
  setJoint("RightLowerLeg", knee);
  setJoint("LeftFoot", -knee * 0.2);
  setJoint("RightFoot", -knee * 0.2);
  const load = segment(progress, 0.25, 0.58) * (1 - segment(progress, 0.69, 0.94));
  const barHeight = progress < 0.25 ? 0.18 : lerp(0.18, 0.98, load);
  barGroup.position.y = barHeight;
  // Subtle load timing keeps the bar in the hands through the full pull and descent.
  barGroup.position.z = lerp(0.24, 0.08, load);
}

function onScroll() {
  const rect = story.getBoundingClientRect();
  const range = Math.max(1, story.offsetHeight - innerHeight);
  const progress = clamp(-rect.top / range);
  pose(progress);
  const labels = [
    [0.25, "SET YOUR POSITION"],
    [0.58, "DRIVE THROUGH THE FLOOR"],
    [0.69, "STAND TALL"],
    [0.94, "LOWER WITH CONTROL"],
    [1.01, "RESET"]
  ];
  const label = labels.find(([limit]) => progress < limit)?.[1] || "RESET";
  if (phaseLabel && phaseLabel.textContent !== label) phaseLabel.textContent = label;
  render();
}

function render() {
  renderer.render(scene, camera);
}

const loader = new GLTFLoader();
loader.load(
  "male-athlete-character-rigged.glb",
  gltf => {
    rig = gltf.scene;
    rig.traverse(object => {
      if (object.isMesh) {
        object.castShadow = true;
        object.receiveShadow = true;
        if (object.material) {
          object.material.roughness = Math.max(object.material.roughness ?? 0.65, 0.48);
          object.material.envMapIntensity = 0.72;
        }
      }
    });
    const box = new THREE.Box3().setFromObject(rig);
    const size = box.getSize(new THREE.Vector3());
    const scale = 3.0 / size.y;
    rig.scale.setScalar(scale);
    box.setFromObject(rig);
    rig.position.x -= (box.min.x + box.max.x) / 2;
    rig.position.y -= box.min.y;
    liftRoot.add(rig);
    for (const name of jointNames) {
      const bone = rig.getObjectByName(name);
      if (bone) basePose.set(name, bone.quaternion.clone());
    }
    status?.remove();
    resize();
    onScroll();
    addEventListener("scroll", onScroll, {passive: true});
    addEventListener("resize", resize);
    if ("ResizeObserver" in window) new ResizeObserver(resize).observe(canvas);
    render();
  },
  undefined,
  error => {
    console.error("The deadlift scene could not load.", error);
    if (status) status.textContent = "The 3D scene could not load. Check your connection and reload the page.";
  }
);

addEventListener("scroll", onScroll, {passive: true});
renderer.setAnimationLoop(null);
resize();
onScroll();
