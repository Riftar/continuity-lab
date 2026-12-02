"use strict";

const $ = id => document.getElementById(id);
const samples = new Map();
const imports = new Set();
const workspace = {id: "workspace", title: "My storyboard", style: "Local files",
  summary: "Add stills from your device to review them together.", frames: []};
const boards = [...STORYBOARDS, workspace];
const states = new Map(boards.map(board => [board.id, newCut(board)]));
const {WIDTH, HEIGHT, metrics, changedFraction, measureCabWindows} = StoryboardAnalysis;
const sampleCanvas = Object.assign(document.createElement("canvas"), {width: WIDTH, height: HEIGHT});
const sampleContext = sampleCanvas.getContext("2d", {willReadFrequently: true});
const cabCanvas = Object.assign(document.createElement("canvas"), {width: 320, height: 180});
const cabContext = cabCanvas.getContext("2d", {willReadFrequently: true});
let board = boards[0];
let cut = states.get(board.id);
let latest = null;
let revision = 0;
let nextId = 1;

function newCut(board) {
  return {frames: [...board.frames], reference: board.reference, selected: board.compare, threshold: 32};
}

function sourceFor(frame) {
  return location.protocol === "file:"
    ? (OFFLINE_IMAGES[frame.source] || SEQUENCE_IMAGES[frame.source] || frame.source)
    : frame.source;
}

function crop(image, frame) {
  const {naturalWidth: width, naturalHeight: height} = image;
  if (frame.quadrant === undefined) return [0, 0, width, height];
  const [columns, rows] = frame.sheetGrid ?? [2, 2];
  const tileWidth = Math.floor(width / columns), tileHeight = Math.floor(height / rows);
  return [frame.quadrant % columns * tileWidth, Math.floor(frame.quadrant / columns) * tileHeight,
    tileWidth, tileHeight];
}

function getImage(source) {
  if (!samples.has(source)) {
    const pending = new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("This image could not be opened."));
      image.src = source;
    });
    samples.set(source, pending);
    pending.catch(() => samples.delete(source));
  }
  return samples.get(source);
}

function sample(frame, context = sampleContext) {
  const {width, height} = context.canvas;
  context.fillStyle = "#11161d";
  context.fillRect(0, 0, width, height);
  context.drawImage(frame.image, ...frame.bounds, 0, 0, width, height);
  return context.getImageData(0, 0, width, height).data;
}

function paint(canvas, frame) {
  const width = canvas.width, height = canvas.height;
  const [, , sourceWidth, sourceHeight] = frame.bounds;
  const scale = Math.min(width / sourceWidth, height / sourceHeight);
  const box = [(width - sourceWidth * scale) / 2, (height - sourceHeight * scale) / 2,
    sourceWidth * scale, sourceHeight * scale];
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, width, height);
  context.drawImage(frame.image, ...frame.bounds, ...box);
  return box;
}

function paintMap(comparison) {
  const canvas = $("difference-image");
  const [x, y, w, h] = paint(canvas, comparison.current);
  const context = canvas.getContext("2d");
  const tolerance = cut.threshold;

  comparison.result.difference.forEach((delta, index) => {
    if (delta <= tolerance) return;
    const alpha = Math.min(.82, .28 + (delta - tolerance) / 145);
    context.fillStyle = "rgba(255,156,56," + alpha + ")";
    context.fillRect(x + index % WIDTH * w / WIDTH, y + Math.floor(index / WIDTH) * h / HEIGHT,
                     w / WIDTH + .55, h / HEIGHT + .55);
  });
}

function markSlot(canvas, box, slot) {
  const [x, y, width, height] = box;
  const context = canvas.getContext("2d");
  context.save();
  context.beginPath();
  for (const [u, v] of slot.outline) context.lineTo(x + u * width, y + v * height);
  context.closePath();
  context.lineWidth = 2;
  context.strokeStyle = "#ffb66d";
  context.setLineDash([4, 3]);
  context.stroke();
  context.restore();
}

