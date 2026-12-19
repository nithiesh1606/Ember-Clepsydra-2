"use strict";

const canvas = document.getElementById("gameCanvas");
const context = canvas.getContext("2d");

let currentLevel = 1;
let gameState = "loading";
let waterLevel = 0;
let targetWaterLevel = 70;
let gateStatus = "closed";
let mirrorAngle = 0;
let switchStatus = "off";
let charcoalDrafts = 0;
let score = 0;
let timer = 0;

let lastFrameTime = 0;
let levelTimer = 0;
const heldKeys = new Set();
const player = {
  x: 300,
  y: 398,
  width: 34,
  height: 54,
  speed: 150,
  facing: 1,
  moving: false,
  working: false,
  workTimer: 0,
  animationTime: 0,
};

const levels = [
  {
    name: "The Cinder Gate",
    targetWaterLevel: 65,
    requiredGateStatus: "open",
    requiredMirrorAngle: 45,
    requiredSwitchStatus: "on",
    requiredCharcoalDrafts: 2,
    timeLimit: 75,
  },
  {
    name: "The Hearth Vault",
    targetWaterLevel: 82,
    requiredGateStatus: "open",
    requiredMirrorAngle: 72,
    requiredSwitchStatus: "on",
    requiredCharcoalDrafts: 3,
    timeLimit: 90,
  },
];

function initializeGame() {
  score = 0;
  currentLevel = 1;
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
  loadLevel(currentLevel);
  requestAnimationFrame(gameLoop);
}

function handleKeyDown(event) {
  const movementKey = [
    "w", "W", "a", "A", "s", "S", "d", "D",
    "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
  ].includes(event.key);
  if (movementKey) {
    event.preventDefault();
  }

  heldKeys.add(event.key.toLowerCase());

  if (event.key === "r" || event.key === "R") {
    restartGame();
    return;
  }

  if (event.key === "1") {
    loadLevel(1);
    return;
  }

  if (event.key === "2") {
    loadLevel(2);
    return;
  }

  if (gameState !== "playing") {
    return;
  }

  if (event.key === "g" || event.key === "G") {
    gateStatus = gateStatus === "open" ? "closed" : "open";
    player.workTimer = 0.8;
  }

  if (event.key === "m" || event.key === "M") {
    mirrorAngle = mirrorAngle >= 72 ? 0 : mirrorAngle + 18;
    player.workTimer = 0.8;
  }

  if (event.key === "x" || event.key === "X") {
    switchStatus = switchStatus === "on" ? "off" : "on";
    player.workTimer = 0.8;
  }

  if (event.key === "c" || event.key === "C" || event.key === "v" || event.key === "V") {
    const change = event.key.toLowerCase() === "c" ? 1 : -1;
    charcoalDrafts = Math.max(0, Math.min(3, charcoalDrafts + change));
    player.workTimer = 0.8;
  }
}

function handleKeyUp(event) {
  heldKeys.delete(event.key.toLowerCase());
}

function loadLevel(levelNumber) {
  if (levelNumber < 1 || levelNumber > levels.length) {
    return;
  }

  currentLevel = levelNumber;
  const level = levels[currentLevel - 1];

  waterLevel = 20;
  targetWaterLevel = level.targetWaterLevel;
  gateStatus = "closed";
  mirrorAngle = 0;
  switchStatus = "off";
  charcoalDrafts = 0;
  timer = level.timeLimit;
  levelTimer = level.timeLimit;
  player.x = 300;
  player.y = 398;
  player.facing = 1;
  player.moving = false;
  player.working = false;
  heldKeys.clear();
  gameState = "playing";
  lastFrameTime = 0;
}

function restartGame() {
  loadLevel(currentLevel);
  if (currentLevel === 1) {
    score = 0;
  }
}

