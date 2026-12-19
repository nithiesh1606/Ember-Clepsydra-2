"use strict";

const canvas = document.getElementById("gameCanvas");
const context = canvas.getContext("2d");

function initializeGame() {
  context.fillStyle = "#241915";
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = "#f6e7c8";
  context.font = "28px Georgia";
  context.textAlign = "center";
  context.fillText("Cinder-Hearth Clepsydra", canvas.width / 2, canvas.height / 2);
}

initializeGame();
