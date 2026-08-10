const LOVERS = ["HERMIA", "LYSANDER", "DEMETRIUS", "HELENA"];
const DISPLAY_NAME = {
  HERMIA: "Hermia",
  LYSANDER: "Lysander",
  DEMETRIUS: "Demetrius",
  HELENA: "Helena",
};

const STORY_BEATS = [
  {
    id: "athens",
    match: (line) => line.act === 1,
    chapter: "Before the wood, the lovers speak their brightest lines.",
    label: "Athens",
  },
  {
    id: "flower",
    match: (line) => line.act === 2,
    chapter: "The flower enters—affection begins to slip from its rightful course.",
    label: "The flower",
  },
  {
    id: "quarrel",
    match: (line) => line.act === 3,
    chapter: "III.ii is the emotional floor: most speech, least joy.",
    label: "The quarrel",
  },
  {
    id: "dawn",
    match: (line) => line.act >= 4,
    chapter: "Dawn restores order—but the feelings do not settle evenly.",
    label: "Dawn",
  },
];

let source;
let lines = [];
let byLover = {};
let scenes = [];
let beatRanges = {};
let findings = {};
let arcsByLover = {};
let actSpans = [];
let activeLover = "ALL";
let progress = 1;
let playing = false;
let hovered = null;
let plot = {};
let lastQuoteIndex = -1;
let lastBeatId = null;
let lastInsightKey = "";

function preload() {
  source = loadTable("data/midsummer.csv", "csv", "header");
}

function setup() {
  const holder = document.getElementById("canvas-wrap");
  const canvas = createCanvas(holder.clientWidth, holder.clientHeight);
  canvas.parent(holder);
  canvas.style("background", "transparent");
  pixelDensity(min(window.devicePixelRatio || 1, 2));
  textFont("Cormorant Garamond");
  clear();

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

  buildStoryModel();
  bindControls();
  updateInsights(true);
}

function finiteNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function average(values) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function stdev(values) {
  if (values.length < 2) return 0;
  const mean = average(values);
  const variance = average(values.map((value) => (value - mean) ** 2));
  return Math.sqrt(variance);
}

function inSpell(line) {
  return (line.act === 2 && line.scene >= 2) || (line.act === 3 && line.scene <= 2);
}

function labelFromStats(valence, arousal, delta) {
  // Rule-based reading of the act mean — no hardcoded character dictionary
  if (delta != null && delta <= -0.05) return arousal > -0.02 ? "rupture" : "descent";
  if (delta != null && delta >= 0.05) return "ascent";
  if (valence >= 0.2) return arousal >= -0.03 ? "ardor" : "warmth";
  if (valence >= 0.14) return arousal >= -0.02 ? "yearning" : "ease";
  if (valence <= 0.07) return arousal >= -0.02 ? "turmoil" : "gloom";
  if (arousal >= -0.01) return "restless";
  return "tempered";
}

