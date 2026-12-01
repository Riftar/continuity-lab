"use strict";

const StoryboardAnalysis = (() => {
  const WIDTH = 96;
  const HEIGHT = 54;

  function metrics(reference, current, width = WIDTH, height = HEIGHT) {
    if (reference.length !== width * height * 4 || current.length !== reference.length) {
      throw new Error("Both samples must have matching dimensions.");
    }

    // Soft RGB histograms avoid hard jumps for colors near bin boundaries.
    const steps = 5;
    const histogramA = new Float64Array(steps ** 3);
    const histogramB = new Float64Array(steps ** 3);
    const luminanceA = new Float64Array(width * height);
    const luminanceB = new Float64Array(width * height);
    const difference = new Float64Array(width * height);

    function add(histogram, r, g, b) {
      const scaled = [r, g, b].map(value => value / 255 * (steps - 1));
      const bin = scaled.map(value => Math.floor(value));
      const mix = scaled.map((value, index) => value - bin[index]);
      for (let offset = 0; offset < 8; offset += 1) {
        let weight = 1;
        let index = 0;
        for (let axis = 0; axis < 3; axis += 1) {
          const upper = (offset >> axis) & 1;
          weight *= upper ? mix[axis] : 1 - mix[axis];
          index = index * steps + bin[axis] + upper;
        }
        if (weight > 0) histogram[index] += weight;
      }
    }

    for (let index = 0; index < difference.length; index += 1) {
      const p = index * 4;
      const [ar, ag, ab] = reference.subarray(p, p + 3);
      const [br, bg, bb] = current.subarray(p, p + 3);
      add(histogramA, ar, ag, ab);
      add(histogramB, br, bg, bb);
      luminanceA[index] = .2126 * ar + .7152 * ag + .0722 * ab;
      luminanceB[index] = .2126 * br + .7152 * bg + .0722 * bb;
      difference[index] = Math.sqrt(.30 * (ar - br) ** 2 + .50 * (ag - bg) ** 2 + .20 * (ab - bb) ** 2);
    }
    let palette = 0;
    for (let index = 0; index < histogramA.length; index += 1) {
      palette += Math.min(histogramA[index], histogramB[index]);
    }

    // Local SSIM scores the arrangement of light and dark features in a frame.
    const c1 = (0.01 * 255) ** 2;
    const c2 = (0.03 * 255) ** 2;
    let structure = 0;
    let blocks = 0;
    for (let y = 0; y < height; y += 9) {
      for (let x = 0; x < width; x += 8) {
        let a = 0, b = 0, aa = 0, bb = 0, ab = 0, count = 0;
        for (let row = y; row < Math.min(y + 9, height); row += 1) {
          for (let col = x; col < Math.min(x + 8, width); col += 1) {
            const index = row * width + col;
            const first = luminanceA[index], second = luminanceB[index];
            a += first;
            b += second;
            aa += first * first;
            bb += second * second;
            ab += first * second;
            count += 1;
          }
        }
        const firstMean = a / count, secondMean = b / count;
        const firstVariance = Math.max(0, aa / count - firstMean ** 2);
        const secondVariance = Math.max(0, bb / count - secondMean ** 2);
        const covariance = ab / count - firstMean * secondMean;
        structure += ((2 * firstMean * secondMean + c1) * (2 * covariance + c2)) /
          ((firstMean ** 2 + secondMean ** 2 + c1) * (firstVariance + secondVariance + c2));
        blocks += 1;
      }
    }

    return {
      palette: Math.max(0, Math.min(100, 100 * palette / difference.length)),
      structure: Math.max(0, Math.min(100, 100 * structure / blocks)),
      difference,
    };
  }

  function changedFraction(difference, tolerance) {
    return difference.reduce((count, value) => count + Number(value > tolerance), 0) / difference.length;
  }

  // A homography maps the unit square onto the window band seen in each shot.
  function projectCab(corners) {
    const [[ax, ay], [bx, by], [cx, cy], [dx, dy]] = corners;
    const x1 = bx - cx, x2 = dx - cx, x3 = ax - bx + cx - dx;
    const y1 = by - cy, y2 = dy - cy, y3 = ay - by + cy - dy;
    const determinant = x1 * y2 - x2 * y1;
    const g = (x3 * y2 - x2 * y3) / determinant;
    const h = (x1 * y3 - x3 * y1) / determinant;
    return (u, v) => {
      const w = 1 + g * u + h * v;
      return [
        (ax + (bx - ax + g * bx) * u + (dx - ax + h * dx) * v) / w,
        (ay + (by - ay + g * by) * u + (dy - ay + h * dy) * v) / w,
      ];
    };
  }

  function measureCabWindows(pixels, width, height, corners) {
    const project = projectCab(corners);
    const slots = [["left", .075, .20], ["center", .43, .58], ["right", .80, .94]];
    const top = .16, bottom = .63;
    return slots.map(([name, start, end]) => {
      let cyan = 0;
      const columns = 10, rows = 12;
      for (let row = 0; row < rows; row += 1) {
        for (let col = 0; col < columns; col += 1) {
          const u = start + (end - start) * (col + .5) / columns;
          const v = top + (bottom - top) * (row + .5) / rows;
          const [x, y] = project(u, v);
          const i = 4 * (Math.floor(y * height) * width + Math.floor(x * width));
          const red = pixels[i], green = pixels[i + 1], blue = pixels[i + 2];
          if (green >= 68 && green - red >= 35 && blue >= green - 15) cyan += 1;
        }
      }
      const ratio = cyan / (rows * columns);
      const state = ratio >= .40 ? "present" : ratio <= .15 ? "absent" : "uncertain";
      return {name, state, outline: [project(start, top), project(end, top),
                                     project(end, bottom), project(start, bottom)]};
    });
  }

  return {WIDTH, HEIGHT, metrics, changedFraction, measureCabWindows};
})();
