"use strict";

const canvas = document.getElementById("gameCanvas");
const context = canvas.getContext("2d");

function initializeGame() {
  drawBackground();
  drawStoneWalls();
  drawCeilingBeam();
  drawPipes();
  drawFurnace();
  drawBellows();
  drawMetalPlatforms();
  drawAnvil();
  drawForegroundDetails();
}

function drawBackground() {
  const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#17191a");
  gradient.addColorStop(0.55, "#2a211c");
  gradient.addColorStop(1, "#100d0c");
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
}

function drawStoneWalls() {
  context.fillStyle = "#292726";
  context.fillRect(0, 74, canvas.width, 300);

  context.strokeStyle = "#151515";
  context.lineWidth = 3;

  for (let y = 82; y < 374; y += 58) {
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

  context.fillStyle = "#34302d";
  context.fillRect(0, 330, canvas.width, 96);
}

function drawCeilingBeam() {
  context.fillStyle = "#171719";
  context.fillRect(0, 42, canvas.width, 38);
  context.fillStyle = "#3d342d";
  context.fillRect(0, 42, canvas.width, 8);
  context.fillStyle = "#0d0d0e";

  for (let x = 40; x < canvas.width; x += 160) {
    context.fillRect(x, 36, 10, 50);
  }
}

function drawPipes() {
  context.strokeStyle = "#17191a";
  context.lineWidth = 16;
  context.lineCap = "round";

  context.beginPath();
  context.moveTo(100, 112);
  context.lineTo(100, 250);
  context.quadraticCurveTo(100, 274, 124, 274);
  context.lineTo(190, 274);
  context.stroke();

  context.beginPath();
  context.moveTo(860, 112);
  context.lineTo(860, 246);
  context.quadraticCurveTo(860, 274, 836, 274);
  context.lineTo(770, 274);
  context.stroke();

  context.strokeStyle = "#52504c";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(100, 112);
  context.lineTo(100, 250);
  context.quadraticCurveTo(100, 266, 124, 266);
  context.lineTo(190, 266);
  context.moveTo(860, 112);
  context.lineTo(860, 246);
  context.quadraticCurveTo(860, 266, 836, 266);
  context.lineTo(770, 266);
  context.stroke();
}

function drawFurnace() {
  context.fillStyle = "#131416";
  context.fillRect(338, 182, 284, 238);
  context.fillStyle = "#34302d";
  context.fillRect(326, 172, 308, 42);
  context.fillRect(326, 408, 308, 30);

  context.strokeStyle = "#68605a";
  context.lineWidth = 6;
  context.beginPath();
  context.moveTo(340, 214);
  context.lineTo(340, 398);
  context.moveTo(620, 214);
  context.lineTo(620, 398);
  context.stroke();

  context.fillStyle = "#090909";
  context.beginPath();
  context.arc(480, 332, 96, 0, Math.PI * 2);
  context.fill();

  const fireGlow = context.createRadialGradient(480, 332, 10, 480, 332, 105);
  fireGlow.addColorStop(0, "#fff1a4");
  fireGlow.addColorStop(0.18, "#ff9b24");
  fireGlow.addColorStop(0.48, "#c4471c");
  fireGlow.addColorStop(0.76, "#502217");
  fireGlow.addColorStop(1, "rgba(40, 18, 14, 0)");
  context.fillStyle = fireGlow;
  context.beginPath();
  context.arc(480, 332, 105, 0, Math.PI * 2);
  context.fill();

  context.fillStyle = "#6e3420";
  context.beginPath();
  context.moveTo(406, 386);
  context.lineTo(554, 386);
  context.lineTo(582, 420);
  context.lineTo(378, 420);
  context.closePath();
  context.fill();

  context.fillStyle = "#151617";
  context.fillRect(424, 420, 112, 18);
  context.fillRect(448, 438, 64, 28);

  context.fillStyle = "#a58a69";
  context.font = "bold 18px Georgia";
  context.textAlign = "center";
  context.fillText("CINDER HEATH", 480, 202);
}

function drawBellows() {
  context.fillStyle = "#18191a";
  context.fillRect(170, 300, 116, 30);

  context.fillStyle = "#5a3326";
  context.beginPath();
  context.moveTo(148, 280);
  context.lineTo(260, 280);
  context.lineTo(288, 325);
  context.lineTo(120, 325);
  context.closePath();
  context.fill();
  context.strokeStyle = "#241511";
  context.lineWidth = 5;
  context.stroke();

  context.fillStyle = "#7d4a33";
  context.beginPath();
  context.moveTo(120, 325);
  context.lineTo(288, 325);
  context.lineTo(274, 350);
  context.lineTo(134, 350);
  context.closePath();
  context.fill();

  context.fillStyle = "#1b1c1d";
  context.fillRect(132, 350, 12, 82);
  context.fillRect(264, 350, 12, 82);

  context.fillStyle = "#6f7271";
  context.fillRect(112, 432, 50, 12);
  context.fillRect(246, 432, 50, 12);

  context.strokeStyle = "#262829";
  context.lineWidth = 10;
  context.beginPath();
  context.moveTo(288, 306);
  context.lineTo(348, 306);
  context.stroke();
}

function drawMetalPlatforms() {
  context.fillStyle = "#191a1b";
  context.fillRect(0, 430, 960, 24);
  context.fillStyle = "#55514c";
  context.fillRect(0, 426, 960, 8);
  context.fillStyle = "#252628";
  context.fillRect(0, 454, 960, 86);

  context.fillStyle = "#101112";
  for (let x = 24; x < 960; x += 64) {
    context.fillRect(x, 454, 38, 86);
  }

  context.fillStyle = "#3a3b3c";
  context.fillRect(0, 496, 960, 8);
}

function drawAnvil() {
  context.fillStyle = "#151719";
  context.beginPath();
  context.moveTo(666, 370);
  context.lineTo(754, 370);
  context.lineTo(770, 390);
  context.lineTo(650, 390);
  context.closePath();
  context.fill();

  context.fillStyle = "#5a5c5c";
  context.beginPath();
  context.moveTo(682, 334);
  context.lineTo(786, 334);
  context.quadraticCurveTo(806, 340, 798, 350);
  context.lineTo(750, 370);
  context.lineTo(650, 370);
  context.lineTo(650, 350);
  context.closePath();
  context.fill();

  context.fillStyle = "#282a2b";
  context.fillRect(704, 370, 38, 66);
  context.fillRect(688, 432, 70, 10);

  context.strokeStyle = "#85817a";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(658, 350);
  context.lineTo(790, 350);
  context.stroke();
}

function drawForegroundDetails() {
  context.fillStyle = "#161719";
  context.fillRect(28, 126, 54, 54);
  context.fillRect(878, 126, 54, 54);

  context.fillStyle = "#5a4b3d";
  context.fillRect(38, 136, 34, 34);
  context.fillRect(888, 136, 34, 34);

  context.fillStyle = "#111";
  context.fillRect(48, 146, 14, 14);
  context.fillRect(898, 146, 14, 14);

  context.fillStyle = "#a26a3d";
  context.fillRect(0, 518, 960, 22);
  context.fillStyle = "#573722";
  context.fillRect(0, 532, 960, 8);

  context.fillStyle = "#ffb14a";
  context.globalAlpha = 0.14;
  context.beginPath();
  context.arc(480, 332, 150, 0, Math.PI * 2);
  context.fill();
  context.globalAlpha = 1;
}

initializeGame();