function buildStoryModel() {
  const acts = [...new Set(lines.map((line) => line.act))].sort((a, b) => a - b);
  actSpans = acts.map((act) => {
    const matched = lines.filter((line) => line.act === act);
    return {
      act,
      start: matched[0].index,
      end: matched[matched.length - 1].index,
    };
  });

  LOVERS.forEach((lover) => {
    const points = byLover[lover];
    const arcs = acts
      .map((act) => {
        const subset = points.filter((line) => line.act === act);
        if (!subset.length) return null;
        const vals = subset.map((line) => line.valence);
        const arousals = subset.map((line) => line.arousal);
        const valence = average(vals);
        const arousal = average(arousals);
        const exemplar = [...subset].sort(
          (a, b) => abs(b.valence) + abs(b.arousal) * 0.5 - (abs(a.valence) + abs(a.arousal) * 0.5),
        )[0];
        return {
          act,
          start: subset[0].index,
          end: subset[subset.length - 1].index,
          valence,
          arousal,
          stdev: stdev(vals),
          count: subset.length,
          exemplar,
          lines: subset,
        };
      })
      .filter(Boolean);

    arcs.forEach((arc, index) => {
      const previous = index > 0 ? arcs[index - 1] : null;
      arc.delta = previous ? arc.valence - previous.valence : null;
      arc.label = labelFromStats(arc.valence, arc.arousal, arc.delta);
    });

    arcsByLover[lover] = arcs;
  });

  STORY_BEATS.forEach((beat) => {
    const matched = lines.filter(beat.match);
    beatRanges[beat.id] = {
      start: matched.length ? matched[0].index : 0,
      end: matched.length ? matched[matched.length - 1].index : 0,
      mid: matched.length ? matched[Math.floor(matched.length / 2)].index : 0,
    };
  });

  const sceneAverages = scenes.map((scene) => {
    const subset = lines.filter((line) => line.sceneKey === scene.key);
    return {
      key: scene.key,
      act: scene.act,
      scene: scene.scene,
      valence: average(subset.map((line) => line.valence)),
      count: subset.length,
    };
  });
  const darkestScene = [...sceneAverages].sort((a, b) => a.valence - b.valence)[0];
  const brightestScene = [...sceneAverages].sort((a, b) => b.valence - a.valence)[0];

  const spellDrop = LOVERS.map((lover) => {
    const before = byLover[lover].filter(
      (line) => line.act < 2 || (line.act === 2 && line.scene < 2),
    );
    const during = byLover[lover].filter(inSpell);
    return {
      lover,
      before: average(before.map((line) => line.valence)),
      during: average(during.map((line) => line.valence)),
      drop: average(before.map((line) => line.valence)) - average(during.map((line) => line.valence)),
    };
  }).sort((a, b) => b.drop - a.drop);

  const endings = LOVERS.map((lover) => {
    const points = byLover[lover];
    const quarter = Math.max(1, Math.floor(points.length / 4));
    const start = average(points.slice(0, quarter).map((line) => line.valence));
    const end = average(points.slice(-quarter).map((line) => line.valence));
    return { lover, start, end, delta: end - start, count: points.length };
  });
  const riser = [...endings].sort((a, b) => b.delta - a.delta)[0];
  const mostWords = [...endings].sort((a, b) => b.count - a.count)[0];

  findings = {
    ALL: [
      `Across ${lines.length} lines, ${toRoman(darkestScene.act)}.${toRoman(darkestScene.scene).toLowerCase()} has the lowest mean valence (${signed(darkestScene.valence)}); ${toRoman(brightestScene.act)}.${toRoman(brightestScene.scene).toLowerCase()} the highest (${signed(brightestScene.valence)}).`,
      `Under the flower’s spell, mean valence falls for every lover; ${DISPLAY_NAME[spellDrop[0].lover]} drops most (Δ ${signed(-spellDrop[0].drop)}).`,
      `Only ${DISPLAY_NAME[riser.lover]} ends above their opening quartile (Δ ${signed(riser.delta)} from first to last quarter of lines).`,
      `${DISPLAY_NAME[mostWords.lover]} accounts for ${mostWords.count} of ${lines.length} lover-lines—the largest share of the signal.`,
    ],
  };

  LOVERS.forEach((lover) => {
    const arcs = arcsByLover[lover];
    const path = arcs.map((arc) => arc.label).join(" → ");
    const swing = [...arcs]
      .filter((arc) => arc.delta != null)
      .sort((a, b) => abs(b.delta) - abs(a.delta))[0];
    const noisiest = [...arcs].sort((a, b) => b.stdev - a.stdev)[0];
    const spell = spellDrop.find((item) => item.lover === lover);
    const end = endings.find((item) => item.lover === lover);

    findings[lover] = [
      `${DISPLAY_NAME[lover]} by act mean: ${path}.`,
      swing
        ? `Largest act-to-act shift: Act ${toRoman(swing.act - 1)}→${toRoman(swing.act)}, Δ valence ${signed(swing.delta)} (${swing.label}).`
        : `${DISPLAY_NAME[lover]} speaks in fewer acts, so the arc stays short.`,
      `Widest line-to-line spread in Act ${toRoman(noisiest.act)} (σ=${noisiest.stdev.toFixed(2)}, n=${noisiest.count}); spell Δ ${signed(-spell.drop)}; start→end Δ ${signed(end.delta)}.`,
    ];
  });
}

function currentBeat() {
  const index = min(lines.length - 1, floor(progress * (lines.length - 1)));
  const line = lines[index];
  return STORY_BEATS.find((beat) => beat.match(line)) || STORY_BEATS[0];
}

function updateInsights(force = false) {
  const overview = progress >= 0.995;
  const beat = currentBeat();
  const insightKey = `${activeLover}:${overview ? "overview" : beat.id}`;
  if (!force && insightKey === lastInsightKey) {
    if (!overview) syncBeatButtons(beat.id);
    return;
  }
  lastInsightKey = insightKey;

  const chapter = document.getElementById("insight-chapter");
  const finding = document.getElementById("insight-finding");
  const pool = findings[activeLover] || findings.ALL;
  const beatIndex = Math.max(0, STORY_BEATS.findIndex((item) => item.id === beat.id));

  if (overview && activeLover === "ALL") {
    chapter.textContent =
      "The whole night at once: hope cools, the flower confuses, dawn restores unevenly.";
    finding.textContent = pool[0];
    syncBeatButtons(null);
  } else {
    chapter.textContent = beat.chapter;
    finding.textContent = pool[beatIndex % pool.length];
    syncBeatButtons(beat.id);
  }
}

