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
camera.position.set(2.4, 1.45, 4.0);
camera.lookAt(0, 0.92, 0);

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
const gripHalfWidth = 0.42;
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
let basePosition = new Map();
let modelScale = 1;
const footAnchors = new Map();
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
  camera.position.set(rect.width < 620 ? 2.0 : 2.4, rect.width < 620 ? 1.3 : 1.45, rect.width < 620 ? 3.6 : 4.0);
  camera.fov = rect.width < 620 ? 37 : 33;
  camera.lookAt(0, 0.92, 0);
  camera.updateProjectionMatrix();
}

function setJoint(name, angle, yAngle = 0) {
  const bone = rig?.getObjectByName(name);
  const rest = basePose.get(name);
  if (!bone || !rest) return;
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(angle, yAngle, 0, "XYZ"));
  bone.quaternion.copy(rest).multiply(turn);
}

function aimBoneAt(bone, child, destination) {
  if (!bone || !child) return;
  rig.updateMatrixWorld(true);
  const start = bone.getWorldPosition(new THREE.Vector3());
  const end = child.getWorldPosition(new THREE.Vector3());
  const currentDirection = end.sub(start).normalize();
  const targetDirection = destination.clone().sub(bone.getWorldPosition(new THREE.Vector3())).normalize();
  if (!currentDirection.lengthSq() || !targetDirection.lengthSq()) return;
  const currentWorld = bone.getWorldQuaternion(new THREE.Quaternion());
  const parentWorld = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  const correction = new THREE.Quaternion().setFromUnitVectors(currentDirection, targetDirection);
  bone.quaternion.copy(parentWorld.invert().multiply(correction.multiply(currentWorld)));
}

function placeHandOnBar(side, target) {
  const prefix = side > 0 ? "Left" : "Right";
  const upper = rig.getObjectByName(prefix + "UpperArm");
  const lowerArm = rig.getObjectByName(prefix + "LowerArm");
  const hand = rig.getObjectByName(prefix + "Hand");
  if (!upper || !lowerArm || !hand) return;
  rig.updateMatrixWorld(true);
  const shoulder = upper.getWorldPosition(new THREE.Vector3());
  const elbowAtRest = lowerArm.getWorldPosition(new THREE.Vector3());
  const wristAtRest = hand.getWorldPosition(new THREE.Vector3());
  const shoulderAfterScale = upper.getWorldPosition(new THREE.Vector3());
  const elbow = lowerArm.getWorldPosition(new THREE.Vector3());
  const wrist = hand.getWorldPosition(new THREE.Vector3());
  const upperLength = shoulderAfterScale.distanceTo(elbow);
  const lowerLength = elbow.distanceTo(wrist);
  if (upperLength < 0.01 || lowerLength < 0.01) return;
  const line = target.clone().sub(shoulder);
  const maxReach = upperLength + lowerLength - 0.015;
  const minReach = Math.abs(upperLength - lowerLength) + 0.015;
  const distance = line.length();
  const reach = Math.max(minReach, Math.min(maxReach, distance));
  const direction = line.normalize();
  const elbowCos = THREE.MathUtils.clamp((upperLength * upperLength + reach * reach - lowerLength * lowerLength) / (2 * upperLength * reach), -1, 1);
  const elbowSide = new THREE.Vector3(side, 0, 0).projectOnPlane(direction);
  if (elbowSide.lengthSq() < 0.001) elbowSide.set(0, 0, 1).projectOnPlane(direction);
  elbowSide.normalize();
  const elbowTarget = shoulder.clone()
    .addScaledVector(direction, upperLength * elbowCos)
    .addScaledVector(elbowSide, upperLength * Math.sqrt(Math.max(0, 1 - elbowCos * elbowCos)));
  aimBoneAt(upper, lowerArm, elbowTarget);
  aimBoneAt(lowerArm, hand, target);
}

