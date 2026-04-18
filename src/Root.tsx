import { Composition } from "remotion";
import { DemoVideo } from "./DemoVideo";
import { ActionLog, DemoVideoProps } from "./types";

// Default action log for preview
const defaultActionLog: ActionLog = [
  { action: "record_start", timestamp: 0 },
  {
    action: "navigate",
    url: "https://example.com",
    timestamp: 500,
  },
  {
    action: "click",
    selector: "#submit-btn",
    boundingRect: { x: 400, y: 300, width: 120, height: 40 },
    timestamp: 2000,
  },
  {
    action: "click",
    selector: ".nav-link",
    boundingRect: { x: 150, y: 50, width: 80, height: 30 },
    timestamp: 4000,
  },
  { action: "record_stop", timestamp: 6000 },
];

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="DemoVideo"
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        component={DemoVideo as any}
        durationInFrames={300}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          webmSrc: "",
          actionLog: defaultActionLog,
          background: "#0f172a",
          cursorColor: "#3b82f6",
          rippleColor: "rgba(59, 130, 246, 0.3)",
          zoomScale: 2.0,
          zoomDuration: 20,
        }}
      />
    </>
  );
};
