const WORLD = { width: 1000, height: 720 };

const walkableAreas = [
  { x: 126, y: 330, w: 420, h: 318 },
  { x: 145, y: 590, w: 280, h: 58 },
  { x: 450, y: 245, w: 265, h: 405 },
  { x: 105, y: 96, w: 325, h: 150 },
  { x: 112, y: 245, w: 338, h: 118 },
  { x: 385, y: 92, w: 250, h: 165 },
  { x: 618, y: 100, w: 290, h: 165 },
  { x: 638, y: 285, w: 280, h: 135 },
  { x: 680, y: 420, w: 250, h: 175 },
  { x: 520, y: 530, w: 340, h: 120 },
];

const memories = [
  {
    id: "entrada",
    x: 775,
    y: 619,
    radius: 78,
    marker: document.querySelector("#memoryMarker"),
  },
];

const player = document.querySelector("#player");
const mapFrame = document.querySelector("#mapFrame");
const memoryDialog = document.querySelector("#memoryDialog");
const memoryBackdrop = document.querySelector("#memoryBackdrop");
const openMemoryButton = document.querySelector("#openMemory");
const closeMemoryButton = document.querySelector("#closeMemory");
const joystick = document.querySelector("#joystick");
const joystickKnob = document.querySelector("#joystickKnob");
const enterMapButton = document.querySelector("#enterMapButton");

const state = {
  x: 775,
  y: 618,
  speed: 238,
  keys: new Set(),
  joystickVector: { x: 0, y: 0 },
  lastFrame: performance.now(),
  nearbyMemory: null,
};

function isInsideRect(point, rect) {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.w &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.h
  );
}

function isWalkable(x, y) {
  const radius = 13;
  const samples = [
    { x, y },
    { x: x - radius, y: y - radius },
    { x: x + radius, y: y - radius },
    { x: x - radius, y: y + radius },
    { x: x + radius, y: y + radius },
  ];

  return samples.every((sample) => walkableAreas.some((rect) => isInsideRect(sample, rect)));
}

function setPlayerPosition() {
  player.style.left = `${(state.x / WORLD.width) * 100}%`;
  player.style.top = `${(state.y / WORLD.height) * 100}%`;
}

function normalizeVector(vector) {
  const distance = Math.hypot(vector.x, vector.y);
  if (distance <= 0) {
    return { x: 0, y: 0 };
  }

  return { x: vector.x / distance, y: vector.y / distance };
}

function getKeyboardVector() {
  const vector = { x: 0, y: 0 };

  if (state.keys.has("ArrowLeft") || state.keys.has("a")) vector.x -= 1;
  if (state.keys.has("ArrowRight") || state.keys.has("d")) vector.x += 1;
  if (state.keys.has("ArrowUp") || state.keys.has("w")) vector.y -= 1;
  if (state.keys.has("ArrowDown") || state.keys.has("s")) vector.y += 1;

  return normalizeVector(vector);
}

function tryMove(dx, dy) {
  const nextX = state.x + dx;
  const nextY = state.y + dy;

  if (isWalkable(nextX, state.y)) {
    state.x = nextX;
  }

  if (isWalkable(state.x, nextY)) {
    state.y = nextY;
  }
}

function updateNearbyMemory() {
  const nearby = memories.find((memory) => {
    const distance = Math.hypot(memory.x - state.x, memory.y - state.y);
    return distance <= memory.radius;
  });

  state.nearbyMemory = nearby ?? null;
  memories.forEach((memory) => memory.marker.classList.toggle("is-near", memory === nearby));
}

function openNearbyMemory() {
  if (!state.nearbyMemory) {
    return;
  }

  memoryDialog.hidden = false;
  memoryBackdrop.hidden = false;
  closeMemoryButton.focus();
}

function closeMemory() {
  memoryDialog.hidden = true;
  memoryBackdrop.hidden = true;
}

function enterMap() {
  if (document.body.classList.contains("landing-opening")) {
    return;
  }

  enterMapButton.textContent = "Abriendo la puerta...";
  document.body.classList.add("landing-opening");

  window.setTimeout(() => {
    document.body.classList.remove("landing-visible", "landing-opening");
    setPlayerPosition();
    updateNearbyMemory();
    document.querySelector("#mapApp").scrollIntoView({ block: "start" });
  }, 1100);
}

function gameLoop(now) {
  const delta = Math.min((now - state.lastFrame) / 1000, 0.05);
  state.lastFrame = now;

  const keyboardVector = getKeyboardVector();
  const inputVector =
    Math.hypot(state.joystickVector.x, state.joystickVector.y) > 0
      ? state.joystickVector
      : keyboardVector;

  if (inputVector.x || inputVector.y) {
    const motion = normalizeVector(inputVector);
    tryMove(motion.x * state.speed * delta, motion.y * state.speed * delta);
    setPlayerPosition();
    updateNearbyMemory();
  }

  requestAnimationFrame(gameLoop);
}

function setJoystickFromPointer(event) {
  const rect = joystick.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const maxDistance = rect.width * 0.34;
  const rawX = event.clientX - centerX;
  const rawY = event.clientY - centerY;
  const distance = Math.min(Math.hypot(rawX, rawY), maxDistance);
  const angle = Math.atan2(rawY, rawX);
  const knobX = Math.cos(angle) * distance;
  const knobY = Math.sin(angle) * distance;

  joystickKnob.style.transform = `translate(calc(-50% + ${knobX}px), calc(-50% + ${knobY}px))`;
  state.joystickVector = normalizeVector({ x: knobX, y: knobY });
}

function resetJoystick() {
  state.joystickVector = { x: 0, y: 0 };
  joystickKnob.style.transform = "translate(-50%, -50%)";
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  state.keys.add(key);

  if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(key)) {
    event.preventDefault();
  }

  if (key === "enter" || key === "e" || key === " ") {
    openNearbyMemory();
  }

  if (key === "escape" && !memoryDialog.hidden) {
    closeMemory();
  }
});

window.addEventListener("keyup", (event) => {
  state.keys.delete(event.key.toLowerCase());
});

memories.forEach((memory) => {
  memory.marker.addEventListener("click", () => {
    state.nearbyMemory = memory;
    openNearbyMemory();
  });
});

openMemoryButton.addEventListener("click", () => {
  state.nearbyMemory = memories[0];
  openNearbyMemory();
});

enterMapButton.addEventListener("click", enterMap);

closeMemoryButton.addEventListener("click", () => {
  closeMemory();
});

memoryBackdrop.addEventListener("click", closeMemory);

joystick.addEventListener("pointerdown", (event) => {
  joystick.setPointerCapture(event.pointerId);
  setJoystickFromPointer(event);
});

joystick.addEventListener("pointermove", (event) => {
  if (joystick.hasPointerCapture(event.pointerId)) {
    setJoystickFromPointer(event);
  }
});

joystick.addEventListener("pointerup", (event) => {
  joystick.releasePointerCapture(event.pointerId);
  resetJoystick();
});

joystick.addEventListener("pointercancel", resetJoystick);

mapFrame.addEventListener("click", (event) => {
  if (event.target.closest("button")) {
    return;
  }

  if (state.nearbyMemory) {
    openNearbyMemory();
  }
});

setPlayerPosition();
updateNearbyMemory();
requestAnimationFrame(gameLoop);
