/**
 * The sweep guide drawn over the viewfinder window — **web**, and internal to
 * `BarcodeScanner` (it is not exported from `web/index.ts`: no screen mounts
 * this on its own, and the parity inventory stays where it was).
 *
 * A can in outline, turning: two label marks cross its front, compressing at
 * the rims the way curvature compresses print, and a light vertical band —
 * the reader, `SWEEP_BAND_RATIO` of the window's width — runs over the whole
 * figure with an arrow above saying the way the label travels. Everything a
 * person has to *read* is drawn from `../sweepGuide.ts`, the same numbers the
 * mobile twin draws from, so the two say the one gesture in the one picture.
 *
 * Motion lives in `BarcodeScanner.css` (keyframes on the mark classes, cycle
 * from `var(--nv-duration-slow)`), not in attributes here: a stylesheet owns
 * animation the way `viewfinderWindow.ts` owns geometry, and
 * `prefers-reduced-motion` stops the loop in the stylesheet rather than
 * conditionally rendering a second drawing. The static state *is* honest: the
 * untransformed mark sits on the front of the can, band and arrow unchanged.
 *
 * Decoration, to the end: the parent viewfinder is `aria-hidden`, nothing
 * inside this element is focusable or labelled, and no word appears — the
 * words are `statusLabel` and `countdownHint`'s, outside the overlay.
 */
import {
  SWEEP_ARROW_PATHS,
  SWEEP_CYLINDER_PATHS,
  SWEEP_GUIDE,
  SWEEP_MARK_RECT,
} from "../sweepGuide";

const bandEdgeX = (side: "start" | "end"): number =>
  side === "start"
    ? SWEEP_GUIDE.band.x
    : Number((SWEEP_GUIDE.band.x + SWEEP_GUIDE.band.width).toFixed(3));

export function SweepGuide() {
  return (
    <svg
      className="nv-BarcodeScanner-guide"
      viewBox={`0 0 ${String(SWEEP_GUIDE.viewWidth)} ${String(SWEEP_GUIDE.viewHeight)}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {/* The reader: the same stripe `band.ts` cuts from every frame, so the
          guide promises exactly what the algorithm takes. Full height of the
          window, because the band is full height of the crop. */}
      <rect
        className="nv-BarcodeScanner-guideBand"
        x={SWEEP_GUIDE.band.x}
        y={0}
        width={SWEEP_GUIDE.band.width}
        height={SWEEP_GUIDE.viewHeight}
      />
      <line
        className="nv-BarcodeScanner-guideBandEdge"
        x1={bandEdgeX("start")}
        y1={0}
        x2={bandEdgeX("start")}
        y2={SWEEP_GUIDE.viewHeight}
      />
      <line
        className="nv-BarcodeScanner-guideBandEdge"
        x1={bandEdgeX("end")}
        y1={0}
        x2={bandEdgeX("end")}
        y2={SWEEP_GUIDE.viewHeight}
      />
      {/* The can: two silhouette sides, a lid rim drawn whole, a base drawn
          only across the front — the far half is hidden behind the can. */}
      <g className="nv-BarcodeScanner-guideCylinder">
        <ellipse
          cx={SWEEP_GUIDE.viewWidth / 2}
          cy={SWEEP_GUIDE.cylinder.topRimY}
          rx={SWEEP_GUIDE.cylinder.travel}
          ry={SWEEP_GUIDE.cylinder.rimRise}
        />
        {SWEEP_CYLINDER_PATHS.map((path) => (
          <path key={path} d={path} />
        ))}
      </g>
      {/* The label, twice, half a turn apart: one is crossing the front while
          the other returns unseen behind it, so the turn never reads empty. */}
      <rect
        className="nv-BarcodeScanner-guideMark"
        data-mark="first"
        x={SWEEP_MARK_RECT.x}
        y={SWEEP_MARK_RECT.y}
        width={SWEEP_MARK_RECT.width}
        height={SWEEP_MARK_RECT.height}
        rx={SWEEP_MARK_RECT.radius}
      />
      <rect
        className="nv-BarcodeScanner-guideMark"
        data-mark="second"
        x={SWEEP_MARK_RECT.x}
        y={SWEEP_MARK_RECT.y}
        width={SWEEP_MARK_RECT.width}
        height={SWEEP_MARK_RECT.height}
        rx={SWEEP_MARK_RECT.radius}
      />
      {/* Which way the front travels: left to right, the gesture the countdown
          line asks for in words. */}
      <g className="nv-BarcodeScanner-guideArrow">
        {SWEEP_ARROW_PATHS.map((path) => (
          <path key={path} d={path} />
        ))}
      </g>
    </svg>
  );
}
