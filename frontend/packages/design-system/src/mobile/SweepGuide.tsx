/**
 * The sweep guide drawn over the viewfinder window — **mobile**, internal to
 * `BarcodeScanner` like its web twin: not exported, no word, no control.
 *
 * The parity is of the message, not of the file (SCAN-SWEEP.md): the web draws
 * the turning can as SVG driven by CSS keyframes, here the static parts — the
 * can, the band, the arrow — are the same paths in a `react-native-svg`, the
 * size the window actually reached, and the turn is two `Animated.View` marks
 * driven by one `Animated.loop`. Both read their numbers from
 * `../sweepGuide.ts`, so one figure stands on both platforms and the sine
 * samples that shape the motion are written exactly once.
 *
 * `useNativeDriver: true`: the loop runs on the UI thread, which matters
 * because this overlay sits over a live camera — the same reason the marks are
 * plain Views and not animated SVG nodes. Two small transforms and two
 * opacities is the whole cost; a can that janked the preview would be a guide
 * that ate the frame budget it exists to spend on reading.
 *
 * The band is measured against the window's laid-out width, not a second
 * constant: `onLayout` is this platform's `getBoundingClientRect`, and until it
 * answers the marks are simply not drawn — a mark placed from a guessed pixel
 * is a mark at the wrong distance from the rim.
 */
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from "react-native";
import Svg, { Ellipse, Line, Path, Rect } from "react-native-svg";
import { durations } from "../tokens";
import {
  SWEEP_ARROW_PATHS,
  SWEEP_CYLINDER_PATHS,
  SWEEP_GUIDE,
  SWEEP_MARK_RECT,
  SWEEP_MARK_SAMPLES,
} from "../sweepGuide";
import { useTheme } from "./themeContext";

/** The window's laid-out size, in points. */
type Box = { readonly width: number; readonly height: number };

const SAMPLE_AT = SWEEP_MARK_SAMPLES.map((sample) => sample.at);
const SAMPLE_X = SWEEP_MARK_SAMPLES.map((sample) => sample.x);
const SAMPLE_WIDTH = SWEEP_MARK_SAMPLES.map((sample) => sample.width);
const SAMPLE_OPACITY = SWEEP_MARK_SAMPLES.map((sample) => sample.opacity);

/**
 * One mark's ride, from the shared sine table. `leading` is the half of the
 * cycle the mark is unseen: the first mark spends it returning behind the can
 * (so its hidden leg runs from the end of the table back to the start), the
 * second spends it waiting for its turn (so it is parked at the left edge
 * until the table begins again half a cycle later). Same table, one stop
 * apart — which is what «two marks half a turn apart» means in numbers.
 */
function markInterpolation(
  phase: Animated.Value,
  travel: number,
  isSecond: boolean,
) {
  if (!isSecond) {
    return {
      opacity: phase.interpolate({
        inputRange: [...SAMPLE_AT, 1],
        outputRange: [...SAMPLE_OPACITY, 0],
      }),
      transform: [
        {
          translateX: phase.interpolate({
            inputRange: [...SAMPLE_AT, 1],
            outputRange: [...SAMPLE_X.map((x) => x * travel), -travel],
          }),
        },
        {
          scaleX: phase.interpolate({
            inputRange: [...SAMPLE_AT, 1],
            outputRange: [...SAMPLE_WIDTH, SAMPLE_WIDTH[0] ?? 0.08],
          }),
        },
      ],
    };
  }
  const shifted = SAMPLE_AT.map((at) => at + 0.5);
  return {
    opacity: phase.interpolate({
      inputRange: [0, ...shifted],
      outputRange: [0, ...SAMPLE_OPACITY],
    }),
    transform: [
      {
        translateX: phase.interpolate({
          inputRange: [0, ...shifted],
          outputRange: [-travel, ...SAMPLE_X.map((x) => x * travel)],
        }),
      },
      {
        scaleX: phase.interpolate({
          inputRange: [0, ...shifted],
          outputRange: [SAMPLE_WIDTH[0] ?? 0.08, ...SAMPLE_WIDTH],
        }),
      },
    ],
  };
}

