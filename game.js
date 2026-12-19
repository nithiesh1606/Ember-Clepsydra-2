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
let mirrorPanels = [
  { x: 170, y: 258, angle: 0, displayedAngle: 0 },
  { x: 790, y: 258, angle: 0, displayedAngle: 0 },
];
let mirrorRotationCount = 0;
let mirrorPuzzleSolved = false;
let mirrorFeedback = "";
let switchLeverOffset = -1;
let switchPulse = 0;
let switchActivationTime = 0;
let charcoalDrafts = 0;
let score = 0;
let timer = 0;
let upperVesselLevel = 100;
let lowerVesselLevel = 0;
let siphonStatus = "closed";
let siphonFlowRate = 1;
let activationPulse = 0;
let audioContext = null;
let displayedUpperLevel = 100;
let displayedLowerLevel = 0;
let upperTargetLevel = 35;
let lowerTargetLevel = 65;
let upperVesselMatched = false;
let lowerVesselMatched = false;
let bothVesselsMatched = false;
let gateProgress = 0;
let gateLastTransition = "closed";
let gateHeldClosed = false;
const vesselCapacity = 100;
let flowPhase = 0;
let vesselLimitWarning = "";
let furnacePressure = 35;
let displayedPressure = 35;
let pressureTarget = 35;
let pressureValveOpen = false;
let pressureLockTimer = 0;
let pressureCriticalLimit = 85;
let hazardActive = false;
let playerHeat = 0;
let playerHealth = 100;
let hazardWarning = 0;
let hazardPulse = 0;
let draftHitCooldown = 0;
let draftZones = [];
let tutorialStep = 1;
let levelCompleted = false;
let levelCompletionTime = 0;
let levelCompletionScore = 0;
let loseReason = "";
let isMuted = false;
let ambienceOscillator = null;
let ambienceGain = null;
let dripTimer = 0;
let previousGameState = "playing";
let menuPanel = "main";
let isPaused = false;
let levelTransition = 0;
let hazardToneCooldown = 0;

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
    name: "Blacksmith Apprentice",
    targetWaterLevel: 65,
    upperTargetLevel: 35,
    lowerTargetLevel: 65,
    requiredGateStatus: "open",
    requiredMirrorAngle: 45,
    requiredSwitchStatus: "on",
    requiredCharcoalDrafts: 0,
    timeLimit: 90,
    pressureRiseRate: 5.5,
    pressureValveRelease: 14,
    hazardsActive: false,
    clepsydraBaseRate: 4.5,
    matchTolerance: 3,
  },
  {
    name: "The Burning Bellows Chamber",
    targetWaterLevel: 82,
    upperTargetLevel: 28,
    lowerTargetLevel: 72,
    requiredGateStatus: "open",
    requiredMirrorAngle: 270,
    requiredSwitchStatus: "on",
    requiredCharcoalDrafts: 2,
    timeLimit: 80,
    pressureRiseRate: 8.5,
    pressureValveRelease: 11,
    hazardsActive: true,
    clepsydraBaseRate: 7.2,
    matchTolerance: 1,
  },
];

function ensureAudioContext() {
  try {
    audioContext = audioContext || new AudioContext();
    if (audioContext.state === "suspended") {
      audioContext.resume();
    }
  } catch (error) {
    audioContext = null;
  }
  return audioContext;
}

function playTone(frequency, duration, volume = 0.04, type = "sine", endFrequency = null) {
  if (isMuted) {
    return;
  }
  const audio = ensureAudioContext();
  if (!audio) {
    return;
  }

  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const now = audio.currentTime;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  if (endFrequency !== null) {
    oscillator.frequency.linearRampToValueAtTime(endFrequency, now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain);
  gain.connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.02);
}

function playVictorySound() {
  playTone(330, 0.18, 0.05, "triangle", 440);
  window.setTimeout(() => playTone(440, 0.18, 0.05, "triangle", 554), 150);
  window.setTimeout(() => playTone(554, 0.32, 0.06, "triangle", 660), 300);
}

function playDefeatSound() {
  playTone(180, 0.35, 0.05, "sawtooth", 90);
  window.setTimeout(() => playTone(110, 0.45, 0.04, "sawtooth", 55), 240);
}

function playDripSound() {
  playTone(720 + Math.random() * 180, 0.07, 0.018, "sine", 260);
}

function startFurnaceAmbience() {
  const audio = ensureAudioContext();
  if (!audio || ambienceOscillator || isMuted) {
    return;
  }
  ambienceOscillator = audio.createOscillator();
  ambienceGain = audio.createGain();
  ambienceOscillator.type = "sawtooth";
  ambienceOscillator.frequency.value = 42;
  ambienceGain.gain.value = 0.018;
  ambienceOscillator.connect(ambienceGain);
  ambienceGain.connect(audio.destination);
  ambienceOscillator.start();
}

function stopFurnaceAmbience() {
  if (ambienceOscillator) {
    try {
      ambienceOscillator.stop();
    } catch (error) {
      // The oscillator may already be stopped.
    }
    ambienceOscillator = null;
  }
  ambienceGain = null;
}

function toggleMute() {
  isMuted = !isMuted;
  if (isMuted) {
    stopFurnaceAmbience();
  } else {
    startFurnaceAmbience();
  }
}

function initializeGame() {
  score = 0;
  currentLevel = 1;
  gameState = "main-menu";
  menuPanel = "main";
  isPaused = false;
  levelTransition = 0;
  window.addEventListener("keydown", handleKeyDown);
  window.addEventListener("keyup", handleKeyUp);
  canvas.addEventListener("click", handleCanvasClick);
  loadLevel(currentLevel);
  gameState = "main-menu";
  isPaused = false;
  levelTransition = 0;
  requestAnimationFrame(gameLoop);
}

function handleKeyDown(event) {
  if (event.repeat) {
    return;
  }

  const movementKey = [
    "w", "W", "a", "A", "s", "S", "d", "D",
    "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
  ].includes(event.key);
  if (movementKey) {
    event.preventDefault();
  }

  heldKeys.add(event.key.toLowerCase());

  if (event.key === "Escape" || event.key === "p" || event.key === "P") {
    if (isPaused) {
      isPaused = false;
    } else if (gameState === "playing") {
      isPaused = true;
    }
    return;
  }

  if (event.key === "r" || event.key === "R") {
    restartGame();
    return;
  }

  if (gameState === "failed" && (event.key === "m" || event.key === "M")) {
    openMainMenu();
    return;
  }

  if (
    gameState === "level1-complete" &&
    (event.key === "n" || event.key === "N")
  ) {
    loadLevel(2);
    return;
  }

  if (
    gameState === "level2-complete" &&
    (event.key === "r" || event.key === "R")
  ) {
    loadLevel(2);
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
    if (
      bothVesselsMatched &&
      mirrorPuzzleSolved &&
      pressureLockTimer <= 0
    ) {
      requestGateTransition(
        gateStatus === "open" || gateStatus === "opening"
          ? "close"
          : "open"
      );
    } else {
      gateStatus = "locked";
      activationPulse = 0.6;
      playMechanicalGateSound(false);
    }
    player.workTimer = 0.8;
  }

  if (event.key === "m" || event.key === "M") {
    toggleMirrorSwitch();
  }

  if (event.key === "x" || event.key === "X") {
    toggleMirrorSwitch();
  }

  if (event.key === "c" || event.key === "C" || event.key === "v" || event.key === "V") {
    const change = event.key.toLowerCase() === "c" ? 1 : -1;
    charcoalDrafts = Math.max(0, Math.min(3, charcoalDrafts + change));
    player.workTimer = 0.8;
  }

  if (event.key === "q" || event.key === "Q") {
    siphonStatus = siphonStatus === "open" ? "closed" : "open";
    player.workTimer = 0.8;
    triggerSiphonFeedback();
  }

  if (event.key === "e" || event.key === "E") {
    toggleMirrorSwitch();
  }

  if (event.key === "[" || event.key === "{") {
    setSiphonFlowRate(siphonFlowRate - 0.25);
  }

  if (event.key === "]" || event.key === "}") {
    setSiphonFlowRate(siphonFlowRate + 0.25);
  }

  if (event.key === "i" || event.key === "I") {
    pressureTarget = Math.min(100, pressureTarget + 10);
    player.workTimer = 0.8;
  }

  if (event.key === "k" || event.key === "K") {
    pressureValveOpen = !pressureValveOpen;
    pressureTarget = Math.max(0, pressureTarget - 10);
    player.workTimer = 0.8;
  }

  if (event.key === "u" || event.key === "U") {
    toggleMute();
  }
}

function handleKeyUp(event) {
  heldKeys.delete(event.key.toLowerCase());
}

function rotateMirrorPanels() {
  mirrorRotationCount += 1;
  mirrorAngle = (mirrorAngle + 45) % 360;
  for (const panel of mirrorPanels) {
    panel.angle = mirrorAngle;
  }
  activationPulse = 0.6;
  updateMirrorPuzzleFeedback();
  playTone(
    180 + mirrorRotationCount * 18,
    0.14,
    0.03,
    "triangle",
    280
  );
}

function toggleMirrorSwitch() {
  if (gameState !== "playing") {
    return;
  }

  const now = performance.now();
  if (now - switchActivationTime < 220) {
    return;
  }

  switchActivationTime = now;
  switchStatus = switchStatus === "on" ? "off" : "on";
  switchLeverOffset = switchStatus === "on" ? 1 : -1;
  switchPulse = 0.9;
  rotateMirrorPanels();
  player.workTimer = 0.8;
  playMirrorSwitchSound();
}

