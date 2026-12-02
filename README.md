# Continuity Lab

Review storyboard stills before turning them into video. Open `index.html` in a browser. The demo runs offline with its bundled sample images and browser-native file decoding.

## Try it

- Select a storyboard to compare its alternate take with the original.
- Switch to **Difference map** and adjust the threshold to see where the frames diverge.
- Select another frame and use **Set as reference** to change the baseline.
- Drag the thumbnails or use the move buttons to change the order.
- Use **Add images** to open your own storyboard stills. Your images and edits stay in the current browser session.

| Storyboard | Style | Different camera angle |
| --- | --- | --- |
| The Last Accession | Live-action film stills | [Archive entrance in profile](assets/05-arrival-profile.png) |
| A Light on Ceres | Cut-paper miniatures | [Orange beacon from below](assets/11-beacon-angle.png) |
| The Missing Recipe | Watercolor illustration | [Recipe at counter height](assets/21-recipe-angle.png) |
| Last Train Home | Pixel art | [Train arriving from across the tracks](assets/31-train-reverse.png) |
| Night Shift at Tern Lock | Scratchboard engraving | [Compass rose on a floodgate door](assets/40-tern-lock.png) |
| The Night Receiver | Stop-motion clay miniatures | [Blue lightning-bolt badge on a radio](assets/50-night-receiver.png) |
| The Last Pollinator | Risograph print | [Vermilion triangle on a planter](assets/60-last-pollinator.png) |

The three new storyboards open on the reference and the missing-detail take. Select the intact alternate angle to see the same detail from a different viewpoint. These are visual comparisons.

### Labeled story sequences

Choose one of the three **Story sequence** entries in the storyboard picker. Each follows six successive beats and marks the tracked detail as visible, hidden, or missing. The filmstrip shows the reviewed labels. The sequence opens with its reference frame and the first missing-detail beat.

See [the fixture guide](assets/sequences/README.md) for the machine-readable labels, normalized regions, and evaluation notes.

### Try the subway challenge

Select **Last Train Home** to compare the platform view with the reverse view of the same arrival. The **Cab window check** should show three visible windows in both frames. Keep **Train arrives** as the reference and select **Across the tracks · Take B**. The verifier reports the missing right window and outlines the corresponding position in both views.

The demo uses four manually placed corners around the cab's window band in each angle. A homography maps the same three window slots into each shot. Cyan coverage in each slot decides whether a window is present, absent, or uncertain. The check runs on the three annotated train stills. The regular similarity tools remain available for other frames and imports.

## How the comparison works

The analyzer samples both entire frames on a 96 × 54 grid. Color palette is the overlap of soft-binned RGB histograms. Structure is the mean of local luminance SSIM scores. The difference map shows weighted RGB differences at matching normalized coordinates. Its threshold controls the displayed changed area, while the other scores stay fixed. Whole-frame scores reflect camera changes as well as continuity changes. For alternate angles, inspect the previews for details that carry over. For matching angles, the difference map can pinpoint smaller changes.

Open `tests/metrics.html` to verify the metrics with deterministic synthetic fixtures. If you change the bundled PNGs, run `python3 build_offline.py`. The generated data URLs let the browser read sample pixels when opened from a local file.

## Artwork

The included storyboard art was created with built-in image generation. The four-panel sheets are displayed one quadrant at a time in the app. [Generation prompts](assets/PROMPTS.md).
