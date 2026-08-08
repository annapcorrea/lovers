const LOVERS = ["HERMIA", "LYSANDER", "DEMETRIUS", "HELENA"];
const DISPLAY_NAME = {
  HERMIA: "Hermia",
  LYSANDER: "Lysander",
  DEMETRIUS: "Demetrius",
  HELENA: "Helena",
};

let source;
let lines = [];
let byLover = {};
let scenes = [];
let mode = "valence";
let activeLover = "ALL";
let progress = 1;
let playing = false;
let hovered = null;
let plot = {};
let lastQuoteIndex = -1;

function preload() {
  source = loadTable("data/midsummer.csv", "csv", "header");
}

function setup() {
  const holder = document.getElementById("canvas-wrap");
  const canvas = createCanvas(holder.clientWidth, holder.clientHeight);
  canvas.parent(holder);
  pixelDensity(min(window.devicePixelRatio || 1, 2));
  textFont("Cormorant Garamond");

  const sceneMap = new Map();
  for (let i = 0; i < source.getRowCount(); i += 1) {
    const row = source.getRow(i);
    const act = Number(row.get("act"));
    const scene = Number(row.get("scene"));
    const sceneKey = `${act}.${scene}`;
    const item = {
      index: i,
      act,
      scene,
      sceneKey,
      player: row.get("player"),
      lineNumber: row.get("line_number") || "stage direction",
      text: row.get("line_text"),
      valence: finiteNumber(row.get("valence")),
      arousal: finiteNumber(row.get("arousal")),
    };
    lines.push(item);
    if (!sceneMap.has(sceneKey)) {
      sceneMap.set(sceneKey, { key: sceneKey, act, scene, start: i, end: i });
    }
    sceneMap.get(sceneKey).end = i;
  }

  scenes = [...sceneMap.values()];
  LOVERS.forEach((lover) => {
    byLover[lover] = lines.filter((line) => line.player === lover);
  });

  bindControls();
}

function finiteNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function draw() {
  updatePlot();
  drawNight();
  drawBotanicals();
  drawPotionInterval();
  drawSceneGrid();
  drawLoverThreads();
  drawTimeline();
  drawHover();

  if (playing) {
    progress += deltaTime / 42000;
    if (progress >= 1) {
      progress = 1;
      playing = false;
      syncPlayButton();
    }
  }
}

function updatePlot() {
  plot = {
    left: width < 800 ? 96 : 145,
    right: width - 34,
    top: 105,
    bottom: height - 84,
  };
  plot.width = plot.right - plot.left;
  plot.height = plot.bottom - plot.top;
}

function drawNight() {
  background("#10261f");
  noStroke();

  for (let i = 0; i < 5; i += 1) {
    const y = map(i, 0, 4, plot.top, plot.bottom);
    const haze = [
      [151, 207, 166],
      [196, 225, 174],
      [241, 218, 150],
      [126, 191, 151],
      [186, 218, 184],
    ][i];
    fill(haze[0], haze[1], haze[2], 7);
    ellipse(plot.left + noise(i * 9.1) * plot.width, y, 470, 260);
  }

  randomSeed(13);
  for (let i = 0; i < 95; i += 1) {
    const x = random(width);
    const y = random(height);
    const pulse = 0.5 + 0.5 * sin(frameCount * 0.012 + i);
    fill(239, 231, 163, random(8, 25) * pulse);
    circle(x, y, random(0.5, 1.6));
  }
}

function drawBotanicals() {
  const sway = sin(frameCount * 0.008) * 3;
  noFill();
  stroke(153, 202, 153, 30);
  strokeWeight(1);

  bezier(18, height, 28 + sway, height * 0.7, 9 - sway, height * 0.35, 46, 38);
  bezier(width - 8, height, width - 36 - sway, height * 0.72, width - 13, height * 0.4, width - 49, 70);

  const stems = [
    { side: 1, x: 24, positions: [0.24, 0.39, 0.56, 0.72, 0.86] },
    { side: -1, x: width - 23, positions: [0.2, 0.34, 0.51, 0.68, 0.82] },
  ];

  stems.forEach((stem, stemIndex) => {
    stem.positions.forEach((position, leafIndex) => {
      const y = height * position;
      const lean = stem.side * (8 + (leafIndex % 2) * 5);
      push();
      translate(stem.x + sway * (position - 0.5), y);
      rotate(lean * 0.045);
      noStroke();
      fill(166, 210, 158, 18 + leafIndex * 2);
      ellipse(lean, 0, 24, 8);
      fill(217, 230, 174, 11);
      ellipse(-lean * 0.65, 12, 18, 6);
      pop();
    });

    const flowerY = stemIndex === 0 ? height * 0.31 : height * 0.58;
    const flowerX = stemIndex === 0 ? 25 + sway : width - 23 - sway;
    noStroke();
    for (let petal = 0; petal < 5; petal += 1) {
      const angle = (TWO_PI * petal) / 5 + frameCount * 0.0008;
      fill(stemIndex === 0 ? color(241, 137, 148, 45) : color(242, 220, 152, 42));
      ellipse(flowerX + cos(angle) * 6, flowerY + sin(angle) * 6, 7, 4);
    }
    fill(244, 222, 151, 80);
    circle(flowerX, flowerY, 3);
  });
}