function updatePlayer(deltaSeconds) {
  let horizontal = 0;
  let vertical = 0;

  if (heldKeys.has("a") || heldKeys.has("arrowleft")) horizontal -= 1;
  if (heldKeys.has("d") || heldKeys.has("arrowright")) horizontal += 1;
  if (heldKeys.has("w") || heldKeys.has("arrowup")) vertical -= 1;
  if (heldKeys.has("s") || heldKeys.has("arrowdown")) vertical += 1;

  if (horizontal !== 0 || vertical !== 0) {
    const length = Math.sqrt(horizontal * horizontal + vertical * vertical);
    player.x += (horizontal / length) * player.speed * deltaSeconds;
    player.y += (vertical / length) * player.speed * deltaSeconds;
    player.moving = true;
    if (horizontal !== 0) {
      player.facing = horizontal > 0 ? 1 : -1;
    }
  } else {
    player.moving = false;
  }

  player.x = Math.max(12, Math.min(canvas.width - player.width - 12, player.x));
  player.y = Math.max(330, Math.min(canvas.height - player.height - 28, player.y));
  player.animationTime += deltaSeconds;
  player.workTimer = Math.max(0, player.workTimer - deltaSeconds);
  player.working =
    player.workTimer > 0 ||
    heldKeys.has("e") ||
    heldKeys.has(" ") ||
    heldKeys.has("shift");
}

function updateGame(deltaSeconds) {
  if (gameState !== "playing") {
    return;
  }

  updatePlayer(deltaSeconds);

  timer = Math.max(0, timer - deltaSeconds);
  levelTimer = timer;

  const level = levels[currentLevel - 1];
  let waterChange = 0;

  if (gateStatus === "open") {
    waterChange += 2.4;
  }

  if (switchStatus === "on") {
    waterChange -= 0.8;
  }

  waterChange += charcoalDrafts * 0.9;
  waterLevel = Math.max(0, Math.min(100, waterLevel + waterChange * deltaSeconds));

  const isConfigured =
    gateStatus === level.requiredGateStatus &&
    mirrorAngle === level.requiredMirrorAngle &&
    switchStatus === level.requiredSwitchStatus &&
    charcoalDrafts === level.requiredCharcoalDrafts &&
    Math.abs(waterLevel - targetWaterLevel) <= 3;

  if (isConfigured) {
    score += Math.max(100, Math.round(timer * 10));
    if (currentLevel < levels.length) {
      loadLevel(currentLevel + 1);
    } else {
      gameState = "completed";
    }
  } else if (timer <= 0) {
    gameState = "failed";
  }
}

function renderGame() {
  context.clearRect(0, 0, canvas.width, canvas.height);

  const background = context.createLinearGradient(0, 0, 0, canvas.height);
  background.addColorStop(0, "#15191b");
  background.addColorStop(1, "#241713");
  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);

  drawRoom();
  drawPlayer();
  drawHud();
}

function drawRoom() {
  context.fillStyle = "#34302d";
  context.fillRect(0, 80, canvas.width, 290);

  context.strokeStyle = "#171717";
  context.lineWidth = 3;
  for (let y = 80; y < 370; y += 58) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(canvas.width, y);
    context.stroke();
  }

  context.fillStyle = "#17191a";
  context.fillRect(0, 420, canvas.width, 120);
  context.fillStyle = "#55514c";
  context.fillRect(0, 410, canvas.width, 12);

  context.fillStyle = "#151617";
  context.fillRect(385, 210, 190, 210);

  context.fillStyle = "#090909";
  context.beginPath();
  context.arc(480, 330, 72, 0, Math.PI * 2);
  context.fill();

  const glow = context.createRadialGradient(480, 330, 8, 480, 330, 80);
  glow.addColorStop(0, "#fff1a4");
  glow.addColorStop(0.25, "#f08b32");
  glow.addColorStop(0.65, "#a83b20");
  glow.addColorStop(1, "rgba(60,25,18,0)");
  context.fillStyle = glow;
  context.beginPath();
  context.arc(480, 330, 80, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#4a3428";
  context.fillRect(105, 310, 180, 110);
  context.fillStyle = "#232526";
  context.fillRect(675, 330, 120, 15);
  context.fillRect(720, 345, 30, 65);

  context.fillStyle = "#61a4ae";
  context.fillRect(55, 370, 40, 40);
  const waterHeight = (waterLevel / 100) * 38;
  context.fillStyle = "#79d6e4";
  context.fillRect(57, 408 - waterHeight, 36, waterHeight);
}