function syncBeatButtons(beatId) {
  if (beatId === lastBeatId) return;
  lastBeatId = beatId;
  document.querySelectorAll(".beat-button").forEach((button) => {
    button.classList.toggle("active", Boolean(beatId) && button.dataset.beat === beatId);
  });
}

function jumpToBeat(beatId) {
  const range = beatRanges[beatId];
  if (!range) return;
  progress = constrain(range.mid / max(1, lines.length - 1), 0.005, 1);
  playing = false;
  syncPlayButton();
  updateInsights(true);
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
  updateInsights();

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
    top: 88,
    bottom: height - 78,
  };
  plot.width = plot.right - plot.left;
  plot.height = plot.bottom - plot.top;
}

function drawNight() {
  clear();
  noStroke();
  fill(12, 28, 24, 168);
  rect(0, 0, width, height);

  for (let i = 0; i < 5; i += 1) {
    const y = map(i, 0, 4, plot.top, plot.bottom);
    const haze = [
      [151, 207, 166],
      [196, 225, 174],
      [241, 218, 150],
      [126, 191, 151],
      [186, 218, 184],
    ][i];
    fill(haze[0], haze[1], haze[2], 5);
    ellipse(plot.left + noise(i * 9.1) * plot.width, y, 470, 260);
  }

  randomSeed(13);
  for (let i = 0; i < 55; i += 1) {
    const x = random(width);
    const y = random(height);
    const pulse = 0.5 + 0.5 * sin(frameCount * 0.012 + i);
    fill(239, 231, 163, random(5, 14) * pulse);
    circle(x, y, random(0.5, 1.4));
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
  textSize(10);
  textAlign(CENTER, TOP);

  actSpans.forEach((span) => {
    const x = xForIndex(span.start);
    stroke(170, 207, 177, 28);
    strokeWeight(1);
    line(x, 48, x, plot.bottom + 8);

    noStroke();
    fill(190, 214, 186, 175);
    text(`ACT ${toRoman(span.act)}`, (x + xForIndex(span.end)) / 2, plot.bottom + 26);
  });

  stroke(170, 207, 177, 22);
  line(plot.right, 48, plot.right, plot.bottom + 8);
}

function drawLoverThreads() {
  LOVERS.forEach((lover, loverIndex) => {
    const visible = activeLover === "ALL" || activeLover === lover;
    const alpha = visible ? 1 : 0.12;
    const focused = activeLover === lover;

    drawLaneGuide(lover, loverIndex, alpha);
    drawRawTrail(lover, loverIndex, alpha, focused || activeLover === "ALL");
    drawLiteraryArc(lover, loverIndex, alpha, focused);
  });
}

function drawLaneGuide(lover, loverIndex, alpha) {
  const y = laneCenter(loverIndex);
  stroke(199, 223, 192, 18 * alpha);
  strokeWeight(1);
  line(plot.left, y, plot.right, y);

  noStroke();
  fill(241, 239, 211, 220 * alpha);
  textFont("Cormorant Garamond");
  textStyle(ITALIC);
  textSize(width < 800 ? 15 : 19);
  textAlign(RIGHT, CENTER);
  text(DISPLAY_NAME[lover], plot.left - 20, y - 1);
  textStyle(NORMAL);
}

function visibleArcs(lover) {
  const cutoff = progress * (lines.length - 1);
  return (arcsByLover[lover] || []).filter((arc) => arc.start <= cutoff);
}

function arcGeometry(arc, loverIndex) {
  const x0 = xForIndex(arc.start);
  const x1 = xForIndex(min(arc.end, floor(progress * (lines.length - 1))));
  const y = yForValence(arc.valence, loverIndex);
  return { x0, x1, y, mid: (x0 + x1) / 2 };
}

function drawRawTrail(lover, loverIndex, alpha, focus) {
  const cutoff = progress * (lines.length - 1);
  const points = byLover[lover].filter((point) => point.index <= cutoff);
  if (points.length < 2) return;

  const stride = focus ? 1 : 2;
  noFill();
  for (let i = stride; i < points.length; i += stride) {
    const previous = points[i - stride];
    const point = points[i];
    const ink = emotionColor((previous.valence + point.valence) / 2);
    ink.setAlpha((focus ? 48 : 18) * alpha);
    stroke(ink);
    strokeWeight(focus ? 1 : 0.7);
    line(
      xForIndex(previous.index),
      yForValence(previous.valence, loverIndex),
      xForIndex(point.index),
      yForValence(point.valence, loverIndex),
    );
  }
}

function drawLiteraryArc(lover, loverIndex, alpha, focus) {
  const arcs = visibleArcs(lover);
  if (!arcs.length) return;

  const geometries = arcs.map((arc) => ({ arc, ...arcGeometry(arc, loverIndex) }));

  for (let i = 0; i < geometries.length; i += 1) {
    const current = geometries[i];
    if (current.x1 <= current.x0 + 1) continue;

    drawVarianceBand(current, loverIndex, alpha, focus);

    const ink = emotionColor(current.arc.valence);
    ink.setAlpha(215 * alpha);
    stroke(ink);
    strokeWeight(focus ? 1.8 : 1.4);
    line(current.x0, current.y, current.x1, current.y);

    strokeWeight(1);
    line(current.x0, current.y - 5, current.x0, current.y + 5);
    line(current.x1, current.y - 5, current.x1, current.y + 5);

    if (i > 0) {
      const previous = geometries[i - 1];
      stroke(ink);
      strokeWeight(1);
      line(previous.x1, previous.y, previous.x1, current.y);

      if (abs(current.arc.delta || 0) > 0.025) {
        drawStepMark(
          previous.x1,
          previous.y,
          current.y,
          alpha,
          current.arc.delta < 0,
          current.arc.delta,
          focus,
        );
      }
    }

    drawIntensityTicks(current, alpha, focus);
    drawArcAnnotation(current, alpha, focus);
  }

  const last = geometries[geometries.length - 1];
  if (last && last.x1 > last.x0 + 2) {
    const ink = emotionColor(last.arc.valence);
    ink.setAlpha(190 * alpha);
    noFill();
    stroke(ink);
    strokeWeight(1);
    circle(last.x1, last.y, focus ? 9 : 7);
  }
}

function drawVarianceBand(geometry, loverIndex, alpha, focus) {
  const spread = max(geometry.arc.stdev, 0.02);
  const yTop = yForValence(geometry.arc.valence + spread, loverIndex);
  const yBottom = yForValence(geometry.arc.valence - spread, loverIndex);
  const band = emotionColor(geometry.arc.valence);
  band.setAlpha((focus ? 28 : 14) * alpha);
  noStroke();
  fill(band);
  rect(geometry.x0, min(yTop, yBottom), geometry.x1 - geometry.x0, abs(yBottom - yTop));
}

function drawStepMark(x, y0, y1, alpha, falling, delta, focus) {
  const midY = (y0 + y1) / 2;
  noStroke();
  fill(236, 214, 168, 175 * alpha);
  textFont("DM Mono");
  textSize(focus ? 10 : 11);
  textAlign(LEFT, CENTER);
  text(falling ? "↓" : "↑", x + 6, midY);
  if (focus && delta != null) {
    fill(200, 214, 178, 160 * alpha);
    textSize(9);
    text(signed(delta), x + 18, midY);
  }
}

function drawIntensityTicks(geometry, alpha, focus) {
  const energy = arousalEnergy(geometry.arc.arousal);
  if (energy < 0.4) return;

  const span = geometry.x1 - geometry.x0;
  const count = constrain(floor(map(energy, 0.4, 1, focus ? 2 : 1, focus ? 7 : 4)), 1, 8);
  const colorMark = emotionColor(geometry.arc.valence);
  colorMark.setAlpha(120 * alpha);
  stroke(colorMark);
  strokeWeight(0.8);

  for (let i = 1; i <= count; i += 1) {
    const x = geometry.x0 + (span * i) / (count + 1);
    const half = map(energy, 0.4, 1, 3, focus ? 8 : 5.5);
    line(x, geometry.y - half, x, geometry.y + half);
  }
}

function drawArcAnnotation(geometry, alpha, focus) {
  if (!geometry.arc.label) return;
  if (!focus && activeLover !== "ALL") return;
  if (!focus && geometry.arc.act !== 1 && geometry.arc.act !== 3) return;

  noStroke();
  fill(220, 230, 196, (focus ? 200 : 145) * alpha);
  textFont("Cormorant Garamond");
  textStyle(ITALIC);
  textSize(focus ? 15 : 12);
  textAlign(CENTER, TOP);
  text(geometry.arc.label, geometry.mid, geometry.y + 7);
  textStyle(NORMAL);

  if (focus) {
    fill(168, 196, 168, 160 * alpha);
    textFont("DM Mono");
    textSize(9);
    text(
      `μ ${signed(geometry.arc.valence)} · σ ${geometry.arc.stdev.toFixed(2)} · n=${geometry.arc.count}`,
      geometry.mid,
      geometry.y + 24,
    );
  }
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
  hovered = nearestArc();
  if (!hovered) {
    return;
  }

  const { arc, loverIndex, geometry, distance } = hovered;
  const colorMark = emotionColor(arc.valence);

  noFill();
  colorMark.setAlpha(map(distance, 0, 28, 220, 70));
  stroke(colorMark);
  strokeWeight(1.2);
  line(geometry.x0, geometry.y - 8, geometry.x0, geometry.y + 8);
  line(geometry.x1, geometry.y - 8, geometry.x1, geometry.y + 8);
  line(geometry.x0, geometry.y, geometry.x1, geometry.y);

  stroke(246, 220, 192, 55);
  line(constrain(mouseX, geometry.x0, geometry.x1), geometry.y + 10, constrain(mouseX, geometry.x0, geometry.x1), plot.bottom + 7);

  if (lastQuoteIndex !== arc.exemplar.index) {
    updateQuote(arc);
    lastQuoteIndex = arc.exemplar.index;
  }
}

function nearestArc() {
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

    visibleArcs(lover).forEach((arc) => {
      const geometry = arcGeometry(arc, loverIndex);
      if (geometry.x1 <= geometry.x0 + 1) return;
      const along = mouseX >= geometry.x0 - 8 && mouseX <= geometry.x1 + 8;
      if (!along) return;
      const distance = abs(mouseY - geometry.y);
      if (!best || distance < best.distance) {
        best = { arc, lover, loverIndex, geometry, distance };
      }
    });
  });

  return best && best.distance < 28 ? best : null;
}

