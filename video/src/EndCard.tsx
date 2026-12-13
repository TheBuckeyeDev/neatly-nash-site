import { Easing, interpolate, useCurrentFrame } from "remotion";
import { jost, outfit } from "./fonts";

const ease = Easing.inOut(Easing.cubic);

/** The two bars above the basket, in viewBox units. They ease down. They do not bounce. */
function layerDrop(frame: number, start: number) {
  const t = interpolate(frame, [start, start + 14], [0, 1], {
    easing: ease,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return {
    opacity: interpolate(t, [0, 0.2, 1], [0, 1, 1]),
    transform: `translate(0 ${(1 - t) * -18})`,
  };
}

export function EndCard({ layout }: { layout: "vertical" | "square" }) {
  const frame = useCurrentFrame();
  const enter = interpolate(frame, [0, 10], [0, 1], {
    easing: ease,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const word = interpolate(frame, [18, 32], [0, 1], {
    easing: ease,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const url = interpolate(frame, [28, 42], [0, 1], {
    easing: ease,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const icon = layout === "vertical" ? 520 : 360;
  const wordSize = layout === "vertical" ? 92 : 72;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "#63421F",
        opacity: enter,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: layout === "vertical" ? 36 : 24,
      }}
    >
      <svg width={icon} height={icon} viewBox="0 0 100 100" aria-hidden="true">
        <g transform="translate(50 50) translate(-50 -52)" opacity={enter}>
          <g opacity={layerDrop(frame, 2).opacity} transform={layerDrop(frame, 2).transform}>
            <rect x="31" y="14" width="38" height="11" rx="5.5" fill="#A9C0B4" />
          </g>
          <g opacity={layerDrop(frame, 7).opacity} transform={layerDrop(frame, 7).transform}>
            <rect x="26" y="27" width="48" height="11" rx="5.5" fill="#FBF7EE" />
          </g>
          <path d="M14 41H86L77 85Q76 90 71 90H29Q24 90 23 85Z" fill="#F2C9A0" />
          <path d="M20 62H33M67 62H80M23 76H33M67 76H77" fill="none" stroke="#C68A50" strokeWidth="3" strokeLinecap="round" />
          <path d="M41 80V54M41 64C44 52 59 52 59 65V80" fill="none" stroke="#63421F" strokeWidth="7" strokeLinecap="round" />
        </g>
      </svg>
      <div
        style={{
          opacity: word,
          transform: `translateY(${(1 - word) * 10}px)`,
          textAlign: "center",
          fontFamily: outfit,
          fontWeight: 200,
          fontSize: wordSize,
          lineHeight: 0.95,
          letterSpacing: "0.28em",
          textIndent: "0.28em",
        }}
      >
        <div style={{ color: "#FBF7EE" }}>neatly</div>
        <div style={{ color: "#A9C0B4", marginTop: 8 }}>os</div>
      </div>
      <div
        style={{
          opacity: url,
          transform: `translateY(${(1 - url) * 8}px)`,
          color: "#FBF7EE",
          fontFamily: jost,
          fontWeight: 400,
          fontSize: layout === "vertical" ? 36 : 28,
          letterSpacing: "0.12em",
        }}
      >
        neatlyos.com
      </div>
    </div>
  );
}