function pose(progress) {
  if (!rig) return;
  // Begin in a conventional deadlift setup; complete the pull by 90% and hold.
  const lift = segment(progress, 0.20, 0.90);
  const hinge = 1 - lift;
  const barLift = progress < 0.45
    ? segment(progress, 0.20, 0.45) * 0.55
    : 0.55 + segment(progress, 0.45, 0.90) * 0.45;
  const bend = hinge * 0.82;
  setJoint("Hips", bend * 0.83);
  setJoint("Spine", bend * 0.07);
  setJoint("Chest", bend * 0.09);
  setJoint("UpperChest", -bend * 0.015);
  setJoint("Neck", -bend * 0.78);
  setJoint("Head", -bend * 0.12);
  setJoint("LeftUpperArm", 0);
  setJoint("RightUpperArm", 0);
  setJoint("LeftLowerArm", 0);
  setJoint("RightLowerArm", 0);
  setJoint("LeftHand", 0);
  setJoint("RightHand", 0);
  let barHeight = lerp(0.18, 0.60, barLift);
  barGroup.position.y = barHeight;
  barGroup.position.z = 0.11;
  const hips = rig.getObjectByName("Hips");
  const hipsRest = basePosition.get("Hips");
  if (hips && hipsRest) {
    hips.position.y = hipsRest.y - hinge * (0.20 / modelScale);
    hips.position.z = hipsRest.z - hinge * (0.13 / modelScale);
  }
  {
    rig.updateMatrixWorld(true);
    for (const side of [-1, 1]) {
      const prefix = side > 0 ? "Left" : "Right";
      const upperLeg = rig.getObjectByName(prefix + "UpperLeg");
      const lowerLeg = rig.getObjectByName(prefix + "LowerLeg");
      const foot = rig.getObjectByName(prefix + "Foot");
      const anchor = footAnchors.get(prefix);
      if (upperLeg && lowerLeg && foot && anchor) placeFootAt(side, upperLeg, lowerLeg, foot, anchor);
    }
    // Keep the shaft inside the arms' natural reach. The shared hand target makes
    // the bar and hands travel together without changing limb scale while scrubbing.
    for (const side of [-1, 1]) {
      const prefix = side > 0 ? "Left" : "Right";
      const upper = rig.getObjectByName(prefix + "UpperArm");
      const lower = rig.getObjectByName(prefix + "LowerArm");
      const hand = rig.getObjectByName(prefix + "Hand");
      if (!upper || !lower || !hand) continue;
      const shoulder = upper.getWorldPosition(new THREE.Vector3());
      const elbow = lower.getWorldPosition(new THREE.Vector3());
      const wrist = hand.getWorldPosition(new THREE.Vector3());
      const reach = shoulder.distanceTo(elbow) + elbow.distanceTo(wrist) - 0.012;
      const dx = side * gripHalfWidth - shoulder.x;
      const dz = barGroup.position.z - shoulder.z;
      const verticalReach = Math.sqrt(Math.max(0.01, reach * reach - dx * dx - dz * dz));
      barHeight = Math.min(barHeight, shoulder.y - verticalReach);
    }
    barHeight = Math.max(0.18, barHeight);
    barGroup.position.y = barHeight;
    const gripPoint = side => new THREE.Vector3(side * gripHalfWidth, barHeight, barGroup.position.z);
    placeHandOnBar(-1, gripPoint(-1));
    placeHandOnBar(1, gripPoint(1));
  }
}