function drawPlayer() {
  const idleBob = player.moving ? 0 : Math.sin(player.animationTime * 3) * 1.5;
  const walkSwing = player.moving ? Math.sin(player.animationTime * 10) * 5 : 0;
  const workingSwing = player.working
    ? Math.sin(player.animationTime * 12) * 12
    : 0;
  const x = player.x;
  const y = player.y + idleBob;

  context.save();
  context.translate(x + player.width / 2, y + player.height / 2);
  context.scale(player.facing, 1);

  context.fillStyle = "#4a3428";
  context.beginPath();
  context.moveTo(-13, -27);
  context.lineTo(13, -27);
  context.lineTo(17, -10);
  context.lineTo(-17, -10);
  context.closePath();
  context.fill();

  context.fillStyle = "#17191a";
  context.beginPath();
  context.arc(0, -31, 12, Math.PI, 0);
  context.lineTo(12, -24);
  context.lineTo(-12, -24);
  context.closePath();
  context.fill();

  context.fillStyle = "#d7a16f";
  context.fillRect(-9, -23, 18, 10);
  context.fillStyle = "#35231b";
  context.fillRect(-9, -13, 18, 4);

  context.fillStyle = "#6f4a32";
  context.fillRect(-15, -9, 30, 24);
  context.fillStyle = "#a86f43";
  context.fillRect(-11, 13, 8, 3);
  context.fillRect(3, 13, 8, 3);

  context.fillStyle = "#202225";
  context.fillRect(-13, 15, 9, 20);
  context.fillRect(4, 15, 9, 20);
  context.fillStyle = "#5d5f61";
  context.fillRect(-15 - walkSwing, 32, 12, 5);
  context.fillRect(3 + walkSwing, 32, 12, 5);

  context.strokeStyle = "#d7a16f";
  context.lineWidth = 6;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(-14, -4);
  context.lineTo(-20 - walkSwing, 10);
  context.moveTo(14, -4);
  context.lineTo(20 + workingSwing, 8);
  context.stroke();

  if (player.working) {
    context.save();
    context.translate(21 + workingSwing, 7);
    context.rotate(workingSwing * Math.PI / 180);
    context.fillStyle = "#777a7a";
    context.fillRect(-3, -10, 6, 18);
    context.fillStyle = "#1b1c1d";
    context.fillRect(-9, -13, 18, 7);
    context.restore();
  }

  context.restore();
}

function drawHud() {
  context.fillStyle = "#f6e7c8";
  context.textAlign = "left";
  context.font = "18px Georgia";

  const level = levels[currentLevel - 1];
  context.fillText(`Level ${currentLevel}: ${level.name}`, 24, 32);
  context.fillText(`Water: ${Math.round(waterLevel)}% / ${targetWaterLevel}%`, 24, 58);
  context.fillText(`Gate: ${gateStatus}`, 24, 470);
  context.fillText(`Mirror: ${mirrorAngle}deg`, 24, 496);
  context.fillText(`Switch: ${switchStatus}`, 24, 522);

  context.textAlign = "right";
  context.fillText(`Drafts: ${charcoalDrafts}`, 936, 470);
  context.fillText(`Score: ${score}`, 936, 496);
  context.fillText(`Timer: ${Math.ceil(timer)}s`, 936, 522);
  context.textAlign = "center";

  context.font = "14px Georgia";
  context.fillStyle = "#cbb89d";
  context.fillText("WASD/Arrows move  G gate  M mirror  X switch  C/V drafts  R restart", 480, 500);

  if (gameState === "failed") {
    drawStatePanel("TIME EXPIRED", "Press R to restart");
  } else if (gameState === "completed") {
    drawStatePanel("HEARTH STABILIZED", `Final Score: ${score}`);
  }
}

function drawStatePanel(title, subtitle) {
  context.fillStyle = "rgba(10, 9, 9, 0.82)";
  context.fillRect(250, 170, 460, 180);
  context.strokeStyle = "#a66a45";
  context.lineWidth = 3;
  context.strokeRect(250, 170, 460, 180);

  context.fillStyle = "#f6e7c8";
  context.textAlign = "center";
  context.font = "32px Georgia";
  context.fillText(title, 480, 238);
  context.font = "18px Georgia";
  context.fillText(subtitle, 480, 290);
}

function gameLoop(timestamp) {
  if (!lastFrameTime) {
    lastFrameTime = timestamp;
  }

  const deltaSeconds = Math.min((timestamp - lastFrameTime) / 1000, 0.05);
  lastFrameTime = timestamp;

  updateGame(deltaSeconds);
  renderGame();
  requestAnimationFrame(gameLoop);
}

initializeGame();
