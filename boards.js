"use strict";

// Corner order is top-left, top-right, bottom-right, bottom-left,
// measured within the individual frame (after cropping a contact sheet).
const trainCab = {
  train: [[560, 179], [757, 179], [759, 258], [561, 255]]
    .map(([x, y]) => [x / 836, y / 470]),
  reverse: [[397, 386], [731, 403], [719, 564], [383, 534]]
    .map(([x, y]) => [x / 1672, y / 941]),
};

function detailFrames(source, titles) {
  const takes = [
    {id: "establishing", shot: 1, angle: "wide", detail: "Shot 1 · Establishing view"},
    {id: "reference", shot: 2, angle: "front", detail: "Shot 2 · Reference angle"},
    {id: "angle", shot: 2, angle: "three-quarter", detail: "Shot 2 · Alternate angle"},
    {id: "missing", shot: 2, angle: "three-quarter", detail: "Shot 2 · Missing-detail take"},
  ];
  return takes.map((take, quadrant) => ({...take, source, title: titles[quadrant], quadrant}));
}

const STORYBOARDS = [
  {
    id: "archive", title: "The Last Accession", style: "Live-action film stills",
    summary: "An archivist follows a brass key into a locked municipal archive.",
    reference: "arrive", compare: "navy",
    frames: [
      {id: "arrive", title: "Archive entrance", source: "assets/01-arrival.png", shot: 1, angle: "original", detail: "Shot 1 · Original take"},
      {id: "key", title: "The key handoff", source: "assets/02-key.png", detail: "Shot 2 · Story frame"},
      {id: "door", title: "At the archive door", source: "assets/03-door.png", detail: "Shot 3 · Story frame"},
      {id: "envelope", title: "The sealed envelope", source: "assets/04-envelope.png", detail: "Shot 4 · Story frame"},
      {id: "navy", title: "Navy raincoat", source: "assets/01-arrival-navy.png", shot: 1, angle: "original", detail: "Shot 1 · Alternate take"},
      {id: "profile", title: "Entrance in profile", source: "assets/05-arrival-profile.png", shot: 1, angle: "profile", detail: "Shot 1 · Side angle"},
    ],
  },
  {
    id: "orbit", title: "A Light on Ceres", style: "Cut-paper miniatures",
    summary: "A stranded astronaut signals a rescue craft from a crater rim.",
    reference: "beacon", compare: "cyan",
    sheet: "assets/10-orbit.png",
    shots: ["Crater rim", "Emergency beacon", "Rescue signal", "Cyan beacon"],
    ids: ["crater", "beacon", "rescue", "cyan"],
    angleTakes: [
      {id: "beacon-angle", title: "Beacon from below", source: "assets/11-beacon-angle.png", shot: 2, angle: "low", detail: "Shot 2 · Low side angle"},
    ],
  },
  {
    id: "bakery", title: "The Missing Recipe", style: "Watercolor illustration",
    summary: "A baker opens the shop, then finds a missing recipe by the bread.",
    reference: "recipe", compare: "missing",
    sheet: "assets/20-bakery.png",
    shots: ["Bakery at dawn", "Recipe on the counter", "By the bread", "Empty counter"],
    ids: ["dawn", "recipe", "bread", "missing"],
    angleTakes: [
      {id: "recipe-angle", title: "Recipe at counter height", source: "assets/21-recipe-angle.png", shot: 2, angle: "counter", detail: "Shot 2 · Counter-level angle"},
    ],
  },
  {
    id: "subway", title: "Last Train Home", style: "Pixel art",
    summary: "A commuter watches the last train arrive. Compare the cab across views.",
    reference: "train", compare: "train-reverse",
    sheet: "assets/30-subway.png",
    shots: ["Platform wait", "Red signal", "Train arrives", "Green signal"],
    ids: ["wait", "signal", "train", "green"],
    angleTakes: [
      {id: "train-reverse", title: "Across the tracks", source: "assets/31-train-reverse.png", shot: 3, angle: "reverse", cab: trainCab.reverse, detail: "Shot 3 · Reverse angle"},
      {id: "train-alt", title: "Across the tracks · Take B", source: "assets/32-train-window.png", shot: 3, angle: "reverse", cab: trainCab.reverse, detail: "Shot 3 · Alternate take"},
    ],
  },
  {
    id: "tern-lock", title: "Night Shift at Tern Lock", style: "Scratchboard engraving",
    summary: "A lockkeeper crosses the floodgate. Look for the compass rose on the maintenance door.",
    reference: "reference", compare: "missing",
    frames: detailFrames("assets/40-tern-lock.png", [
      "Approaching the gatehouse", "Compass rose on the door", "Door from the side", "Blank door panel",
    ]),
  },
  {
    id: "night-receiver", title: "The Night Receiver", style: "Stop-motion clay miniatures",
    summary: "A technician checks a hillside radio station. Look for the blue bolt above the receiver's knobs.",
    reference: "reference", compare: "missing",
    frames: detailFrames("assets/50-night-receiver.png", [
      "Inside the radio room", "Receiver face", "Receiver from below", "Receiver without its badge",
    ]),
  },
  {
    id: "pollinator", title: "The Last Pollinator", style: "Risograph print",
    summary: "A gardening robot tends a rooftop greenhouse. Look for the triangle above the planter handle.",
    reference: "reference", compare: "missing",
    frames: detailFrames("assets/60-last-pollinator.png", [
      "Rooftop greenhouse", "Planter face", "Planter from above", "Planter without its marker",
    ]),
  },
  ...STORY_SEQUENCE_LABELS.sequences.map(sequence => ({
    id: sequence.id,
    title: sequence.title + " · Story sequence",
    style: sequence.style,
    summary: sequence.summary,
    reference: sequence.reference,
    compare: sequence.compare,
    frames: sequence.shots.map(shot => ({
      id: shot.id, title: shot.title, source: sequence.source, quadrant: shot.panel,
      sheetGrid: sequence.sheetGrid, shot: shot.order, angle: shot.viewpoint,
      detail: "Shot " + shot.order + " · " + shot.state,
    })),
  })),
].map(board => {
  if (!board.sheet) return board;
  const frames = board.shots.map((title, index) => ({
    id: board.ids[index], title, source: board.sheet, quadrant: index,
    shot: index === 3 ? 2 : index + 1, angle: "original",
    cab: board.ids[index] === "train" ? trainCab.train : undefined,
    detail: index === 3 ? "Shot 2 · Alternate take" : "Shot " + (index + 1) + " · Story frame",
  }));
  return {...board, frames: [...frames, ...board.angleTakes]};
});
