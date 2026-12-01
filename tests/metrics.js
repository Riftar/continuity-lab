"use strict";

const {WIDTH, HEIGHT, metrics, changedFraction, measureCabWindows} = StoryboardAnalysis;
const assertions = [];
function check(description, condition) {
  assertions.push({description, condition});
}
function frame(colorAt) {
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      data.set([...colorAt(x, y), 255], 4 * (y * WIDTH + x));
    }
  }
  return data;
}

const slate = frame(() => [15, 30, 45]);
const orange = frame(() => [255, 90, 0]);
const same = metrics(slate, slate);
check("Identical frames score 100% for palette and structure", Math.abs(same.palette - 100) < 1e-8 && Math.abs(same.structure - 100) < 1e-8);
check("Identical frames produce an empty difference map", changedFraction(same.difference, 8) === 0);
const different = metrics(slate, orange);
check("Distinct flat colors register as a full-frame difference", changedFraction(different.difference, 32) === 1);
check("Swapping reference and current keeps the scores symmetric",
  metrics(orange, slate).structure === different.structure && metrics(orange, slate).palette === different.palette);

const striped = frame(x => x < WIDTH / 2 ? [10, 10, 10] : [225, 225, 225]);
const mirrored = frame(x => x >= WIDTH / 2 ? [10, 10, 10] : [225, 225, 225]);
const moved = metrics(striped, mirrored);
check("Equal color distributions retain full palette similarity", moved.palette >= 99.99);
check("Moving features with the same palette lowers structure similarity", moved.structure < 20);

const patch = frame((x, y) => x < WIDTH / 4 && y < HEIGHT / 3 ? [255, 255, 255] : [15, 30, 45]);
const local = metrics(slate, patch);
check("A patch flags exactly one twelfth of the pixels",
  changedFraction(local.difference, 32) === 1 / 12 && local.difference[0] > 32 &&
  local.difference[local.difference.length - 1] === 0);
check("Raising the threshold cannot expand the changed area",
  changedFraction(local.difference, 96) <= changedFraction(local.difference, 8));

function modelCab(left, top, width, height, rightPane) {
  const pixels = frame((x, y) => {
    const u = (x + .5 - left) / width, v = (y + .5 - top) / height;
    if (v < .1 || v > .7) return [10, 20, 35];
    const glass = (u >= .05 && u <= .23) || (u >= .4 && u <= .6) ||
      (u >= .78 && u <= .96 && (rightPane === "full" || (rightPane === "partial" && v < .29)));
    return glass ? [30, 150, 185] : [10, 20, 35];
  });
  const corners = [[left, top], [left + width, top], [left + width, top + height], [left, top + height]]
    .map(([x, y]) => [x / WIDTH, y / HEIGHT]);
  return measureCabWindows(pixels, WIDTH, HEIGHT, corners)
    .map(slot => slot.state).join(",");
}

check("The window verifier accepts all windows when the cab shifts and scales",
  modelCab(4, 3, 78, 40, "full") === "present,present,present" &&
  modelCab(25, 18, 64, 32, "full") === "present,present,present");
check("A missing right window is detected at the shifted angle",
  modelCab(25, 18, 64, 32, "empty") === "present,present,absent");
check("Ambiguous cyan coverage is kept separate from a missing window",
  modelCab(25, 18, 64, 32, "partial") === "present,present,uncertain");

const report = assertions.map(({description, condition}) => (condition ? "PASS " : "FAIL ") + description).join("\n");
const passed = assertions.every(entry => entry.condition);
const results = document.getElementById("results");
results.textContent = report;
results.dataset.result = passed ? "passed" : "failed";
if (!passed) throw new Error(report);