export function SweepGuide() {
  const theme = useTheme();
  const phase = useRef(new Animated.Value(0));
  const [box, setBox] = useState<Box | null>(null);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(phase.current, {
        toValue: 1,
        duration: durations.slow * SWEEP_GUIDE.turnMultiplier,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, []);

  const onLayout = (event: LayoutChangeEvent): void => {
    const { width, height } = event.nativeEvent.layout;
    setBox((previous) =>
      previous !== null &&
      previous.width === width &&
      previous.height === height
        ? previous
        : { width, height },
    );
  };

  const { onCamera } = theme.colors;
  const bandRight = Number(
    (SWEEP_GUIDE.band.x + SWEEP_GUIDE.band.width).toFixed(3),
  );
  const marks =
    box === null || box.width === 0 || box.height === 0
      ? null
      : markStyles(box, phase.current, onCamera);

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      style={StyleSheet.absoluteFill}
      onLayout={onLayout}
    >
      <Svg
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        viewBox={`0 0 ${String(SWEEP_GUIDE.viewWidth)} ${String(SWEEP_GUIDE.viewHeight)}`}
        preserveAspectRatio="none"
      >
        {/* The reader: the stripe `band.ts` really cuts, over the whole height. */}
        <Rect
          x={SWEEP_GUIDE.band.x}
          y={0}
          width={SWEEP_GUIDE.band.width}
          height={SWEEP_GUIDE.viewHeight}
          fill={onCamera}
          fillOpacity={SWEEP_GUIDE.bandWashOpacity}
        />
        <Line
          x1={SWEEP_GUIDE.band.x}
          y1={0}
          x2={SWEEP_GUIDE.band.x}
          y2={SWEEP_GUIDE.viewHeight}
          stroke={onCamera}
          strokeWidth={SWEEP_GUIDE.stroke.band}
          strokeOpacity={0.9}
        />
        <Line
          x1={bandRight}
          y1={0}
          x2={bandRight}
          y2={SWEEP_GUIDE.viewHeight}
          stroke={onCamera}
          strokeWidth={SWEEP_GUIDE.stroke.band}
          strokeOpacity={0.9}
        />
        {/* The can, in the same path data the web draws. */}
        <Ellipse
          cx={SWEEP_GUIDE.viewWidth / 2}
          cy={SWEEP_GUIDE.cylinder.topRimY}
          rx={SWEEP_GUIDE.cylinder.travel}
          ry={SWEEP_GUIDE.cylinder.rimRise}
          stroke={onCamera}
          strokeWidth={SWEEP_GUIDE.stroke.cylinder}
          strokeOpacity={0.8}
          fill="none"
        />
        {SWEEP_CYLINDER_PATHS.map((path) => (
          <Path
            key={path}
            d={path}
            stroke={onCamera}
            strokeWidth={SWEEP_GUIDE.stroke.cylinder}
            strokeOpacity={0.8}
            strokeLinecap="round"
            fill="none"
          />
        ))}
        {/* The way the front travels. */}
        {SWEEP_ARROW_PATHS.map((path) => (
          <Path
            key={path}
            d={path}
            stroke={onCamera}
            strokeWidth={SWEEP_GUIDE.stroke.arrow}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        ))}
      </Svg>
      {marks === null ? null : (
        <>
          <Animated.View style={[marks.base, marks.first]} />
          <Animated.View style={[marks.base, marks.second]} />
        </>
      )}
    </View>
  );
}

/**
 * The marks as laid-out geometry: the rectangle of `SWEEP_MARK_RECT` scaled
 * from view units to points, parked centred on the front (`SWEEP_MARK_RECT.x`
 * is by construction symmetric about the middle of the view), and the two
 * rides `markInterpolation` describes. `translateX` is in points, so it needs
 * the measured width — the one part of the drawing a stylesheet could
 * free-ride on and a `StyleSheet.create` cannot.
 */
function markStyles(box: Box, phase: Animated.Value, color: string) {
  const scaleX = box.width / SWEEP_GUIDE.viewWidth;
  const scaleY = box.height / SWEEP_GUIDE.viewHeight;
  const travel = SWEEP_GUIDE.cylinder.travel * scaleX;
  const width = SWEEP_MARK_RECT.width * scaleX;
  const base = {
    position: "absolute",
    left: (box.width - width) / 2,
    top: SWEEP_MARK_RECT.y * scaleY,
    width,
    height: SWEEP_MARK_RECT.height * scaleY,
    borderRadius: SWEEP_MARK_RECT.radius * scaleX,
    backgroundColor: color,
  } as const;

  return {
    base,
    first: markInterpolation(phase, travel, false),
    second: markInterpolation(phase, travel, true),
  };
}