function updateQuote(arc) {
  const speaker = document.getElementById("quote-speaker");
  const location = document.getElementById("quote-location");
  const quote = document.getElementById("quote-text");
  const valence = document.getElementById("quote-valence");
  const arousal = document.getElementById("quote-arousal");
  const card = document.getElementById("quote-card");
  const line = arc.exemplar;

  speaker.textContent = `${DISPLAY_NAME[line.player]} · ${arc.label}`;
  location.textContent = [
    `ACT ${toRoman(arc.act)}`,
    `n=${arc.count}`,
    `μ=${signed(arc.valence)}`,
    `σ=${arc.stdev.toFixed(2)}`,
    arc.delta == null ? null : `Δ=${signed(arc.delta)}`,
  ]
    .filter(Boolean)
    .join(" · ");
  quote.textContent = `“${line.text.trim()}”`;
  valence.textContent = signed(arc.valence);
  arousal.textContent = signed(arc.arousal);
  card.style.borderColor = colorToCss(emotionColor(arc.valence), 0.35);
}

function xForIndex(index) {
  return map(index, 0, max(1, lines.length - 1), plot.left, plot.right);
}

function laneCenter(loverIndex) {
  return map(loverIndex, 0, LOVERS.length - 1, plot.top + 28, plot.bottom - 34);
}

function yForValence(valence, loverIndex) {
  const laneGap = plot.height / LOVERS.length;
  const amplitude = laneGap * 0.34;
  return laneCenter(loverIndex) - constrain(valence / 0.35, -1, 1) * amplitude;
}

function arousalEnergy(arousal) {
  // Map calm → subdued, intense → bright: 0..1 from typical arousal range
  return constrain(map(arousal, -0.45, 0.55, 0.15, 1), 0.15, 1);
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
    activeLover = hovered.lover;
    syncCharacterButtons();
    updateInsights(true);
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
    updateInsights(true);
  }
}

function windowResized() {
  const holder = document.getElementById("canvas-wrap");
  resizeCanvas(holder.clientWidth, holder.clientHeight);
}

function bindControls() {
  document.querySelectorAll(".character-button").forEach((button) => {
    button.addEventListener("click", () => {
      activeLover = button.dataset.character;
      syncCharacterButtons();
      updateInsights(true);
    });
  });

  document.querySelectorAll(".beat-button").forEach((button) => {
    button.addEventListener("click", () => jumpToBeat(button.dataset.beat));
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