function updateMirrorPuzzleFeedback() {
  const level = levels[currentLevel - 1];
  mirrorPuzzleSolved =
    switchStatus === "on" &&
    mirrorAngle === level.requiredMirrorAngle;

  if (currentLevel === 2) {
    mirrorFeedback = mirrorPuzzleSolved
      ? "MIRROR CHAIN ALIGNED"
      : "MIRROR CHAIN MISALIGNED";
  } else {
    mirrorFeedback = mirrorPuzzleSolved
      ? "MIRROR ALIGNED"
      : "";
  }
}

function playMirrorSwitchSound() {
  playTone(
    switchStatus === "on" ? 280 : 180,
    0.12,
    0.035,
    "square",
    switchStatus === "on" ? 340 : 140
  );
}

function handleCanvasClick(event) {
  const bounds = canvas.getBoundingClientRect();
  const x = (event.clientX - bounds.left) * (canvas.width / bounds.width);
  const y = (event.clientY - bounds.top) * (canvas.height / bounds.height);

  if (x >= 884 && x <= 944 && y >= 10 && y <= 54) {
    toggleMute();
    return;
  }

  if (gameState === "level1-complete") {
    if (x >= 330 && x <= 450 && y >= 300 && y <= 350) {
      restartGame();
    } else if (x >= 510 && x <= 630 && y >= 300 && y <= 350) {
      loadLevel(2);
    }
    return;
  }

  if (gameState === "level2-complete") {
    if (x >= 420 && x <= 540 && y >= 300 && y <= 350) {
      loadLevel(2);
    }
    return;
  }

  if (gameState === "failed") {
    if (x >= 330 && x <= 450 && y >= 300 && y <= 350) {
      restartGame();
    } else if (x >= 510 && x <= 630 && y >= 300 && y <= 350) {
      openMainMenu();
    }
    return;
  }

  if (gameState === "main-menu") {
    if (menuPanel === "main") {
      if (x >= 390 && x <= 570 && y >= 170 && y <= 224) loadLevel(1);
      if (x >= 390 && x <= 570 && y >= 238 && y <= 292) menuPanel = "levels";
      if (x >= 390 && x <= 570 && y >= 306 && y <= 360) menuPanel = "instructions";
    } else if (menuPanel === "levels") {
      if (x >= 290 && x <= 440 && y >= 310 && y <= 354) loadLevel(1);
      if (x >= 520 && x <= 670 && y >= 310 && y <= 354) loadLevel(2);
    }

    if (x >= 270 && x <= 395 && y >= 396 && y <= 440) {
      menuPanel = "settings";
      toggleMute();
    } else if (x >= 418 && x <= 543 && y >= 396 && y <= 440) {
      menuPanel = "credits";
    } else if (x >= 566 && x <= 691 && y >= 396 && y <= 440) {
      menuPanel = menuPanel === "main" ? "levels" : "main";
    }
    return;
  }

  if (gameState === "playing") {
    if (isPaused) {
      if (x >= 390 && x <= 570 && y >= 300 && y <= 350) isPaused = false;
      if (x >= 390 && x <= 570 && y >= 360 && y <= 410) restartGame();
      if (x >= 390 && x <= 570 && y >= 420 && y <= 470) openMainMenu();
      return;
    }
    if (x >= 820 && x <= 874 && y >= 10 && y <= 54) isPaused = true;
    if (x >= 748 && x <= 812 && y >= 10 && y <= 54) restartGame();
  }

  if (gameState !== "playing") {
    return;
  }

  if (x >= 718 && x <= 764 && y >= 264 && y <= 282) {
    toggleSiphon();
  } else if (x >= 318 && x <= 360 && y >= 348 && y <= 418) {
    toggleMirrorSwitch();
  } else if (x >= 700 && x <= 728 && y >= 286 && y <= 314) {
    setSiphonFlowRate(siphonFlowRate - 0.25);
  } else if (x >= 754 && x <= 782 && y >= 286 && y <= 314) {
    setSiphonFlowRate(siphonFlowRate + 0.25);
  } else if (x >= 610 && x <= 646 && y >= 310 && y <= 338) {
    pressureTarget = Math.min(100, pressureTarget + 10);
    player.workTimer = 0.8;
  } else if (x >= 610 && x <= 646 && y >= 344 && y <= 372) {
    pressureValveOpen = !pressureValveOpen;
    pressureTarget = Math.max(0, pressureTarget - 10);
    player.workTimer = 0.8;
  }
}

function toggleSiphon() {
  siphonStatus = siphonStatus === "open" ? "closed" : "open";
  player.workTimer = 0.8;
  triggerSiphonFeedback();
}

function setSiphonFlowRate(nextRate) {
  siphonFlowRate = Math.max(0.25, Math.min(3, nextRate));
  activationPulse = 0.25;
  player.workTimer = 0.8;
}

function triggerSiphonFeedback() {
  activationPulse = 0.8;
  player.workTimer = 0.8;
  playTone(
    siphonStatus === "open" ? 220 : 150,
    0.18,
    0.05,
    "sine",
    siphonStatus === "open" ? 260 : 120
  );
}

function requestGateTransition(action) {
  if (
    action === "open" &&
    bothVesselsMatched &&
    mirrorPuzzleSolved &&
    pressureLockTimer <= 0
  ) {
    gateHeldClosed = false;
    gateStatus = "opening";
    playMechanicalGateSound(true);
  } else {
    gateHeldClosed = true;
    gateStatus = "closing";
    playMechanicalGateSound(false);
  }
  player.workTimer = 0.8;
}

function playMechanicalGateSound(opening) {
  playTone(
    opening ? 95 : 75,
    0.35,
    0.055,
    "sawtooth",
    opening ? 145 : 55
  );
}

