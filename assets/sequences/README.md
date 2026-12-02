# Labeled continuity sequences

Three original image-generated sequences for exercising a continuity detector. Each follows six distinct story beats with two visible, two hidden and two missing observations of a single detail.

| Sequence | Medium | Tracked detail |
| --- | --- | --- |
| [Night Shift at Tern Lock](tern-lock.jpg) | Scratchboard engraving | Compass rose on a gatehouse door |
| [The Night Receiver](night-receiver.jpg) | Stop-motion clay miniatures | Blue lightning-bolt badge on a radio |
| [The Last Pollinator](pollinator.jpg) | Risograph print | Red triangle on a planter |

## Use the labels

Read [labels.json](labels.json) as the answer key. Each sequence points to a contact sheet relative to the repository root. Crop each shot from the two-column, three-row grid. Panel indices are zero-based in row-major order. Each tile is the image width divided by two and height divided by three, rounded down. Shot order is one-based.

Start with the shot named in `reference` and use its `expectedRegion` as the input annotation. For subsequent shots, score the engine's predicted state against `state` and use `expectedRegion` to check localization on visible and missing shots. Use hidden regions as diagnostic estimates. Regions are `[left, top, width, height]` in normalized coordinates relative to the cropped shot. Visible regions bound the detail. Hidden and missing regions estimate where the detail belongs using the surrounding surface. These estimates are approximate boxes.

- `visible` means the detail is present and identifiable.
- `hidden` means an object in front of the carrier blocks the expected position. The image gives no direct evidence about whether the detail behind it is still present.
- `missing` means the expected position is exposed and the detail is absent.

The detail is expected to stay present throughout each story. The `evidence` field records what was checked by eye. For sequence scoring, keep the original shot order. For pairwise scoring, the three reference shots and their respective five later shots provide 15 reference-to-shot pairs. Do not pass the target labels or notes to the detector.

These are small development fixtures. Keep all images sharing a `sceneGroup`, including the earlier four-panel studies of the same scenes, in one evaluation partition. Get independent performance numbers from new held-out scenes. See the [generation prompts](../PROMPTS.md#six-beat-continuity-sequences).