function drawPotionInterval() {
  const affected = scenes.filter(
    (scene) =>
      (scene.act === 2 && scene.scene >= 2) ||
      (scene.act === 3 && scene.scene <= 2),
  );
  if (!affected.length) return;

  const start = xForIndex(affected[0].start);
  const end = xForIndex(affected[affected.length - 1].end);
  const center = (start + end) / 2;
  const spellHeight = plot.bottom + 22;

  push();
  const veil = drawingContext.createLinearGradient(start, 0, end, 0);
  veil.addColorStop(0, "rgba(194, 154, 211, 0.08)");
  veil.addColorStop(0.18, "rgba(205, 166, 218, 0.18)");
  veil.addColorStop(0.5, "rgba(226, 179, 211, 0.14)");
  veil.addColorStop(0.82, "rgba(205, 166, 218, 0.18)");
  veil.addColorStop(1, "rgba(194, 154, 211, 0.08)");
  drawingContext.fillStyle = veil;
  noStroke();
  rect(start, 0, end - start, spellHeight);

  drawingContext.setLineDash([3, 6]);
  stroke(231, 191, 222, 105);
  strokeWeight(1);
  line(start, 0, start, spellHeight);
  line(end, 0, end, spellHeight);
  drawingContext.setLineDash([]);

  stroke(229, 193, 220, 22);
  strokeWeight(9);
  line(start, 0, start, spellHeight);
  line(end, 0, end, spellHeight);

  randomSeed(27);
  noStroke();
  for (let i = 0; i < 28; i += 1) {
    const x = random(start + 8, end - 8);
    const y = random(62, plot.bottom - 8);
    const pulse = 0.55 + 0.45 * sin(frameCount * 0.018 + i * 1.9);
    fill(240, 208, 188, 18 + pulse * 30);
    ellipse(x, y, 2 + pulse * 2.5, 1.2 + pulse);
  }

  const labelWidth = min(292, max(190, end - start - 28));
  noStroke();
  fill(36, 63, 48, 235);
  rect(center - labelWidth / 2, 13, labelWidth, 34, 17);
  stroke(228, 194, 215, 115);
  strokeWeight(1);
  noFill();
  rect(center - labelWidth / 2, 13, labelWidth, 34, 17);

  noStroke();
  fill(243, 215, 209, 235);
  textFont("DM Mono");
  textStyle(NORMAL);
  textSize(9);
  textAlign(CENTER, CENTER);
  text("✿  UNDER THE FLOWER’S SPELL  ✿", center, 30);
  pop();
}

function drawSceneGrid() {
  textFont("DM Mono");
  textSize(9);
  textAlign(CENTER, TOP);

  scenes.forEach((scene, i) => {
    const x = xForIndex(scene.start);
    stroke(170, 207, 177, scene.scene === 1 ? 32 : 17);
    strokeWeight(scene.scene === 1 ? 1 : 0.6);
    line(x, 52, x, plot.bottom + 9);

    if (scene.scene === 1 || scenes.length < 12 || i % 2 === 0) {
      noStroke();
      fill(148, 183, 157, 160);
      text(toRoman(scene.act) + "." + toRoman(scene.scene).toLowerCase(), x, plot.bottom + 29);
    }
  });

  stroke(170, 207, 177, 23);
  line(plot.right, 52, plot.right, plot.bottom + 9);
}

function drawLoverThreads() {
  LOVERS.forEach((lover, loverIndex) => {
    const visible = activeLover === "ALL" || activeLover === lover;
    const alpha = visible ? 1 : 0.1;
    const points = byLover[lover];

    drawLaneGuide(lover, loverIndex, alpha);
    drawThread(points, loverIndex, alpha);
    drawLineSparks(points, loverIndex, alpha);
  });
}

