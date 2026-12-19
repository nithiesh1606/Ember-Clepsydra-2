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
  loadLevel(currentLevel);
  requestAnimationFrame(gameLoop);
}

function handleKeyDown(event) {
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
  }

  if (event.key === "m" || event.key === "M") {
    mirrorAngle = mirrorAngle >= 72 ? 0 : mirrorAngle + 18;
  }

  if (event.key === "s" || event.key === "S") {
    switchStatus = switchStatus === "on" ? "off" : "on";
  }

  if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    const change = event.key === "ArrowUp" ? 1 : -1;
    charcoalDrafts = Math.max(0, Math.min(3, charcoalDrafts + change));
  }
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
  gameState = "playing";
  lastFrameTime = 0;
}

function restartGame() {
  loadLevel(currentLevel);
  if (currentLevel === 1) {
    score = 0;
  }
}

function updateGame(deltaSeconds) {
  if (gameState !== "playing") {
    return;
  }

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
  context.fillText("G gate  M mirror  S switch  Up/Down drafts  R restart  1/2 level", 480, 500);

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