function placeFootAt(side, upperLeg, lowerLeg, foot, target) {
  rig.updateMatrixWorld(true);
  const hip = upperLeg.getWorldPosition(new THREE.Vector3());
  const knee = lowerLeg.getWorldPosition(new THREE.Vector3());
  const ankle = foot.getWorldPosition(new THREE.Vector3());
  const upperLength = hip.distanceTo(knee);
  const lowerLength = knee.distanceTo(ankle);
  const line = target.clone().sub(hip);
  const maxReach = upperLength + lowerLength - 0.01;
  const minReach = Math.abs(upperLength - lowerLength) + 0.01;
  const reach = Math.max(minReach, Math.min(maxReach, line.length()));
  const direction = line.normalize();
  const cosine = THREE.MathUtils.clamp((upperLength * upperLength + reach * reach - lowerLength * lowerLength) / (2 * upperLength * reach), -1, 1);
  const bendDirection = new THREE.Vector3(0, 0, 1).projectOnPlane(direction);
  if (bendDirection.lengthSq() < 0.001) bendDirection.set(side, 0, 0).projectOnPlane(direction);
  bendDirection.normalize();
  const kneeTarget = hip.clone()
    .addScaledVector(direction, upperLength * cosine)
    .addScaledVector(bendDirection, upperLength * Math.sqrt(Math.max(0, 1 - cosine * cosine)));
  aimBoneAt(upperLeg, lowerLeg, kneeTarget);
  aimBoneAt(lowerLeg, foot, target);
  const rest = basePose.get(side < 0 ? "LeftFoot" : "RightFoot");
  if (rest) foot.quaternion.copy(rest);
}

function onScroll() {
  const rect = story.getBoundingClientRect();
  const range = Math.max(1, story.offsetHeight - innerHeight);
  const progress = clamp(-rect.top / range);
  pose(progress);
  const labels = [[0.2, "SET POSITION · GRIP THE BAR"], [0.45, "DRIVE THROUGH THE FLOOR"], [0.7, "EXTEND THE HIPS"], [0.9, "LOCKOUT · HOLD"]];
  const label = labels.find(([limit]) => progress < limit)?.[1] || "LOCKOUT · HOLD";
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
    // The source GLB is authored at an oversized three metre height. Normalize it
    // to a human scale so the shoulders, arms and hands can reach the bar naturally.
    modelScale = 1.85 / size.y;
    rig.scale.setScalar(modelScale);
    box.setFromObject(rig);
    rig.position.x -= (box.min.x + box.max.x) / 2;
    rig.position.y -= box.min.y;
    liftRoot.add(rig);
    // Calibrate the existing forearm and upper-arm lengths once to the supplied
    // character's scale. The IK then keeps these dimensions fixed on every frame.
    for (const side of ["Left", "Right"]) {
      for (const name of ["UpperArm", "LowerArm"]) {
        const bone = rig.getObjectByName(side + name);
        if (bone) bone.scale.y *= 1.4;
      }
    }
    for (const name of jointNames) {
      const bone = rig.getObjectByName(name);
      if (bone) {
        basePose.set(name, bone.quaternion.clone());
        basePosition.set(name, bone.position.clone());
      }
    }
    for (const name of ["LeftFoot", "RightFoot"]) {
      const foot = rig.getObjectByName(name);
      if (foot) footAnchors.set(name.replace("Foot", ""), foot.getWorldPosition(new THREE.Vector3()));
    }
    // Apply the bent setup pose immediately; ScrollTrigger may not emit an
    // update until the user first moves the page.
    pose(0);
    status?.remove();
    resize();
    if (window.gsap && window.ScrollTrigger) {
      window.gsap.registerPlugin(window.ScrollTrigger);
      const playhead = {progress: 0};
      window.gsap.to(playhead, {
        progress: 1,
        ease: "none",
        scrollTrigger: {
          trigger: story,
          start: "top top",
          end: "bottom bottom",
          scrub: true,
          onUpdate: self => {
            playhead.progress = self.progress;
            pose(playhead.progress);
            const labels = [[0.2, "SET POSITION · GRIP THE BAR"], [0.45, "DRIVE THROUGH THE FLOOR"], [0.7, "EXTEND THE HIPS"], [0.9, "LOCKOUT · HOLD"]];
            const label = labels.find(([limit]) => self.progress < limit)?.[1] || "LOCKOUT · HOLD";
            if (phaseLabel && phaseLabel.textContent !== label) phaseLabel.textContent = label;
            render();
          }
        }
      });
      window.addEventListener("resize", () => window.ScrollTrigger.refresh());
      window.ScrollTrigger.refresh();
    } else {
      onScroll();
      addEventListener("scroll", onScroll, {passive: true});
    }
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

renderer.setAnimationLoop(null);
resize();
onScroll();
