import { Composition } from "remotion";
import { Demo, type DemoProps } from "./Demo";

const FPS = 30;
const FRAMES = 15 * FPS;

export const RemotionRoot = () => {
  return (
    <>
      <Composition
        id="DemoVertical"
        component={Demo}
        durationInFrames={FRAMES}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={{ layout: "vertical" } satisfies DemoProps}
      />
      <Composition
        id="DemoSquare"
        component={Demo}
        durationInFrames={FRAMES}
        fps={FPS}
        width={1080}
        height={1080}
        defaultProps={{ layout: "square" } satisfies DemoProps}
      />
    </>
  );
};
