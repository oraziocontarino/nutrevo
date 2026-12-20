/**
 * The sweep guide: one drawing, both platforms.
 *
 * `BarcodeScanner` overhauls the static white frame with an animated guide
 * that teaches the gesture the pipeline actually uses — turn the pack slowly,
 * keep the phone still (`docs/tech/SCAN-SWEEP.md`, «L'animazione guida»). The
 * web draws it as inline SVG animated by CSS, the mobile twin as
 * `react-native-svg` driven by `Animated.loop`; `web/` may not import
 * `mobile/` and neither may import the other, so the **numbers** live here,
 * in the same place `scannerContract.ts` keeps the shared shape: plain
 * TypeScript, no React, no CSS, no React Native. One figure, two mounts —
 * parity of the drawing without parity of the machinery.
 *
 * This is decoration. It sits **on top of** the viewfinder window and owns no
 * crop: the geometry the recogniser reads stays `viewfinderWindow.ts`'s alone,
 * to the pixel.
 */

/** Trims float noise (0.55 × 300 is 165.00000000000003) out of path data. */
const round3 = (value: number): number => Number(value.toFixed(3));

/**
 * The picture's own coordinate box. 300 × 200 is deliberately the window's
 * 3:2 (`VIEWFINDER_WINDOW.aspectRatio`), so a viewer that maps the box onto
 * the window scales it uniformly and nothing — the rims, the strokes — is
 * stretched. The coupling is by comment and not by import on purpose: this
 * file is cross-platform and may not reach into `web/viewfinderWindow.ts`.
 * If the window's aspect ever changes, the guide's box changes with it, and
 * the only cost is a division nobody re-measures: the crop does not read any
 * number here.
 */
export const SWEEP_GUIDE_VIEW = { width: 300, height: 200 } as const;

/**
 * How wide the drawn band is, as a fraction of the window's width.
 *
 * **Fifty-five per cent, mirroring `BAND_WIDTH_RATIO` in
 * `frontend/packages/business-logic/src/scan/band.ts`** — that constant is
 * what the reader actually cuts from every frame before handing it to the
 * recogniser, and this band is the picture of it: «this stripe is what gets
 * read». The mirror is decorative, not compiled: the design system may not
 * import business-logic (CLAUDE.md, the direction of the arrows), so no type
 * can hold the two together and this sentence is the link. If `band.ts` ever
 * moves off 0.55, the drawn stripe has to move with it or the guide starts
 * lying about the algorithm — the same rule that keeps the viewfinder honest
 * («l'interfaccia non promette ciò che non fa»).
 */
export const SWEEP_BAND_RATIO = 0.55;

const bandWidth = round3(SWEEP_GUIDE_VIEW.width * SWEEP_BAND_RATIO);

/** Where a turn takes a label mark: five stops, front first, then unseen. */
export interface SweepMarkSample {
  /** Fraction of the turn cycle. */
  readonly at: number;
  /** Horizontal place, in half-widths of the cylinder: −1 at the left rim. */
  readonly x: number;
  /** Apparent width of the mark: the curvature compresses it at the rims. */
  readonly width: number;
  readonly opacity: number;
}

/**
 * One label mark crossing the front, sampled on a sine (`x = sin θ`,
 * `width = |cos θ|`). It enters at the left rim compressed, reaches full
 * width mid-front, leaves at the right rim, and spends the back half of the
 * cycle invisible as it travels home. The mobile twin builds its
 * `Animated` interpolations from this table; the CSS keyframes in
 * `BarcodeScanner.css` mirror the same stops (CSS cannot read TypeScript, and
 * a drift between the two is a wobble nobody would bisect — so the stops are
 * written once, here, and quoted there).
 */
export const SWEEP_MARK_SAMPLES: readonly SweepMarkSample[] = [
  { at: 0, x: -1, width: 0.08, opacity: 0 },
  { at: 0.125, x: round3(-Math.SQRT1_2), width: 0.71, opacity: 0.85 },
  { at: 0.25, x: 0, width: 1, opacity: 0.85 },
  { at: 0.375, x: round3(Math.SQRT1_2), width: 0.71, opacity: 0.85 },
  { at: 0.5, x: 1, width: 0.08, opacity: 0 },
];

const center = SWEEP_GUIDE_VIEW.width / 2;
const cylinderHalf = 55;
const topRimY = 50;
const bottomRimY = 174;
const rimRise = 16;

/**
 * One cylinder, in `SWEEP_GUIDE_VIEW` units: a can held upright between the
 * hands, drawn the way the design system draws everything else — stroke, no
 * fill, round caps.
 *
 * `left`/`right` are the silhouette edges; the top rim is a whole ellipse (a
 * lid seen slightly from above) and the bottom is the front arc only, because
 * the base's far half is hidden by the can itself. `mark` is the label stripe
 * that travels; its half-width is the cylinder's, so a sample's `x` of −1
 * sits exactly on the left edge and +1 on the right.
 */
export const SWEEP_GUIDE = {
  viewWidth: SWEEP_GUIDE_VIEW.width,
  viewHeight: SWEEP_GUIDE_VIEW.height,
  bandRatio: SWEEP_BAND_RATIO,
  band: {
    x: round3((SWEEP_GUIDE_VIEW.width - bandWidth) / 2),
    width: bandWidth,
  },
  cylinder: {
    left: center - cylinderHalf,
    right: center + cylinderHalf,
    travel: cylinderHalf,
    topRimY,
    bottomRimY,
    rimRise,
  },
  mark: {
    width: 14,
    top: topRimY + rimRise + 4,
    height: bottomRimY - rimRise - 4 - (topRimY + rimRise + 4),
  },
  /**
   * How long one turn takes: the token `durations.slow` times this, and no
   * bare seconds anywhere. A tenth of the countdown window per quarter turn
   * reads as «slowly», which is the gesture; the CSS mirrors the product in
   * `calc(var(--nv-duration-slow) * 10)` for the same reason as the samples.
   */
  turnMultiplier: 10,
  /** Stroke weight of the cylinder's outline, in view units (≈ CSS px here). */
  stroke: { cylinder: 3, band: 2, arrow: 3 },
  /** How strong the band's wash sits over the photograph, both platforms. */
  bandWashOpacity: 0.14,
} as const;

const {
  left,
  right,
  topRimY: rimTop,
  bottomRimY: rimBottom,
} = SWEEP_GUIDE.cylinder;

/** The can minus its top rim: the two silhouette sides and the front of the base. */
export const SWEEP_CYLINDER_PATHS: readonly string[] = [
  `M${String(left)} ${String(rimTop)}V${String(rimBottom)}`,
  `M${String(right)} ${String(rimTop)}V${String(rimBottom)}`,
  `M${String(left)} ${String(rimBottom)}A${String(SWEEP_GUIDE.cylinder.travel)} ${String(rimRise)} 0 0 0 ${String(right)} ${String(rimBottom)}`,
];

/**
 * The direction of the turn: a straight arrow, left to right, above the can —
 * the way the front of the label travels. A curved arrow over the rim would
 * say the same, but it is the same information twice and the rim is already
 * an ellipse.
 */
export const SWEEP_ARROW_PATHS: readonly string[] = [
  "M110 14H182",
  "M172 5L183 14L172 23",
];

/** The label stripe, centred on the front: both platforms draw this rect. */
export const SWEEP_MARK_RECT = {
  x: round3(center - SWEEP_GUIDE.mark.width / 2),
  y: SWEEP_GUIDE.mark.top,
  width: SWEEP_GUIDE.mark.width,
  height: SWEEP_GUIDE.mark.height,
  radius: 3,
} as const;
