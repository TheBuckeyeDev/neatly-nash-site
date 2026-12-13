import type { ReactNode } from "react";
import { Easing, Img, interpolate, Sequence, staticFile, useCurrentFrame } from "remotion";
import { EndCard } from "./EndCard";
import { cormorant } from "./fonts";

export type DemoProps = { layout: "vertical" | "square" };

const ease = Easing.inOut(Easing.cubic);

/** Points measured on the 402×874 captures, as fractions of that screen. */
const PANTRY = { x: 108.5 / 402, y: 530.5 / 874 };
const FIGURE = { x: 201 / 402, y: 217 / 874 };
const EDIT = { x: 50 / 402, y: 582.5 / 874 };
const DEPOSIT = { x: 338 / 402, y: 370 / 874 };
const CARD = { x: 201 / 402, y: 432 / 874 };

const CAMERA = [
  { f: 0, x: 0.5, y: 0.55, z: 1.02 },
  { f: 30, x: 0.5, y: 0.58, z: 1.06 },
  { f: 88, x: 0.5, y: 0.58, z: 1.06 },
  { f: 116, x: 0.5, y: 0.34, z: 1.05 },
  { f: 140, x: 0.5, y: 0.5, z: 1.03 },
  { f: 174, x: 0.5, y: 0.5, z: 1.03 },
  { f: 192, x: 0.5, y: 0.36, z: 1.06 },
  { f: 210, x: 0.5, y: 0.36, z: 1.06 },
  { f: 236, x: 0.5, y: 0.44, z: 1.05 },
  { f: 292, x: 0.5, y: 0.44, z: 1.05 },
  { f: 324, x: 0.5, y: 0.5, z: 1.02 },
  { f: 388, x: 0.5, y: 0.5, z: 1.02 },
];

const CAPTIONS = [
  { start: 0, end: 90, text: "Pick the room." },
  { start: 90, end: 210, text: "Start from your rates. Set your price." },
  { start: 210, end: 300, text: "A deposit holds the day." },
  { start: 300, end: 390, text: "Booked." },
];

function ramp(frame: number, from: number, to: number, output: number[]) {
  return interpolate(frame, [from, to], output, {
    easing: ease,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

function fade(frame: number, edges: number[], values: number[]) {
  return interpolate(frame, edges, values, {
    easing: ease,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
}

function along(frame: number, key: "x" | "y" | "z") {
  return interpolate(
    frame,
    CAMERA.map((point) => point.f),
    CAMERA.map((point) => point[key]),
    { easing: ease, extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function Tap({
  x,
  y,
  baseW,
  baseH,
  progress,
}: {
  x: number;
  y: number;
  baseW: number;
  baseH: number;
  progress: number;
}) {
  const opacity = interpolate(progress, [0, 0.22, 0.72, 1], [0, 1, 1, 0]);
  const scale = interpolate(progress, [0, 0.5, 1], [1.16, 1, 0.98], { easing: ease });
  const size = baseW * 0.15;
  return (
    <div
      style={{
        position: "absolute",
        left: x * baseW - size / 2,
        top: y * baseH - size / 2,
        width: size,
        height: size,
        borderRadius: "50%",
        border: `${Math.max(4, size * 0.045)}px solid #63421F`,
        background: "rgba(251, 247, 238, 0.4)",
        opacity,
        transform: `scale(${scale})`,
      }}
    />
  );
}

function Shot({
  src,
  opacity,
  tx,
  ty,
  z,
  baseW,
  baseH,
  children,
}: {
  src: string;
  opacity: number;
  tx: number;
  ty: number;
  z: number;
  baseW: number;
  baseH: number;
  children?: ReactNode;
}) {
  if (opacity <= 0.001) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: baseW,
        height: baseH,
        opacity,
        transform: `translate(${tx}px, ${ty}px) scale(${z})`,
        transformOrigin: "0 0",
      }}
    >
      <Img src={staticFile(src)} style={{ width: baseW, height: baseH, display: "block" }} />
      {children}
    </div>
  );
}

export function Demo({ layout }: DemoProps) {
  const frame = useCurrentFrame();
  const vertical = layout === "vertical";
  const screenW = vertical ? 744 : 1000;
  const screenH = vertical ? Math.round(screenW * (874 / 402)) : 760;
  const baseW = screenW;
  const baseH = screenW * (874 / 402);
  const x = along(frame, "x");
  const y = along(frame, "y") + (!vertical && frame < 96 ? 0.055 : 0);
  const z = along(frame, "z");
  const tx = clamp(screenW / 2 - x * baseW * z, Math.min(0, screenW - baseW * z), 0);
  const ty = clamp(screenH / 2 - y * baseH * z, Math.min(0, screenH - baseH * z), 0);
  const shell = fade(frame, [0, 8, 382, 398], [0, 1, 1, 0]);
  const pantryTap = ramp(frame, 20, 78, [0, 1]);
  const editTap = ramp(frame, 146, 176, [0, 1]);

  const camera = { tx, ty, z, baseW, baseH };

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        background: "#FBF7EE",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: shell,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "flex-start",
          paddingTop: vertical ? 56 : 36,
          gap: vertical ? 28 : 18,
        }}
      >
        <div style={{ position: "relative", height: vertical ? 168 : 120, width: "100%" }}>
          {CAPTIONS.map((caption) => (
            <div
              key={caption.text}
              style={{
                position: "absolute",
                left: 64,
                right: 64,
                top: 0,
                bottom: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                fontFamily: cormorant,
                fontWeight: 500,
                fontSize: vertical ? 72 : 52,
                lineHeight: 1.05,
                color: "#63421F",
                opacity: fade(frame, [caption.start, caption.start + 8, caption.end - 8, caption.end], [0, 1, 1, 0]),
              }}
            >
              {caption.text}
            </div>
          ))}
        </div>
        <div
          style={{
            boxSizing: "border-box",
            width: screenW + 24,
            height: screenH + 24,
            borderRadius: 36,
            border: "12px solid #63421F",
            overflow: "hidden",
            position: "relative",
            background: "#FBF7EE",
            flexShrink: 0,
          }}
        >
          <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
            <Shot src="screens/rooms.png" opacity={fade(frame, [0, 90, 102], [1, 1, 0])} {...camera}>
              <Tap x={PANTRY.x} y={PANTRY.y} baseW={baseW} baseH={baseH} progress={pantryTap} />
            </Shot>
            <Shot src="screens/quote-750.png" opacity={fade(frame, [90, 102, 168, 180], [0, 1, 1, 0])} {...camera}>
              <Tap x={EDIT.x} y={EDIT.y} baseW={baseW} baseH={baseH} progress={editTap} />
            </Shot>
            <Shot src="screens/quote-600.png" opacity={fade(frame, [168, 180, 210, 222], [0, 1, 1, 0])} {...camera} />
            <Shot src="screens/today-maya.png" opacity={fade(frame, [210, 222, 382, 398], [0, 1, 1, 0])} {...camera} />
          </div>
        </div>
      </div>
      <Sequence from={382} durationInFrames={68}>
        <EndCard layout={layout} />
      </Sequence>
    </div>
  );
}