function showCabCheck(reference, selected, base, current, boxes) {
  if (!reference.cab || !selected.cab) return;
  const [first, second] = [[base, reference.cab], [current, selected.cab]].map(([frame, corners]) =>
    measureCabWindows(sample(frame, cabContext), cabCanvas.width, cabCanvas.height, corners));

  const count = slots => slots.filter(slot => slot.state === "present").length;
  const uncertain = [...first, ...second].some(slot => slot.state === "uncertain");
  $("cab-reference-count").textContent = count(first);
  $("cab-selected-count").textContent = count(second);
  $("cab-counts").hidden = uncertain;
  $("cab-check").hidden = false;

  if (uncertain) {
    $("cab-check").dataset.result = "uncertain";
    $("cab-status").textContent = "Window check inconclusive.";
    return;
  }

  const changed = first.map((slot, index) => slot.state === second[index].state ? -1 : index)
    .filter(index => index >= 0);
  $("cab-check").dataset.result = changed.length ? "changed" : "match";
  $("cab-status").textContent = changed.length ? changed.map(index =>
    (first[index].name[0].toUpperCase() + first[index].name.slice(1)) + " window " +
    (second[index].state === "absent" ? "missing" : "added")).join(", ") + "." :
    "Cab windows match.";

  for (const index of changed) {
    markSlot($("reference-image"), boxes.reference, first[index]);
    markSlot($("selected-image"), boxes.selected, second[index]);
  }
}

function showMetric(name, value) {
  $(name + "-value").value = value === null ? "—" : value.toFixed(1) + "%";
  $(name + "-bar").value = value ?? 0;
}

function showScores() {
  $("threshold").value = cut.threshold;
  $("threshold-value").value = cut.threshold;
  $("threshold").disabled = !latest;
  if (!latest) {
    for (const name of ["palette", "structure", "area"]) showMetric(name, null);
    return;
  }
  const {result} = latest;
  showMetric("palette", result.palette);
  showMetric("structure", result.structure);
  showMetric("area", 100 * changedFraction(result.difference, cut.threshold));
  if (!$("map-wrap").hidden) paintMap(latest);
}

async function compare() {
  const request = ++revision;
  latest = null;
  $("cab-check").hidden = true;
  const reference = cut.frames.find(frame => frame.id === cut.reference);
  const selected = cut.frames.find(frame => frame.id === cut.selected);
  $("pin").disabled = !selected || reference === selected;
  $("heat").disabled = !reference || !selected;
  $("comparison-state").textContent = reference ? "Loading comparison…" : "Add two or more images to start a comparison.";
  for (const [id, frame] of [["reference", reference], ["selected", selected]]) {
    $(id + "-name").textContent = frame?.title ?? "No frame selected";
    $(id + "-size").textContent = "";
    const canvas = $(id + "-image");
    canvas.setAttribute("aria-label", frame?.title ?? "No frame selected");
    canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
  }
  const map = $("difference-image");
  map.getContext("2d").clearRect(0, 0, map.width, map.height);
  showScores();
  if (!reference || !selected) return;

  try {
    const [base, current] = await Promise.all([reference, selected].map(async frame => {
      const image = await getImage(sourceFor(frame));
      return {image, bounds: crop(image, frame)};
    }));
    if (request !== revision) return;

    const boxes = {};
    for (const [id, frame] of [["reference", base], ["selected", current]]) {
      boxes[id] = paint($(id + "-image"), frame);
      $(id + "-size").textContent = frame.bounds.slice(2).join(" × ");
    }

    const result = metrics(sample(base), sample(current));
    latest = {result, current};
    const [, , aw, ah] = base.bounds, [, , bw, bh] = current.bounds;
    let note = "Scores compare pixels across the full frame.";
    if (reference === selected) {
      note = "Comparing a frame with itself.";
    } else if (reference.shot !== undefined && reference.shot === selected.shot &&
               reference.angle !== selected.angle) {
      note = "Same moment from different angles. Use the previews to judge continuity.";
    } else if (Math.abs(aw / ah - bw / bh) > .02) {
      note = "Aspect ratios differ. Scores compare normalized image coordinates.";
    }
    $("comparison-state").textContent = note;
    showCabCheck(reference, selected, base, current, boxes);
    showScores();
  } catch {
    if (request !== revision) return;
    $("comparison-state").textContent = "One of the images could not be analyzed. Try a PNG or JPEG.";
  }
}

function move(frameId, toIndex) {
  const from = cut.frames.findIndex(frame => frame.id === frameId);
  if (from < 0 || toIndex < 0 || toIndex >= cut.frames.length || from === toIndex) return;
  const [frame] = cut.frames.splice(from, 1);
  cut.frames.splice(toIndex, 0, frame);
  renderStrip();
}