function drawLaneGuide(lover, loverIndex, alpha) {
  const y = laneCenter(loverIndex);
  drawingContext.setLineDash([1, 4]);
  stroke(199, 223, 192, 28 * alpha);
  strokeWeight(1);
  line(plot.left, y, plot.right, y);
  drawingContext.setLineDash([]);

  noStroke();
  fill(241, 239, 211, 220 * alpha);
  textFont("Cormorant Garamond");
  textStyle(ITALIC);
  textSize(width < 800 ? 15 : 19);
  textAlign(RIGHT, CENTER);
  text(DISPLAY_NAME[lover], plot.left - 20, y - 1);
  textStyle(NORMAL);
}

function drawThread(points, loverIndex, alpha) {
  if (!points.length) return;
  const available = points.filter((point) => point.index / (lines.length - 1) <= progress);
  if (available.length < 2) return;

  const layers = [
    { weight: 13, opacity: 8 },
    { weight: 5.5, opacity: 24 },
    { weight: 1.6, opacity: 225 },
  ];

  layers.forEach((layer) => {
    strokeWeight(layer.weight);
    noFill();
    for (let i = 1; i < available.length; i += 1) {
      const previous = available[i - 1];
      const point = available[i];
      const color = emotionColor((previous[mode] + point[mode]) / 2);
      color.setAlpha(layer.opacity * alpha);
      stroke(color);
      line(
        xForIndex(previous.index),
        smoothedY(available, i - 1, loverIndex),
        xForIndex(point.index),
        smoothedY(available, i, loverIndex),
      );
    }
  });
}

function smoothedY(points, index, loverIndex) {
  let total = 0;
  let weightTotal = 0;
  for (let offset = -2; offset <= 2; offset += 1) {
    const neighbor = points[index + offset];
    if (!neighbor) continue;
    const weight = 3 - abs(offset);
    total += yForPoint(neighbor, loverIndex) * weight;
    weightTotal += weight;
  }
  return total / weightTotal;
}

function drawLineSparks(points, loverIndex, alpha) {
  const mouseNearPlot =
    mouseX >= plot.left && mouseX <= plot.right && mouseY >= plot.top && mouseY <= plot.bottom;

  points.forEach((point, i) => {
    if (point.index / (lines.length - 1) > progress) return;
    if (i % 3 !== 0 && !mouseNearPlot) return;

    const x = xForIndex(point.index);
    const y = yForPoint(point, loverIndex);
    const energy = constrain(abs(point.arousal), 0, 0.55);
    const color = emotionColor(point[mode]);
    const shimmer = 0.65 + 0.35 * sin(frameCount * 0.025 + i * 1.7);
    color.setAlpha((32 + energy * 125) * alpha * shimmer);
    noStroke();
    fill(color);
    circle(x, y, 1.2 + energy * 5);
  });
}

function drawTimeline() {
  const y = plot.bottom + 7;
  const playX = lerp(plot.left, plot.right, progress);

  stroke(190, 218, 187, 34);
  strokeWeight(1);
  line(plot.left, y, plot.right, y);
  stroke(240, 216, 144, 180);
  line(plot.left, y, playX, y);

  noStroke();
  fill(246, 222, 151, 230);
  circle(playX, y, 6);

  if (progress < 1) {
    const current = lines[min(lines.length - 1, floor(progress * lines.length))];
    fill(176, 204, 178, 155);
    textFont("DM Mono");
    textSize(9);
    textAlign(CENTER, BOTTOM);
    text(`ACT ${toRoman(current.act)} · SCENE ${toRoman(current.scene)}`, playX, y - 9);
  }
}

function drawHover() {
  hovered = nearestPoint();
  if (!hovered) {
    cursor(CROSS);
    return;
  }

  cursor(HAND);
  const { point, loverIndex, distance } = hovered;
  const x = xForIndex(point.index);
  const y = yForPoint(point, loverIndex);
  const color = emotionColor(point[mode]);

  noFill();
  color.setAlpha(map(distance, 0, 24, 230, 80));
  stroke(color);
  strokeWeight(1);
  circle(x, y, 13 + sin(frameCount * 0.08) * 2);
  stroke(246, 220, 192, 55);
  line(x, y + 9, x, plot.bottom + 7);

  if (lastQuoteIndex !== point.index) {
    updateQuote(point);
    lastQuoteIndex = point.index;
  }
}

function nearestPoint() {
  if (
    mouseX < plot.left - 16 ||
    mouseX > plot.right + 16 ||
    mouseY < plot.top - 25 ||
    mouseY > plot.bottom + 15
  ) {
    return null;
  }

  let best = null;
  LOVERS.forEach((lover, loverIndex) => {
    if (activeLover !== "ALL" && activeLover !== lover) return;

    byLover[lover].forEach((point) => {
      if (point.index / (lines.length - 1) > progress) return;
      const dx = abs(mouseX - xForIndex(point.index));
      if (dx > 18) return;
      const distance = dist(mouseX, mouseY, xForIndex(point.index), yForPoint(point, loverIndex));
      if (!best || distance < best.distance) best = { point, loverIndex, distance };
    });
  });

  return best && best.distance < 25 ? best : null;
}