function loadLevel(levelNumber) {
  if (levelNumber < 1 || levelNumber > levels.length) {
    return;
  }

  currentLevel = levelNumber;
  const level = levels[currentLevel - 1];
  levelTransition = 1;
  isPaused = false;

  waterLevel = 20;
  upperVesselLevel = 100;
  lowerVesselLevel = 0;
  displayedUpperLevel = 100;
  displayedLowerLevel = 0;
  siphonStatus = "closed";
  siphonFlowRate = 1;
  activationPulse = 0;
  flowPhase = 0;
  upperVesselMatched = false;
  lowerVesselMatched = false;
  bothVesselsMatched = false;
  gateProgress = 0;
  gateLastTransition = "closed";
  gateHeldClosed = false;
  levelCompleted = false;
  levelCompletionTime = 0;
  loseReason = "";
  vesselLimitWarning = "";
  mirrorPuzzleSolved = false;
  mirrorFeedback = "";
  targetWaterLevel = level.targetWaterLevel;
  upperTargetLevel = level.upperTargetLevel;
  lowerTargetLevel = level.lowerTargetLevel;
  gateStatus = "closed";
  mirrorAngle = 0;
  switchStatus = "off";
  switchLeverOffset = -1;
  switchPulse = 0;
  furnacePressure = 35;
  displayedPressure = 35;
  pressureTarget = 35;
  pressureValveOpen = false;
  pressureLockTimer = 0;
  hazardActive = level.hazardsActive;
  playerHeat = 0;
  playerHealth = 100;
  hazardWarning = 0;
  draftHitCooldown = 0;
  draftZones = levelNumber === 2
    ? [
        { x: 170, y: 350, width: 44, height: 70, baseX: 170, baseY: 350, speedX: 1.1, speedY: 0.8, phase: 0.2, radius: 22, warning: 1.2 },
        { x: 290, y: 330, width: 40, height: 82, baseX: 290, baseY: 330, speedX: 0.75, speedY: 1.4, phase: 1.4, radius: 18, warning: 1.8 },
        { x: 420, y: 320, width: 44, height: 96, baseX: 420, baseY: 320, speedX: 1.7, speedY: 0.55, phase: 2.1, radius: 26, warning: 1.4 },
        { x: 560, y: 330, width: 40, height: 82, baseX: 560, baseY: 330, speedX: 1.25, speedY: 1.1, phase: 3.2, radius: 22, warning: 2.0 },
        { x: 720, y: 350, width: 44, height: 70, baseX: 720, baseY: 350, speedX: 0.9, speedY: 1.6, phase: 4.1, radius: 20, warning: 1.6 },
      ]
    : [];
  mirrorRotationCount = 0;
  if (levelNumber === 2) {
    mirrorPanels = [
      { x: 170, y: 258, angle: 0, displayedAngle: 0 },
      { x: 790, y: 258, angle: 0, displayedAngle: 0 },
      { x: 520, y: 145, angle: 0, displayedAngle: 0 },
    ];
  } else {
    mirrorPanels = [
      { x: 170, y: 258, angle: 0, displayedAngle: 0 },
      { x: 790, y: 258, angle: 0, displayedAngle: 0 },
    ];
  }
  for (const panel of mirrorPanels) {
    panel.angle = 0;
    panel.displayedAngle = 0;
  }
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

function endLevelDefeat(reason) {
  loseReason = reason;
  gameState = "failed";
  heldKeys.clear();
  siphonStatus = "closed";
  gateStatus = "locked";
  gateProgress = 0;
  playDefeatSound();
}

function openMainMenu() {
  gameState = "main-menu";
  menuPanel = "main";
  heldKeys.clear();
  siphonStatus = "closed";
  gateStatus = "locked";
  gateProgress = 0;
}

function updatePressure(deltaSeconds) {
  const level = levels[currentLevel - 1];

  if (pressureLockTimer > 0) {
    pressureLockTimer = Math.max(0, pressureLockTimer - deltaSeconds);
  }

  if (pressureValveOpen) {
    pressureTarget = Math.max(
      0,
      pressureTarget - level.pressureValveRelease * deltaSeconds
    );
  } else if (switchStatus === "on") {
    const heatRate =
      level.pressureRiseRate * (0.75 + charcoalDrafts * 0.25);
    pressureTarget = Math.min(100, pressureTarget + heatRate * deltaSeconds);
  } else {
    pressureTarget = Math.max(30, pressureTarget - 0.8 * deltaSeconds);
  }

  const pressureSmoothing = 1 - Math.pow(0.02, deltaSeconds);
  furnacePressure +=
    (pressureTarget - furnacePressure) * pressureSmoothing;
  furnacePressure = Math.max(0, Math.min(100, furnacePressure));
  displayedPressure +=
    (furnacePressure - displayedPressure) *
    (1 - Math.pow(0.001, deltaSeconds));

  if (furnacePressure >= pressureCriticalLimit) {
    pressureLockTimer = Math.max(pressureLockTimer, 4);
  }

  switchPulse = Math.max(0, switchPulse - deltaSeconds);
  pressureValveOpen =
    pressureValveOpen && furnacePressure > 2;
}

function updateClepsydra(deltaSeconds) {
  if (siphonStatus === "open") {
    dripTimer -= deltaSeconds;
    if (dripTimer <= 0) {
      playDripSound();
      dripTimer =
        currentLevel === 2
          ? 0.28 / Math.max(0.5, siphonFlowRate)
          : 0.38 / Math.max(0.5, siphonFlowRate);
    }
    const level = levels[currentLevel - 1];
    const heatBoost = switchStatus === "on" ? 1.25 : 1;
    const draftBoost = 1 + charcoalDrafts * 0.12;
    const pressureBoost =
      furnacePressure >= pressureCriticalLimit
        ? 0.45
        : furnacePressure >= 70
          ? 1.15
          : 1;
    const level2TimingPulse =
      currentLevel === 2
        ? 1 + Math.sin(flowPhase * 0.9) * 0.18
        : 1;
    const transfer =
      level.clepsydraBaseRate *
      siphonFlowRate *
      heatBoost *
      draftBoost *
      pressureBoost *
      level2TimingPulse *
      deltaSeconds;
    const availableUpper = upperVesselLevel;
    const availableLower = vesselCapacity - lowerVesselLevel;
    const actualTransfer = Math.min(transfer, availableUpper, availableLower);

    upperVesselLevel = Math.max(0, upperVesselLevel - actualTransfer);
    lowerVesselLevel = Math.min(
      vesselCapacity,
      lowerVesselLevel + actualTransfer
    );
  }

  const smoothing = 1 - Math.pow(0.001, deltaSeconds);
  displayedUpperLevel +=
    (upperVesselLevel - displayedUpperLevel) * smoothing;
  displayedLowerLevel +=
    (lowerVesselLevel - displayedLowerLevel) * smoothing;

  waterLevel = upperVesselLevel;
  flowPhase +=
    deltaSeconds *
    (siphonStatus === "open" ? 5 * siphonFlowRate : 0);
  activationPulse = Math.max(0, activationPulse - deltaSeconds);

  const level = levels[currentLevel - 1];
  upperVesselMatched =
    Math.abs(upperVesselLevel - upperTargetLevel) <= level.matchTolerance;
  lowerVesselMatched =
    Math.abs(lowerVesselLevel - lowerTargetLevel) <= level.matchTolerance;
  bothVesselsMatched = upperVesselMatched && lowerVesselMatched;

  if (upperVesselLevel <= 8) {
    vesselLimitWarning = "VESSEL A NEAR EMPTY";
  } else if (upperVesselLevel >= 92) {
    vesselLimitWarning = "VESSEL A NEAR FULL";
  } else if (lowerVesselLevel <= 8) {
    vesselLimitWarning = "VESSEL B NEAR EMPTY";
  } else if (lowerVesselLevel >= 92) {
    vesselLimitWarning = "VESSEL B NEAR FULL";
  } else {
    vesselLimitWarning = "";
  }

  updateGate(deltaSeconds);
}

function updateGate(deltaSeconds) {
  if (pressureLockTimer > 0) {
    if (gateStatus !== "closing" && gateStatus !== "locked") {
      gateStatus = "closing";
      playMechanicalGateSound(false);
    } else if (gateProgress <= 0.001) {
      gateStatus = "locked";
    }
  }

  updateMirrorPuzzleFeedback();

  if (!bothVesselsMatched || !mirrorPuzzleSolved) {
    gateHeldClosed = false;
    if (gateStatus !== "closed" && gateStatus !== "locked" && gateStatus !== "closing") {
      gateStatus = "closing";
      playMechanicalGateSound(false);
    } else if (gateProgress <= 0.001) {
      gateStatus = "locked";
    }
  } else if (
    !gateHeldClosed &&
    mirrorPuzzleSolved &&
    bothVesselsMatched &&
    pressureLockTimer <= 0 &&
    (gateStatus === "closed" || gateStatus === "locked")
  ) {
    gateStatus = "opening";
    playMechanicalGateSound(true);
  }

  if (gateStatus === "opening") {
    gateProgress = Math.min(1, gateProgress + deltaSeconds * 0.75);
    if (gateProgress >= 1) {
      gateStatus = "open";
      gateLastTransition = "open";
    }
  } else if (gateStatus === "closing") {
    gateProgress = Math.max(0, gateProgress - deltaSeconds * 0.9);
    if (gateProgress <= 0) {
      gateStatus = bothVesselsMatched ? "closed" : "locked";
      gateLastTransition = "closed";
    }
  } else if (gateStatus === "closed" || gateStatus === "locked") {
    gateProgress = Math.max(0, gateProgress - deltaSeconds * 0.9);
  }
}

function rectanglesOverlap(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function getSolidCollisionAreas() {
  const areas = [
    { x: 42, y: 330, width: 34, height: 70, name: "wall-support" },
    { x: 884, y: 330, width: 34, height: 70, name: "wall-support" },
    { x: 136, y: 286, width: 164, height: 150, name: "bellows" },
    { x: 358, y: 188, width: 244, height: 238, name: "furnace" },
    { x: 688, y: 132, width: 94, height: 282, name: "clepsydra" },
    { x: 50, y: 342, width: 64, height: 74, name: "water-container" },
    { x: 620, y: 344, width: 58, height: 74, name: "water-container" },
  ];

  if (gateStatus !== "open" && gateProgress < 0.98) {
    areas.push({
      x: 326,
      y: 330,
      width: 308,
      height: 96,
      name: "locked-gate",
    });
  }

  return areas;
}

function collidesWithSolidArea(character) {
  const characterBounds = {
    x: character.x,
    y: character.y,
    width: character.width,
    height: character.height,
  };

  return getSolidCollisionAreas().some((area) =>
    rectanglesOverlap(characterBounds, area)
  );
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
    const oldX = player.x;
    const oldY = player.y;
    player.x += (horizontal / length) * player.speed * deltaSeconds;
    if (collidesWithSolidArea(player)) {
      player.x = oldX;
    }

    player.y += (vertical / length) * player.speed * deltaSeconds;
    if (collidesWithSolidArea(player)) {
      player.y = oldY;
    }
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

function updateMirrors(deltaSeconds) {
  for (const panel of mirrorPanels) {
    let difference = panel.angle - panel.displayedAngle;
    while (difference > 180) difference -= 360;
    while (difference < -180) difference += 360;
    panel.displayedAngle =
      (panel.displayedAngle + difference * Math.min(1, deltaSeconds * 6) + 360) % 360;
  }
}

function updateLevelOneTutorial() {
  if (currentLevel !== 1) {
    tutorialStep = 0;
    return;
  }

  if (tutorialStep === 1 && switchStatus === "on") {
    tutorialStep = 2;
  } else if (tutorialStep === 2 && siphonStatus === "open") {
    tutorialStep = 3;
  } else if (tutorialStep === 3 && bothVesselsMatched) {
    tutorialStep = 4;
  } else if (
    tutorialStep === 4 &&
    (gateStatus === "open" || gateStatus === "opening")
  ) {
    tutorialStep = 5;
  }
}

function playerTouchesHazardZone(zone) {
  return (
    player.x < zone.x + zone.width &&
    player.x + player.width > zone.x &&
    player.y < zone.y + zone.height &&
    player.y + player.height > zone.y
  );
}

function updateDraftHazards(deltaSeconds) {
  hazardPulse += deltaSeconds;
  hazardWarning = Math.max(0, hazardWarning - deltaSeconds);
  draftHitCooldown = Math.max(0, draftHitCooldown - deltaSeconds);
  hazardToneCooldown = Math.max(0, hazardToneCooldown - deltaSeconds);

  if (!hazardActive) {
    playerHeat = Math.max(0, playerHeat - 24 * deltaSeconds);
    playerHealth = Math.min(100, playerHealth + 4 * deltaSeconds);
    return;
  }

  let touching = false;
  for (const zone of draftZones) {
    zone.x =
      zone.baseX +
      Math.sin(hazardPulse * zone.speedX + zone.phase) * zone.radius;
    zone.y =
      zone.baseY +
      Math.cos(hazardPulse * zone.speedY + zone.phase) * 18;

    const warningCycle =
      (hazardPulse + zone.phase) % (zone.warning + 2.4);
    zone.active = warningCycle >= zone.warning;
    if (zone.active && playerTouchesHazardZone(zone)) {
      touching = true;
    }
    if (
      !zone.active &&
      warningCycle > zone.warning - 0.15 &&
      hazardToneCooldown <= 0
    ) {
      playTone(90, 0.04, 0.012, "square", 65);
      hazardToneCooldown = 0.8;
    }
  }

  if (touching && draftHitCooldown <= 0) {
    playerHeat = Math.min(100, playerHeat + 38 * deltaSeconds);
    playerHealth = Math.max(0, playerHealth - 16);
    hazardWarning = 0.8;
    draftHitCooldown = 1.2;
    player.x = 300;
    player.y = 398;
    player.workTimer = 0.8;
  } else {
    playerHeat = Math.max(0, playerHeat - 18 * deltaSeconds);
    playerHealth = Math.min(100, playerHealth + 3 * deltaSeconds);
  }

  if (playerHeat >= 100 || playerHealth <= 0) {
    endLevelDefeat(
      playerHeat >= 100 ? "Heat exposure reached critical" : "Player health reached zero"
    );
  }
}

function updateGame(deltaSeconds) {
  if (levelTransition > 0) {
    levelTransition = Math.max(0, levelTransition - deltaSeconds);
  }
  if (isPaused) {
    stopFurnaceAmbience();
    return;
  }
  if (
    gameState !== "playing" ||
    gameState === "failed" ||
    gameState === "main-menu"
  ) {
    stopFurnaceAmbience();
    return;
  }

  startFurnaceAmbience();

  updatePlayer(deltaSeconds);
  updateMirrors(deltaSeconds);
  updatePressure(deltaSeconds);
  updateClepsydra(deltaSeconds);
  updateDraftHazards(deltaSeconds);
  updateLevelOneTutorial();

  timer = Math.max(0, timer - deltaSeconds);
  levelTimer = timer;

  const level = levels[currentLevel - 1];

  const isConfigured =
    gateStatus === level.requiredGateStatus &&
    mirrorAngle === level.requiredMirrorAngle &&
    switchStatus === level.requiredSwitchStatus &&
    charcoalDrafts === level.requiredCharcoalDrafts &&
    bothVesselsMatched &&
    mirrorPuzzleSolved;

  if (isConfigured) {
    if (!levelCompleted) {
      levelCompletionTime = level.timeLimit - timer;
      levelCompletionScore =
        score +
        Math.max(100, Math.round(timer * 10)) +
        Math.round(playerHealth * 5);
      score = levelCompletionScore;
      levelCompleted = true;
      gameState =
        currentLevel === 1
          ? "level1-complete"
          : "level2-complete";
      playVictorySound();
    }
  } else if (timer <= 0) {
    endLevelDefeat("The level timer expired");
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
  if (currentLevel === 1) {
    drawLevelOneTutorial();
  }
  drawPlayer();
  drawHud();
  drawLevelTransition();
  drawObjectiveNotification();
  drawPauseOverlay();
}

function drawRoom() {
  drawStoneWall();
  drawWoodenSupports();
  drawMetalPipes();
  drawLargeFurnace();
  drawPressureGauge();
  drawDraftHazards();
  drawMirrorPanels();
  drawBellowsMachinery();
  drawClepsydra();
  drawWaterContainers();
  drawGateStructure();
  drawStoneFloor();
}

function drawStoneWall() {
  context.fillStyle = "#34302d";
  context.fillRect(0, 72, canvas.width, 300);

  context.strokeStyle = "#171717";
  context.lineWidth = 3;
  for (let y = 82; y < 370; y += 58) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(canvas.width, y);
    context.stroke();

    const offset = ((y - 82) / 58) % 2 === 0 ? 0 : 74;
    for (let x = offset; x < canvas.width; x += 148) {
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x, y + 58);
      context.stroke();
    }
  }

  context.fillStyle = "#151617";
  context.fillRect(0, 48, canvas.width, 24);
  context.fillStyle = "#4a4038";
  context.fillRect(0, 48, canvas.width, 6);
}

function drawWoodenSupports() {
  context.fillStyle = "#543722";
  context.fillRect(42, 70, 34, 300);
  context.fillRect(884, 70, 34, 300);
  context.fillStyle = "#2d2118";
  context.fillRect(36, 92, 46, 18);
  context.fillRect(878, 92, 46, 18);

  context.strokeStyle = "#725137";
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(76, 110);
  context.lineTo(150, 370);
  context.moveTo(884, 110);
  context.lineTo(810, 370);
  context.stroke();
}

function drawMetalPipes() {
  context.strokeStyle = "#17191a";
  context.lineWidth = 18;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(118, 72);
  context.lineTo(118, 205);
  context.quadraticCurveTo(118, 228, 141, 228);
  context.lineTo(330, 228);
  context.moveTo(842, 72);
  context.lineTo(842, 205);
  context.quadraticCurveTo(842, 228, 819, 228);
  context.lineTo(630, 228);
  context.stroke();

  context.strokeStyle = "#686967";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(118, 72);
  context.lineTo(118, 205);
  context.quadraticCurveTo(118, 220, 141, 220);
  context.lineTo(330, 220);
  context.moveTo(842, 72);
  context.lineTo(842, 205);
  context.quadraticCurveTo(842, 220, 819, 220);
  context.lineTo(630, 220);
  context.stroke();

  context.fillStyle = "#777977";
  for (let y = 105; y < 205; y += 38) {
    context.fillRect(108, y, 20, 8);
    context.fillRect(832, y, 20, 8);
  }

  if (currentLevel === 2) {
    context.strokeStyle = "#17191a";
    context.lineWidth = 14;
    context.beginPath();
    context.moveTo(118, 180);
    context.lineTo(238, 180);
    context.quadraticCurveTo(258, 180, 258, 200);
    context.lineTo(258, 280);
    context.moveTo(842, 180);
    context.lineTo(722, 180);
    context.quadraticCurveTo(702, 180, 702, 200);
    context.lineTo(702, 280);
    context.stroke();

    context.strokeStyle = "#77726c";
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(118, 176);
    context.lineTo(238, 176);
    context.quadraticCurveTo(252, 176, 252, 200);
    context.lineTo(252, 280);
    context.moveTo(842, 176);
    context.lineTo(722, 176);
    context.quadraticCurveTo(708, 176, 708, 200);
    context.lineTo(708, 280);
    context.stroke();

    context.fillStyle = "#777977";
    context.fillRect(248, 218, 20, 8);
    context.fillRect(698, 218, 20, 8);
  }
}

function drawLargeFurnace() {
  context.fillStyle = "#17191a";
  context.fillRect(372, 188, 216, 220);
  context.fillStyle = "#4a4b49";
  context.fillRect(358, 174, 244, 34);
  context.fillRect(358, 398, 244, 28);

  context.strokeStyle = "#77726c";
  context.lineWidth = 7;
  context.beginPath();
  context.moveTo(376, 220);
  context.lineTo(376, 397);
  context.moveTo(584, 220);
  context.lineTo(584, 397);
  context.stroke();

  context.fillStyle = "#090909";
  context.beginPath();
  context.arc(480, 332, 92, 0, Math.PI * 2);
  context.fill();

  const glow = context.createRadialGradient(480, 332, 8, 480, 332, 96);
  glow.addColorStop(0, "#fff1a4");
  glow.addColorStop(0.22, "#f08b32");
  glow.addColorStop(0.62, "#a83b20");
  glow.addColorStop(1, "rgba(60,25,18,0)");
  context.fillStyle = glow;
  context.beginPath();
  context.arc(
    480,
    332,
    96 + Math.sin(player.animationTime * 4) * 4,
    0,
    Math.PI * 2
  );
  context.fill();

  context.fillStyle = "#17191a";
  context.fillRect(420, 406, 120, 28);
  context.fillStyle = "#77726c";
  context.fillRect(408, 398, 144, 10);
}

function drawDraftHazards() {
  for (let ember = 0; ember < 14; ember += 1) {
    const phase = (hazardPulse * (0.8 + ember % 4 * 0.15) + ember * 0.31) % 1;
    const side = ember % 2 === 0 ? -1 : 1;
    const x = 480 + side * (90 + ember % 5 * 18);
    const y = 410 - phase * 95;
    const radius = 2 + (ember % 3);
    context.fillStyle =
      ember % 3 === 0
        ? "rgba(255, 188, 91, 0.95)"
        : "rgba(230, 74, 42, 0.85)";
    context.beginPath();
    context.arc(
      x + Math.sin(phase * Math.PI * 2 + ember) * 8,
      y,
      radius,
      0,
      Math.PI * 2
    );
    context.fill();
  }

  if (!hazardActive) {
    context.fillStyle = "#7e7e78";
    context.font = "bold 12px Georgia";
    context.textAlign = "center";
    context.fillText("DRAFTS INACTIVE", 480, 388);
    return;
  }

  for (const zone of draftZones) {
    const warningCycle =
      (hazardPulse + zone.phase) % (zone.warning + 2.4);
    zone.active = warningCycle >= zone.warning;

    context.save();
    if (zone.active) {
      context.globalAlpha =
        0.42 + Math.sin(hazardPulse * 9) * 0.12;
      context.fillStyle = "#d95a45";
      context.fillRect(zone.x, zone.y, zone.width, zone.height);
    } else {
      context.globalAlpha =
        0.35 + Math.sin(hazardPulse * 12) * 0.18;
      context.fillStyle = "#f4c95d";
      context.fillRect(zone.x, zone.y, zone.width, zone.height);
    }
    context.restore();

    context.save();
    context.globalAlpha =
      zone.active ? 0.75 : 0.32;
    context.fillStyle = zone.active ? "#ef8a3d" : "#f4c95d";
    for (let band = 0; band < 4; band += 1) {
      const bandY =
        zone.y +
        ((hazardPulse * 38 + band * 22) % zone.height);
      context.beginPath();
      context.moveTo(zone.x + 6, bandY);
      context.quadraticCurveTo(
        zone.x + zone.width / 2,
        bandY - 14 + Math.sin(hazardPulse * 5) * 5,
        zone.x + zone.width - 6,
        bandY
      );
      context.lineTo(zone.x + zone.width - 6, bandY + 8);
      context.quadraticCurveTo(
        zone.x + zone.width / 2,
        bandY - 6,
        zone.x + 6,
        bandY + 8
      );
      context.closePath();
      context.fill();
    }
    context.restore();

    context.strokeStyle =
      zone.active ? "#ff5a45" : "#ffcf65";
    context.lineWidth = 3;
    context.setLineDash([8, 6]);
    context.strokeRect(zone.x, zone.y, zone.width, zone.height);
    context.setLineDash([]);
  }

  context.fillStyle = hazardWarning > 0 ? "#f4a38d" : "#e8bd6a";
  context.font = "bold 13px Georgia";
  context.textAlign = "center";
  context.fillText(
    hazardWarning > 0
      ? "WARNING: HOT DRAFT - MOVE!"
      : "LEVEL 2 HOT DRAFT ZONES",
    480,
    300
  );
}

function drawPressureGauge() {
  const centerX = 628;
  const centerY = 245;
  const radius = 48;

  context.fillStyle = "#17191a";
  context.beginPath();
  context.arc(centerX, centerY, radius + 8, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = "#777a78";
  context.lineWidth = 5;
  context.beginPath();
  context.arc(centerX, centerY, radius, Math.PI * 0.75, Math.PI * 2.25);
  context.stroke();

  const pressureColor =
    displayedPressure >= pressureCriticalLimit
      ? "#d95a45"
      : displayedPressure >= 70
        ? "#e7ba4e"
        : "#63c68b";
  context.strokeStyle = pressureColor;
  context.lineWidth = 8;
  context.beginPath();
  context.arc(
    centerX,
    centerY,
    radius - 5,
    Math.PI * 0.75,
    Math.PI * (0.75 + 1.5 * Math.min(100, displayedPressure) / 100)
  );
  context.stroke();

  context.fillStyle = "#cbd1c8";
  context.textAlign = "center";
  context.font = "bold 13px Georgia";
  context.fillText("FURNACE PSI", centerX, centerY - radius - 13);
  context.font = "bold 20px Georgia";
  context.fillText(`${Math.round(displayedPressure)}`, centerX, centerY + 8);
  context.font = "11px Georgia";
  context.fillText("0", centerX - 38, centerY + 32);
  context.fillText("100", centerX + 38, centerY + 32);

  const needleAngle =
    Math.PI * 0.75 +
    Math.PI * 1.5 * Math.min(100, displayedPressure) / 100;
  context.save();
  context.translate(centerX, centerY);
  context.rotate(needleAngle);
  context.strokeStyle = pressureColor;
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(-2, 0);
  context.lineTo(radius - 10, 0);
  context.stroke();
  context.restore();

  context.fillStyle = pressureColor;
  context.beginPath();
  context.arc(centerX, centerY, 7, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#303334";
  context.fillRect(610, 310, 36, 28);
  context.fillStyle = "#c7b58d";
  context.font = "bold 17px Georgia";
  context.fillText("+", 628, 330);

  context.fillStyle = pressureValveOpen ? "#d95a45" : "#303334";
  context.fillRect(610, 344, 36, 28);
  context.fillStyle = "#c7b58d";
  context.font = "bold 11px Georgia";
  context.fillText("VALVE", 628, 362);

  context.strokeStyle = pressureValveOpen ? "#f09a67" : "#777a78";
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(628, 382);
  context.lineTo(628, 392);
  context.lineTo(pressureValveOpen ? 642 : 614, 392);
  context.stroke();

  context.fillStyle = "#c7b58d";
  context.font = "11px Georgia";
  context.fillText(
    pressureValveOpen ? "RELEASE OPEN" : "VALVE CLOSED",
    628,
    408
  );

  if (pressureLockTimer > 0) {
    context.fillStyle = "rgba(217,90,69,0.18)";
    context.fillRect(592, 170, 72, 36);
    context.fillStyle = "#f4a38d";
    context.font = "bold 11px Georgia";
    context.fillText("GATE LOCK", 628, 192);
  }
}

function drawMirrorPanels() {
  for (const panel of mirrorPanels) {
    context.save();
    context.translate(panel.x, panel.y);
    context.rotate(panel.displayedAngle * Math.PI / 180);

    context.fillStyle = "#242729";
    context.fillRect(-38, -10, 76, 20);
    context.fillStyle = switchStatus === "on" ? "#d9f2ef" : "#8d9795";
    context.fillRect(-34, -7, 68, 14);
    context.fillStyle = "#ffffff";
    context.fillRect(-28, -5, 56, 3);
    context.strokeStyle = "#9b7652";
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(-38, 10);
    context.lineTo(-38, 30);
    context.moveTo(38, 10);
    context.lineTo(38, 30);
    context.stroke();
    context.restore();
  }

  if (switchStatus === "on") {
    const energyAlpha = 0.28 + Math.sin(player.animationTime * 5) * 0.08;
    context.save();
    context.strokeStyle = `rgba(255, 188, 91, ${energyAlpha})`;
    context.fillStyle = `rgba(255, 188, 91, ${energyAlpha * 0.45})`;
    context.lineWidth = 5;
    context.setLineDash([12, 8]);

    context.beginPath();
    context.moveTo(480, 332);
    context.lineTo(mirrorPanels[0].x, mirrorPanels[0].y);
    context.lineTo(480, 332);
    context.lineTo(mirrorPanels[1].x, mirrorPanels[1].y);
    context.lineTo(480, 332);
    context.stroke();
    context.setLineDash([]);

    for (const panel of mirrorPanels) {
      const distanceAngle =
        (panel.displayedAngle * Math.PI) / 180;
      context.beginPath();
      context.moveTo(panel.x, panel.y);
      context.lineTo(
        panel.x + Math.cos(distanceAngle) * 110,
        panel.y + Math.sin(distanceAngle) * 110
      );
      context.stroke();
    }

    if (currentLevel === 2 && mirrorPanels.length >= 3) {
      context.strokeStyle = mirrorPuzzleSolved
        ? "rgba(184,240,200,0.9)"
        : "rgba(255,177,74,0.65)";
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(mirrorPanels[0].x, mirrorPanels[0].y);
      context.quadraticCurveTo(
        mirrorPanels[2].x,
        205,
        mirrorPanels[2].x,
        mirrorPanels[2].y
      );
      context.lineTo(mirrorPanels[1].x, mirrorPanels[1].y);
      context.stroke();
    }
    context.restore();
  }

  context.fillStyle = "#b18b5d";
  context.font = "bold 12px Georgia";
  context.textAlign = "center";
  context.fillText(`MIRRORS ${mirrorAngle}deg`, 480, 278);

  if (currentLevel === 2 && mirrorFeedback !== "") {
    context.fillStyle = mirrorPuzzleSolved
      ? "rgba(23,63,49,0.94)"
      : "rgba(93,55,38,0.94)";
    context.fillRect(390, 292, 180, 24);
    context.strokeStyle = mirrorPuzzleSolved ? "#b8f0c8" : "#e8bd6a";
    context.lineWidth = 2;
    context.strokeRect(390.5, 292.5, 179, 23);
    context.fillStyle = mirrorPuzzleSolved ? "#d7f7df" : "#f4c95d";
    context.font = "bold 11px Georgia";
    context.fillText(mirrorFeedback, 480, 308);
  }
}

function drawBellowsMachinery() {
  context.fillStyle = "#17191a";
  context.fillRect(168, 292, 130, 22);
  context.fillStyle = "#603927";
  context.beginPath();
  context.moveTo(150, 286);
  context.lineTo(286, 286);
  context.lineTo(300, 328);
  context.lineTo(136, 328);
  context.closePath();
  context.fill();

  context.fillStyle = "#82543a";
  context.beginPath();
  context.moveTo(136, 328);
  context.lineTo(300, 328);
  context.lineTo(282, 350);
  context.lineTo(154, 350);
  context.closePath();
  context.fill();

  context.strokeStyle = "#252628";
  context.lineWidth = 10;
  context.beginPath();
  context.moveTo(300, 307);
  context.lineTo(372, 307);
  context.stroke();

  context.fillStyle = "#242526";
  context.fillRect(154, 350, 12, 74);
  context.fillRect(270, 350, 12, 74);
  context.fillStyle = "#777977";
  context.fillRect(142, 424, 42, 12);
  context.fillRect(252, 424, 42, 12);

  context.fillStyle = "#b18b5d";
  context.font = "bold 12px Georgia";
  context.textAlign = "center";
  context.fillText("BELLOWS", 218, 342);

  context.fillStyle = "#202225";
  context.fillRect(318, 348, 42, 70);
  context.fillStyle = switchStatus === "on" ? "#7fc3b8" : "#5b4e43";
  context.beginPath();
  context.arc(339, 367, 9, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle =
    switchStatus === "on" ? "#b8f0c8" : "#b18b5d";
  context.lineWidth = 4;
  context.beginPath();
  context.moveTo(339, 367);
  context.lineTo(
    339 + switchLeverOffset * 11,
    354 + (switchStatus === "on" ? 2 : 20)
  );
  context.stroke();
  if (switchPulse > 0) {
    context.strokeStyle = `rgba(127,195,184,${switchPulse})`;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(339, 367, 16 + (0.9 - switchPulse) * 18, 0, Math.PI * 2);
    context.stroke();
  }
  context.fillStyle = "#b18b5d";
  context.fillText("SWITCH", 339, 400);

  context.fillStyle = "#202225";
  context.fillRect(625, 348, 78, 70);
  context.fillStyle = "#7a5a3d";
  for (let draft = 0; draft < 3; draft += 1) {
    context.fillStyle = draft < charcoalDrafts ? "#e8a34b" : "#4d4035";
    context.beginPath();
    context.arc(638 + draft * 22, 368, 7, 0, Math.PI * 2);
    context.fill();
  }
  context.fillStyle = "#b18b5d";
  context.fillText("DRAFTS", 664, 400);
}

function drawClepsydra() {
  if (vesselLimitWarning !== "") {
    context.fillStyle = "rgba(217,90,69,0.92)";
    context.fillRect(666, 98, 150, 28);
    context.strokeStyle = "#ffb14a";
    context.lineWidth = 2;
    context.strokeRect(666.5, 98.5, 149, 27);
    context.fillStyle = "#fff0d0";
    context.font = "bold 10px Georgia";
    context.textAlign = "center";
    context.fillText(vesselLimitWarning, 741, 116);
  } else if (bothVesselsMatched) {
    context.fillStyle = "#173f31";
    context.fillRect(666, 98, 150, 28);
    context.strokeStyle = "#b8f0c8";
    context.lineWidth = 2;
    context.strokeRect(666.5, 98.5, 149, 27);
    context.fillStyle = "#d7f7df";
    context.font = "bold 13px Georgia";
    context.textAlign = "center";
    context.fillText("VESSELS MATCHED", 741, 117);
  }

  drawVesselNode(
    700,
    132,
    82,
    112,
    displayedUpperLevel,
    upperTargetLevel,
    upperVesselMatched,
    "UPPER"
  );
  drawVesselNode(
    700,
    302,
    82,
    112,
    displayedLowerLevel,
    lowerTargetLevel,
    lowerVesselMatched,
    "LOWER"
  );

  context.strokeStyle = "#555e61";
  context.lineWidth = 12;
  context.beginPath();
  context.moveTo(741, 244);
  context.quadraticCurveTo(820, 278, 741, 302);
  context.stroke();

  context.strokeStyle = "#9dc7cb";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(741, 244);
  context.quadraticCurveTo(820, 278, 741, 302);
  context.stroke();

  context.fillStyle = siphonStatus === "open" ? "#7fc3b8" : "#5b4e43";
  context.fillRect(718, 264, 46, 18);
  context.fillStyle = "#d7c29a";
  context.font = "bold 11px Georgia";
  context.textAlign = "center";
  context.fillText(siphonStatus === "open" ? "Q  FLOW" : "Q  DRIP", 741, 277);

  context.fillStyle = "#303334";
  context.fillRect(700, 286, 28, 28);
  context.fillRect(754, 286, 28, 28);
  context.fillStyle = "#c7b58d";
  context.font = "bold 20px Georgia";
  context.fillText("-", 714, 307);
  context.fillText("+", 768, 307);

  if (activationPulse > 0) {
    context.strokeStyle = siphonStatus === "open"
      ? `rgba(127, 195, 184, ${activationPulse})`
      : `rgba(223, 178, 112, ${activationPulse})`;
    context.lineWidth = 4;
    context.beginPath();
    context.arc(741, 273, 30 + (0.8 - activationPulse) * 18, 0, Math.PI * 2);
    context.stroke();
  }

  drawFlowAnimation();
}

function drawVesselNode(x, y, width, height, level, targetLevel, matched, label) {
  context.fillStyle = matched ? "#8dc9a4" : "#202325";
  context.fillRect(x - 6, y - 6, width + 12, height + 12);
  if (matched) {
    context.strokeStyle = "#b8f0c8";
    context.lineWidth = 4;
    context.strokeRect(x - 9, y - 9, width + 18, height + 18);
  }
  context.fillStyle = "#5d6868";
  context.fillRect(x, y, width, height);

  context.fillStyle = "#11181a";
  context.fillRect(x + 8, y + 8, width - 16, height - 16);

  const clampedLevel = Math.max(0, Math.min(vesselCapacity, level));
  const waterHeight = ((height - 16) * clampedLevel) / vesselCapacity;
  context.fillStyle = "#68bdc8";
  context.fillRect(
    x + 8,
    y + height - 8 - waterHeight,
    width - 16,
    waterHeight
  );

  context.fillStyle = "#9ce0df";
  context.fillRect(
    x + 8,
    y + height - 10 - waterHeight,
    width - 16,
    3
  );

  context.fillStyle = "#c7b58d";
  context.font = "bold 12px Georgia";
  context.textAlign = "center";
  context.fillText(label, x + width / 2, y - 12);

  context.textAlign = "right";
  context.font = "12px Georgia";
  context.fillStyle = "#f0dfb7";
  context.fillText(`${Math.round(clampedLevel)}%`, x + width - 4, y + 18);

  const targetY =
    y + height - 8 - ((height - 16) * targetLevel) / vesselCapacity;
  context.strokeStyle = matched ? "#b8f0c8" : "#e8bd6a";
  context.lineWidth = matched ? 3 : 2;
  context.setLineDash([5, 4]);
  context.beginPath();
  context.moveTo(x + 4, targetY);
  context.lineTo(x + width - 4, targetY);
  context.stroke();
  context.setLineDash([]);

  context.textAlign = "left";
  context.font = "bold 10px Georgia";
  context.fillStyle = matched ? "#b8f0c8" : "#e8bd6a";
  context.fillText(`TARGET ${targetLevel}%`, x + 4, y + height - 2);

  context.fillStyle = "#1a1c1d";
  context.fillRect(x - 12, y + 2, 5, height - 4);
  context.fillRect(x + width + 7, y + 2, 5, height - 4);

  context.strokeStyle = "#a0a49e";
  context.lineWidth = 2;
  for (let mark = 25; mark < 100; mark += 25) {
    const markerY = y + height - 8 - ((height - 16) * mark) / vesselCapacity;
    context.beginPath();
    context.moveTo(x - 8, markerY);
    context.lineTo(x - 3, markerY);
    context.moveTo(x + width + 3, markerY);
    context.lineTo(x + width + 8, markerY);
    context.stroke();
  }
}

function drawFlowAnimation() {
  if (siphonStatus !== "open" || upperVesselLevel <= 0 || lowerVesselLevel >= vesselCapacity) {
    return;
  }

  context.fillStyle = "#9ce0df";
  for (let droplet = 0; droplet < 5; droplet += 1) {
    const progress = (flowPhase + droplet * 0.24) % 1;
    const x = 741 + Math.sin(progress * Math.PI) * 38;
    const y = 244 + progress * 58;
    context.beginPath();
    context.arc(x, y, 3 + Math.sin(progress * Math.PI) * 2, 0, Math.PI * 2);
    context.fill();
  }

  context.fillStyle = "rgba(156, 224, 223, 0.28)";
  context.beginPath();
  context.arc(741, 298, 18 + Math.sin(flowPhase * 8) * 4, 0, Math.PI * 2);
  context.fill();
}

function drawWaterContainers() {
  const containers = [
    { x: 55, y: 350, width: 54 },
    { x: 625, y: 352, width: 48 },
  ];

  for (const container of containers) {
    context.fillStyle = "#303233";
    context.fillRect(container.x - 5, container.y - 8, container.width + 10, 66);
    context.fillStyle = "#626d6b";
    context.fillRect(container.x, container.y, container.width, 58);
    context.fillStyle = "#61a4ae";
    context.fillRect(container.x + 5, container.y + 12, container.width - 10, 41);

    const fillHeight = (waterLevel / 100) * 36;
    context.fillStyle = "#79d6e4";
    context.fillRect(
      container.x + 5,
      container.y + 48 - fillHeight,
      container.width - 10,
      fillHeight
    );
  }
}

function drawGateStructure() {
  context.fillStyle = "#141516";
  context.fillRect(300, 110, 360, 18);
  context.fillStyle = "#595a58";
  context.fillRect(300, 128, 360, 8);

  context.strokeStyle = "#343637";
  context.lineWidth = 10;
  for (let x = 326; x <= 634; x += 44) {
    context.beginPath();
    context.moveTo(x, 136);
    context.lineTo(x, 188);
    context.stroke();
  }

  context.fillStyle =
    gateStatus === "open" || gateStatus === "opening"
      ? "#7e7e78"
      : gateStatus === "closing"
        ? "#5d5f60"
        : "#3d3f40";
  const gateHeight = 52 * (1 - gateProgress);
  const gateY = 136 + gateProgress * 34;
  context.fillRect(326, gateY, 308, gateHeight);
  context.fillStyle = "#9b9b92";
  context.fillRect(326, 136, 308, 5);

  context.fillStyle = "#b18b5d";
  context.font = "bold 12px Georgia";
  context.textAlign = "center";
  context.fillText(`GATE: ${gateStatus.toUpperCase()}`, 480, 166);

  if (currentLevel === 2) {
    context.fillStyle = "#17191a";
    context.beginPath();
    context.arc(300, 132, 20, 0, Math.PI * 2);
    context.arc(660, 132, 20, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = "#b18b5d";
    context.lineWidth = 4;
    context.beginPath();
    context.arc(300, 132, 12, 0, Math.PI * 2);
    context.arc(660, 132, 12, 0, Math.PI * 2);
    context.stroke();
  }

  context.fillStyle = bothVesselsMatched ? "#b8f0c8" : "#cf9a72";
  context.font = "bold 11px Georgia";
  context.fillText(
    bothVesselsMatched ? "GATE RELEASE READY" : "GATE LOCKED",
    480,
    182
  );
}

function drawStoneFloor() {
  context.fillStyle = "#17191a";
  context.fillRect(0, 420, canvas.width, 120);
  context.fillStyle = "#55514c";
  context.fillRect(0, 410, canvas.width, 12);

  context.strokeStyle = "#282a2b";
  context.lineWidth = 3;
  for (let y = 438; y < 540; y += 34) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(canvas.width, y);
    context.stroke();
  }
  for (let x = 42; x < canvas.width; x += 84) {
    context.beginPath();
    context.moveTo(x, 420);
    context.lineTo(x - 28, 540);
    context.stroke();
  }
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

function drawLevelOneTutorial() {
  if (tutorialStep <= 0 || tutorialStep >= 6) {
    return;
  }

  const steps = [
    "",
    "1. Toggle the switch with E or X",
    "2. Start the water-drip with Q",
    "3. Set Vessel A to 35% and B to 65%",
    "4. Match both targets, then press G",
    "5. Apprentice trial complete",
  ];
  const titles = [
    "",
    "APPRENTICE TUTORIAL",
    "WATER CONTROL",
    "MATCH THE VESSELS",
    "OPEN THE GATE",
    "GATE RELEASED",
  ];

  context.fillStyle = "rgba(23,25,26,0.94)";
  context.fillRect(16, 70, 260, 76);
  context.strokeStyle =
    tutorialStep === 5 ? "#63c68b" : "#a66a45";
  context.lineWidth = 2;
  context.strokeRect(16.5, 70.5, 259, 75);
  context.fillStyle = "#6f7271";
  context.fillRect(16, 70, 4, 76);

  context.fillStyle = "#b18b5d";
  context.textAlign = "left";
  context.font = "bold 10px Georgia";
  context.fillText(titles[tutorialStep], 30, 88);
  context.fillStyle = "#f6e7c8";
  context.font = "bold 12px Georgia";
  context.fillText(steps[tutorialStep], 30, 112);

  context.fillStyle = "#55514c";
  for (let dot = 1; dot <= 4; dot += 1) {
    context.beginPath();
    context.arc(30 + dot * 18, 132, 4, 0, Math.PI * 2);
    context.fill();
  }
  context.fillStyle =
    tutorialStep >= 5 ? "#63c68b" : "#e8bd6a";
  for (let dot = 1; dot <= Math.min(4, tutorialStep); dot += 1) {
    context.beginPath();
    context.arc(30 + dot * 18, 132, 4, 0, Math.PI * 2);
    context.fill();
  }
}

function drawHudPanel(x, y, width, height, color) {
  context.fillStyle = "rgba(10, 12, 12, 0.82)";
  context.fillRect(x, y, width, height);
  context.strokeStyle = color === "#17191a" ? "#55514c" : color;
  context.lineWidth = 1;
  context.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
  context.fillStyle = "#6f7271";
  context.fillRect(x, y, 3, height);
}

function drawHudText(text, x, y, color, size, align = "left") {
  context.fillStyle = color;
  context.textAlign = align;
  context.font = `bold ${size} Georgia`;
  context.fillText(text, x, y);
}

function drawPauseOverlay() {
  if (!isPaused) {
    return;
  }
  context.fillStyle = "rgba(8, 9, 10, 0.82)";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.textAlign = "center";
  context.fillStyle = "#f6e7c8";
  context.font = "bold 34px Georgia";
  context.fillText("GAME PAUSED", 480, 250);

  drawMenuButton(390, 300, 180, 50, "RESUME", "#303334");
  drawMenuButton(390, 360, 180, 50, "RESTART LEVEL", "#303334");
  drawMenuButton(390, 420, 180, 50, "MAIN MENU", "#303334");
  context.fillStyle = "#c7b58d";
  context.font = "11px Georgia";
  context.fillText("Press P or Escape to resume", 480, 490);
}

function drawObjectiveNotification() {
  if (gameState !== "playing" || isPaused) {
    return;
  }
  const level = levels[currentLevel - 1];
  const text =
    currentLevel === 1
      ? "OBJECTIVE  Match vessels 35% / 65%, align the mirror, open the gate"
      : "OBJECTIVE  Match 28% / 72%, align mirrors to 270deg, avoid hazards";

  context.fillStyle = "rgba(23,25,26,0.88)";
  context.fillRect(290, 78, 380, 34);
  context.strokeStyle = "#c7b58d";
  context.lineWidth = 1;
  context.strokeRect(290.5, 78.5, 379, 33);
  context.fillStyle = "#f6e7c8";
  context.textAlign = "center";
  context.font = "bold 10px Georgia";
  context.fillText(text, 480, 100);
}

function drawLevelTransition() {
  if (levelTransition <= 0) {
    return;
  }
  const alpha = Math.min(1, levelTransition);
  context.fillStyle = `rgba(10, 12, 12, ${alpha * 0.78})`;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#f6e7c8";
  context.textAlign = "center";
  context.font = "bold 24px Georgia";
  context.fillText(
    `LEVEL ${currentLevel}`,
    480,
    248
  );
  context.fillStyle = "#e8bd6a";
  context.font = "16px Georgia";
  context.fillText(levels[currentLevel - 1].name, 480, 278);
}

function drawHud() {
  const level = levels[currentLevel - 1];
  drawHudPanel(748, 10, 64, 52, "#17191a");
  drawHudText("RESTART", 760, 28, "#b18b5d", "9px");
  drawHudText("R", 760, 49, "#f6e7c8", "12px");
  drawHudPanel(820, 10, 54, 52, "#17191a");
  drawHudText("PAUSE", 832, 28, "#b18b5d", "9px");
  drawHudText("P", 832, 49, "#f6e7c8", "12px");
  drawHudPanel(884, 10, 60, 52, "#17191a");
  drawHudText("AUDIO", 896, 28, "#b18b5d", "9px");
  drawHudText(
    isMuted ? "MUTE" : "ON",
    896,
    49,
    isMuted ? "#d95a45" : "#63c68b",
    "12px"
  );
  const objective =
    currentLevel === 2
      ? `Avoid moving drafts. Set A to ${upperTargetLevel}% and B to ${lowerTargetLevel}%`
      : !bothVesselsMatched
      ? `Set Vessel A to ${upperTargetLevel}% and Vessel B to ${lowerTargetLevel}%`
      : `Match maintained: open the gate and complete the level`;

  drawHudPanel(16, 10, 286, 52, "#17191a");
  drawHudText("LEVEL", 28, 28, "#b18b5d", "11px");
  drawHudText(
    `${currentLevel}  ${level.name}`,
    28,
    48,
    "#f6e7c8",
    "14px",
    "left"
  );

  drawHudPanel(318, 10, 324, 52, "#17191a");
  drawHudText("VESSEL A", 330, 28, "#9ce0df", "10px");
  drawHudText(
    `${Math.round(displayedUpperLevel)}%`,
    330,
    49,
    upperVesselMatched ? "#b8f0c8" : "#f6e7c8",
    "16px"
  );
  drawHudText(
    `TARGET ${upperTargetLevel}% ${upperVesselMatched ? "MATCH" : ""}`,
    398,
    49,
    upperVesselMatched ? "#b8f0c8" : "#e8bd6a",
    "12px"
  );
  drawHudText("VESSEL B", 548, 28, "#9ce0df", "10px");
  drawHudText(
    `${Math.round(displayedLowerLevel)}%`,
    548,
    49,
    lowerVesselMatched ? "#b8f0c8" : "#f6e7c8",
    "16px"
  );
  drawHudText(
    `TARGET ${lowerTargetLevel}% ${lowerVesselMatched ? "MATCH" : ""}`,
    616,
    49,
    lowerVesselMatched ? "#b8f0c8" : "#e8bd6a",
    "12px"
  );

  drawHudPanel(658, 10, 286, 52, "#17191a");
  drawHudText("FLOW", 670, 28, "#9ce0df", "10px");
  drawHudText(
    `${siphonStatus.toUpperCase()}  ${siphonFlowRate.toFixed(2)}x`,
    670,
    49,
    siphonStatus === "open" ? "#7fc3b8" : "#c7b58d",
    "14px"
  );
  drawHudText("TIME", 812, 28, "#e8bd6a", "10px");
  drawHudText(
    `${Math.max(0, Math.ceil(timer))}s`,
    812,
    49,
    timer <= 15 ? "#f09a67" : "#f6e7c8",
    "16px"
  );

  drawHudPanel(16, 462, 222, 66, "#17191a");
  drawHudText("SYSTEM STATUS", 28, 478, "#b18b5d", "10px");
  drawHudText(
    `GATE  ${gateStatus.toUpperCase()}`,
    28,
    498,
    gateStatus === "open" ? "#b8f0c8" : "#cf9a72",
    "12px"
  );
  drawHudText(
    `MIRROR  ${mirrorAngle}deg`,
    28,
    516,
    "#f6e7c8",
    "12px"
  );

  const pressureStatus =
    displayedPressure >= pressureCriticalLimit
      ? "CRITICAL"
      : displayedPressure >= 70
        ? "HIGH"
        : "SAFE";
  const pressureColor =
    pressureStatus === "CRITICAL"
      ? "#d95a45"
      : pressureStatus === "HIGH"
        ? "#e7ba4e"
        : "#63c68b";

  drawHudPanel(722, 462, 222, 66, "#17191a");
  drawHudText("PRESSURE", 734, 478, "#b18b5d", "10px");
  drawHudText(
    `${Math.round(displayedPressure)} PSI`,
    734,
    498,
    pressureColor,
    "14px"
  );
  drawHudText(
    playerHealth >= 60 ? "HEALTH" : "HEALTH LOW",
    734,
    516,
    playerHealth >= 60 ? "#63c68b" : "#d95a45",
    "10px"
  );
  context.fillStyle = "#303334";
  context.fillRect(790, 506, 142, 14);
  context.fillStyle =
    playerHealth >= 60 ? "#63c68b" : "#d95a45";
  context.fillRect(790, 506, 142 * playerHealth / 100, 14);

  drawHudPanel(254, 462, 452, 66, "#17191a");
  drawHudText("OBJECTIVE", 266, 478, "#b18b5d", "10px");
  drawHudText(objective, 266, 502, "#f6e7c8", "12px");
  drawHudText(
    "WASD/ARROWS move  E/X switch  G gate  Q siphon  +/- flow",
    266,
    520,
    "#c7b58d",
    "10px"
  );

  if (gameState === "failed") {
    drawDefeatScreen();
  } else if (gameState === "level1-complete") {
    drawLevelOneCompletion();
  } else if (gameState === "level2-complete") {
    drawLevelTwoVictory();
  } else if (gameState === "main-menu") {
    drawMainMenu();
  }
}

function drawLevelOneCompletion() {
  context.fillStyle = "rgba(10, 9, 9, 0.88)";
  context.fillRect(210, 145, 540, 250);
  context.strokeStyle = "#63c68b";
  context.lineWidth = 4;
  context.strokeRect(210.5, 145.5, 539, 249);

  context.textAlign = "center";
  context.fillStyle = "#b8f0c8";
  context.font = "bold 32px Georgia";
  context.fillText("LEVEL 1 COMPLETE", 480, 205);

  context.fillStyle = "#f6e7c8";
  context.font = "18px Georgia";
  context.fillText("Blacksmith Apprentice", 480, 240);
  context.font = "16px Georgia";
  context.fillText(
    `Completion Time: ${levelCompletionTime.toFixed(1)}s`,
    480,
    272
  );
  context.fillText(
    `Score: ${levelCompletionScore}`,
    480,
    300
  );

  context.fillStyle = "#303334";
  context.fillRect(330, 300, 120, 50);
  context.fillRect(510, 300, 120, 50);
  context.strokeStyle = "#c7b58d";
  context.lineWidth = 2;
  context.strokeRect(330.5, 300.5, 119, 49);
  context.strokeRect(510.5, 300.5, 119, 49);

  context.fillStyle = "#f6e7c8";
  context.font = "bold 14px Georgia";
  context.fillText("REPLAY", 390, 331);
  context.fillText("NEXT LEVEL", 570, 331);

  context.fillStyle = "#c7b58d";
  context.font = "11px Georgia";
  context.fillText("R Replay  |  N Next Level", 480, 375);
}

function drawLevelTwoVictory() {
  context.fillStyle = "rgba(10, 9, 9, 0.90)";
  context.fillRect(190, 140, 580, 260);
  context.strokeStyle = "#e8bd6a";
  context.lineWidth = 4;
  context.strokeRect(190.5, 140.5, 579, 259);

  context.textAlign = "center";
  context.fillStyle = "#f4c95d";
  context.font = "bold 34px Georgia";
  context.fillText("LEVEL 2 VICTORY", 480, 200);

  context.fillStyle = "#f6e7c8";
  context.font = "18px Georgia";
  context.fillText("The Burning Bellows Chamber", 480, 238);
  context.font = "16px Georgia";
  context.fillText(
    `Completion Time: ${levelCompletionTime.toFixed(1)}s`,
    480,
    274
  );
  context.fillText(
    `Final Score: ${levelCompletionScore}`,
    480,
    302
  );
  context.fillText(
    `Player Health: ${Math.round(playerHealth)}%`,
    480,
    328
  );

  context.fillStyle = "#303334";
  context.fillRect(420, 300, 120, 50);
  context.strokeStyle = "#b8f0c8";
  context.lineWidth = 2;
  context.strokeRect(420.5, 300.5, 119, 49);
  context.fillStyle = "#d7f7df";
  context.font = "bold 14px Georgia";
  context.fillText("PLAY AGAIN", 480, 331);

  context.fillStyle = "#c7b58d";
  context.font = "11px Georgia";
  context.fillText("R or click Play Again", 480, 372);
}

function drawDefeatScreen() {
  context.fillStyle = "rgba(10, 9, 9, 0.90)";
  context.fillRect(210, 145, 540, 250);
  context.strokeStyle = "#d95a45";
  context.lineWidth = 4;
  context.strokeRect(210.5, 145.5, 539, 249);

  context.textAlign = "center";
  context.fillStyle = "#f4a38d";
  context.font = "bold 32px Georgia";
  context.fillText("LEVEL FAILED", 480, 205);

  context.fillStyle = "#f6e7c8";
  context.font = "16px Georgia";
  context.fillText(`Reason: ${loseReason}`, 480, 240);
  context.fillText(
    `Level ${currentLevel}: ${levels[currentLevel - 1].name}`,
    480,
    268
  );

  context.fillStyle = "#303334";
  context.fillRect(330, 300, 120, 50);
  context.fillRect(510, 300, 120, 50);
  context.strokeStyle = "#c7b58d";
  context.lineWidth = 2;
  context.strokeRect(330.5, 300.5, 119, 49);
  context.strokeRect(510.5, 300.5, 119, 49);

  context.fillStyle = "#f6e7c8";
  context.font = "bold 14px Georgia";
  context.fillText("RESTART", 390, 331);
  context.fillText("MAIN MENU", 570, 331);
  context.fillStyle = "#c7b58d";
  context.font = "11px Georgia";
  context.fillText("R Restart  |  M Main Menu", 480, 375);
}

function drawMenuButton(x, y, width, height, label, fill) {
  context.fillStyle = fill;
  context.fillRect(x, y, width, height);
  context.strokeStyle = "#c7b58d";
  context.lineWidth = 2;
  context.strokeRect(x + 1, y + 1, width - 2, height - 2);
  context.fillStyle = "#f6e7c8";
  context.textAlign = "center";
  context.font = "bold 13px Georgia";
  context.fillText(label, x + width / 2, y + height / 2 + 5);
}

function drawMenuInfoPanel(title, lines) {
  context.fillStyle = "rgba(26,27,28,0.94)";
  context.fillRect(245, 150, 470, 220);
  context.strokeStyle = "#c7b58d";
  context.lineWidth = 2;
  context.strokeRect(245.5, 150.5, 469, 219);
  context.textAlign = "center";
  context.fillStyle = "#e8bd6a";
  context.font = "bold 17px Georgia";
  context.fillText(title, 480, 182);
  context.textAlign = "left";
  context.fillStyle = "#f6e7c8";
  context.font = "13px Georgia";
  lines.forEach((line, index) => {
    context.fillText(line, 270, 220 + index * 28);
  });
}

function drawMenuLevelPanel() {
  drawMenuInfoPanel("SELECT LEVEL", [
    "LEVEL 1  Blacksmith Apprentice",
    "Easy - inactive hazards",
    "",
    "LEVEL 2  The Burning Bellows Chamber",
    "Medium - moving hazards and mirror chain",
  ]);
  drawMenuButton(290, 310, 150, 44, "LEVEL 1", "#303334");
  drawMenuButton(520, 310, 150, 44, "LEVEL 2", "#303334");
}

function drawMainMenu() {
  context.fillStyle = "#17191a";
  context.fillRect(0, 0, canvas.width, canvas.height);

  const glow = context.createRadialGradient(480, 210, 30, 480, 210, 280);
  glow.addColorStop(0, "rgba(207,124,69,0.38)");
  glow.addColorStop(1, "rgba(10,10,10,0)");
  context.fillStyle = glow;
  context.fillRect(150, 0, 660, 420);

  context.textAlign = "center";
  context.fillStyle = "#f6e7c8";
  context.font = "bold 38px Georgia";
  context.fillText("CINDER-HEARTHEST CLEPSYDRA", 480, 90);
  context.fillStyle = "#b18b5d";
  context.font = "bold 12px Georgia";
  context.fillText("FURNACE PUZZLE CHRONICLES", 480, 116);

  if (menuPanel === "instructions") {
    drawMenuInfoPanel(
      "HOW TO PLAY",
      [
        "1. Match Vessel A and Vessel B to their target levels.",
        "2. Use E/X to toggle the mirror switch.",
        "3. In Level 2, rotate mirrors to 270 degrees.",
        "4. Press G to open the gate when both systems are aligned.",
        "5. Avoid hot drafts and keep pressure under control.",
      ]
    );
  } else if (menuPanel === "credits") {
    drawMenuInfoPanel(
      "CREDITS",
      [
        "Cinder-Hearth Clepsydra",
        "HTML5 Canvas puzzle experience",
        "Blacksmith apprentice and furnace systems",
        "Designed for desktop and responsive browsers",
      ]
    );
  } else if (menuPanel === "settings") {
    drawMenuInfoPanel(
      "SOUND SETTINGS",
      [
        `Audio: ${isMuted ? "MUTED" : "ON"}`,
        "Click MUTE/ON below or press U in-game.",
        "Synthesized ambient and mechanical effects.",
      ]
    );
  } else if (menuPanel === "levels") {
    drawMenuLevelPanel();
  } else {
    drawMenuButton(390, 170, 180, 54, "PLAY", "#a66a45");
    drawMenuButton(390, 238, 180, 54, "SELECT LEVEL", "#303334");
    drawMenuButton(390, 306, 180, 54, "INSTRUCTIONS", "#303334");
  }

  drawMenuButton(270, 396, 125, 44, "SOUND", "#303334");
  drawMenuButton(418, 396, 125, 44, "CREDITS", "#303334");
  drawMenuButton(566, 396, 125, 44,
    menuPanel === "main" ? "LEVELS" : "BACK",
    "#303334"
  );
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