function renderStrip(focusId) {
  const strip = $("filmstrip");
  const scroll = strip.scrollLeft;
  const selected = cut.frames.findIndex(frame => frame.id === cut.selected);
  $("move-left").disabled = selected <= 0;
  $("move-right").disabled = selected < 0 || selected >= cut.frames.length - 1;
  const fragment = document.createDocumentFragment();
  let focused;
  for (const [index, frame] of cut.frames.entries()) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "frame";
    button.draggable = true;
    button.setAttribute("aria-pressed", String(frame.id === cut.selected));

    const thumb = document.createElement("span");
    thumb.className = "thumb";
    thumb.setAttribute("aria-hidden", "true");
    thumb.style.backgroundImage = 'url("' + sourceFor(frame) + '")';
    if (frame.quadrant === undefined) {
      thumb.style.backgroundSize = "contain";
      thumb.style.backgroundPosition = "center";
    } else {
      const [columns, rows] = frame.sheetGrid ?? [2, 2];
      thumb.style.backgroundSize = (columns * 100) + "% " + (rows * 100) + "%";
      thumb.style.backgroundPosition = (frame.quadrant % columns * 100 / (columns - 1)) + "% " +
        (Math.floor(frame.quadrant / columns) * 100 / (rows - 1)) + "%";
    }

    const title = document.createElement("span");
    title.className = "name";
    title.textContent = frame.title;
    const detail = document.createElement("span");
    detail.className = "detail";
    detail.textContent = frame.id === cut.reference ? "Reference · " + frame.detail : frame.detail;
    button.append(thumb, title, detail);

    button.addEventListener("click", () => {
      cut.selected = frame.id;
      renderStrip(frame.id);
      compare();
    });
    button.addEventListener("dragstart", event => {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("application/x-continuity-frame", frame.id);
    });
    button.addEventListener("dragover", event => {
      if (Array.from(event.dataTransfer.types).includes("application/x-continuity-frame")) event.preventDefault();
    });
    button.addEventListener("drop", event => {
      event.preventDefault();
      move(event.dataTransfer.getData("application/x-continuity-frame"), index);
    });

    if (frame.id === focusId) focused = button;
    item.append(button);
    fragment.append(item);
  }
  strip.replaceChildren(fragment);
  strip.scrollLeft = scroll;
  focused?.focus({preventScroll: true});
}

function enter(boardId) {
  board = boards.find(item => item.id === boardId);
  cut = states.get(boardId);
  if (!cut.reference) setView(false);
  $("story").value = boardId;
  $("frames-title").textContent = board.title;
  $("board-description").textContent = board.style + " · " + board.summary;
  renderStrip();
  compare();
}

function setView(map) {
  $("pair").setAttribute("aria-pressed", String(!map));
  $("heat").setAttribute("aria-pressed", String(map));
  $("image-pair").hidden = map;
  $("map-wrap").hidden = !map;
  if (map && latest) paintMap(latest);
}

for (const item of boards) $("story").add(new Option(item.title, item.id));
$("story").addEventListener("change", event => enter(event.target.value));
$("heat").addEventListener("click", () => setView(true));
$("pair").addEventListener("click", () => setView(false));
$("threshold").addEventListener("input", event => {
  cut.threshold = Number(event.target.value);
  showScores();
});
$("pin").addEventListener("click", () => {
  cut.reference = cut.selected;
  renderStrip();
  compare();
});
$("move-left").addEventListener("click", () =>
  move(cut.selected, cut.frames.findIndex(frame => frame.id === cut.selected) - 1));
$("move-right").addEventListener("click", () =>
  move(cut.selected, cut.frames.findIndex(frame => frame.id === cut.selected) + 1));
$("reset").addEventListener("click", () => {
  if (board === workspace) {
    for (const source of imports) {
      URL.revokeObjectURL(source);
      samples.delete(source);
    }
    imports.clear();
  }
  states.set(board.id, newCut(board));
  setView(false);
  enter(board.id);
});
$("add").addEventListener("click", () => $("images").click());
$("images").addEventListener("change", async event => {
  const files = Array.from(event.target.files);
  event.target.value = "";
  const added = [];
  for (const file of files) {
    const source = URL.createObjectURL(file);
    try {
      await getImage(source);
      imports.add(source);
      added.push({
        id: "upload-" + nextId++, title: file.name, source, detail: "Local image",
      });
    } catch {
      URL.revokeObjectURL(source);
    }
  }
  if (added.length === 0) {
    if (files.length) $("comparison-state").textContent = "No supported images could be opened.";
    return;
  }
  const own = states.get(workspace.id);
  own.frames.push(...added);
  own.reference ||= own.frames[0].id;
  own.selected = (own.frames.find(frame => frame.id !== own.reference) ?? own.frames[0]).id;
  enter(workspace.id);
});

enter(board.id);