function updateQuote(point) {
  const speaker = document.getElementById("quote-speaker");
  const location = document.getElementById("quote-location");
  const quote = document.getElementById("quote-text");
  const valence = document.getElementById("quote-valence");
  const arousal = document.getElementById("quote-arousal");
  const card = document.getElementById("quote-card");

  speaker.textContent = DISPLAY_NAME[point.player];
  location.textContent = `${toRoman(point.act)}.${toRoman(point.scene).toLowerCase()} · ${point.lineNumber}`;
  quote.textContent = `“${point.text.trim()}”`;
  valence.textContent = signed(point.valence);
  arousal.textContent = signed(point.arousal);
  card.style.borderColor = colorToCss(emotionColor(point[mode]), 0.35);
}

function xForIndex(index) {
  return map(index, 0, max(1, lines.length - 1), plot.left, plot.right);
}

function laneCenter(loverIndex) {
  return map(loverIndex, 0, LOVERS.length - 1, plot.top + 20, plot.bottom - 24);
}

function yForPoint(point, loverIndex) {
  const laneGap = plot.height / LOVERS.length;
  const value = point[mode];
  const amplitude = mode === "valence" ? laneGap * 0.43 : laneGap * 0.5;
  const range = mode === "valence" ? 0.75 : 0.55;
  return laneCenter(loverIndex) - constrain(value / range, -1, 1) * amplitude;
}

function emotionColor(value) {
  const sorrow = color("#f07f91");
  const still = color("#ffe2a1");
  const joy = color("#69df8a");
  const normalized = constrain(map(value, -0.45, 0.6, 0, 1), 0, 1);
  return normalized < 0.5
    ? lerpColor(sorrow, still, normalized * 2)
    : lerpColor(still, joy, (normalized - 0.5) * 2);
}

function colorToCss(p5Color, alpha) {
  return `rgba(${red(p5Color)}, ${green(p5Color)}, ${blue(p5Color)}, ${alpha})`;
}

function signed(number) {
  return `${number >= 0 ? "+" : ""}${number.toFixed(2)}`;
}

function toRoman(number) {
  return ["", "I", "II", "III", "IV", "V"][number] || String(number);
}

function mousePressed() {
  if (
    mouseX >= plot.left &&
    mouseX <= plot.right &&
    mouseY >= plot.bottom - 8 &&
    mouseY <= plot.bottom + 24
  ) {
    progress = constrain(map(mouseX, plot.left, plot.right, 0, 1), 0.005, 1);
    playing = false;
    syncPlayButton();
    return;
  }

  if (hovered) {
    activeLover = hovered.point.player;
    syncCharacterButtons();
  }
}

function mouseDragged() {
  if (
    mouseX >= plot.left &&
    mouseX <= plot.right &&
    mouseY >= plot.bottom - 20 &&
    mouseY <= plot.bottom + 30
  ) {
    progress = constrain(map(mouseX, plot.left, plot.right, 0, 1), 0.005, 1);
    playing = false;
    syncPlayButton();
    return false;
  }
}

function keyPressed() {
  if (key === " ") {
    togglePlay();
    return false;
  }
  if (key === "Escape") {
    activeLover = "ALL";
    syncCharacterButtons();
  }
}

function windowResized() {
  const holder = document.getElementById("canvas-wrap");
  resizeCanvas(holder.clientWidth, holder.clientHeight);
}

function bindControls() {
  document.querySelectorAll(".mode-button").forEach((button) => {
    button.addEventListener("click", () => {
      mode = button.dataset.mode;
      document.querySelectorAll(".mode-button").forEach((item) => {
        item.classList.toggle("active", item.dataset.mode === mode);
      });
      lastQuoteIndex = -1;
    });
  });

  document.querySelectorAll(".character-button").forEach((button) => {
    button.addEventListener("click", () => {
      activeLover = button.dataset.character;
      syncCharacterButtons();
    });
  });

  document.getElementById("play-button").addEventListener("click", togglePlay);
}

function syncCharacterButtons() {
  document.querySelectorAll(".character-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.character === activeLover);
  });
}

function togglePlay() {
  if (!playing && progress >= 0.995) progress = 0.005;
  playing = !playing;
  syncPlayButton();
}

function syncPlayButton() {
  document.getElementById("play-icon").textContent = playing ? "Ⅱ" : "▶";
  document.getElementById("play-label").textContent = playing
    ? "pause in the wood"
    : "drift through the play";
}
