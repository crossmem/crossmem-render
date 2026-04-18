import {
  AbsoluteFill,
  OffthreadVideo,
  useCurrentFrame,
  useVideoConfig,
  staticFile,
} from "remotion";
import { DemoVideoProps, ActionEntry, BoundingRect } from "./types";
import { springInterpolate, SMOOTH_ZOOM } from "./spring-physics";

// ── Cursor overlay ────────────────────────────────────────────
const Cursor: React.FC<{
  x: number;
  y: number;
  color: string;
  visible: boolean;
}> = ({ x, y, color, visible }) => {
  if (!visible) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x - 8,
        top: y - 2,
        width: 20,
        height: 24,
        pointerEvents: "none",
        zIndex: 1000,
      }}
    >
      {/* macOS-style cursor */}
      <svg width="20" height="24" viewBox="0 0 20 24" fill="none">
        <path
          d="M2 1L2 18L6.5 13.5L10 21L13 19.5L9.5 12L16 12L2 1Z"
          fill={color}
          stroke="white"
          strokeWidth="1.5"
        />
      </svg>
    </div>
  );
};

// ── Click ripple effect ───────────────────────────────────────
const ClickRipple: React.FC<{
  x: number;
  y: number;
  progress: number; // 0..1
  color: string;
}> = ({ x, y, progress, color }) => {
  if (progress < 0 || progress > 1) return null;
  const size = 20 + progress * 40;
  const opacity = 1 - progress;
  return (
    <div
      style={{
        position: "absolute",
        left: x - size / 2,
        top: y - size / 2,
        width: size,
        height: size,
        borderRadius: "50%",
        backgroundColor: color,
        opacity,
        pointerEvents: "none",
        zIndex: 999,
      }}
    />
  );
};

// ── Zoom keyframe computation ─────────────────────────────────

interface ZoomState {
  scale: number;
  translateX: number;
  translateY: number;
}

function computeZoomState(
  frame: number,
  fps: number,
  width: number,
  height: number,
  actionLog: ActionEntry[],
  zoomScale: number,
  zoomDurationFrames: number
): ZoomState {
  // Find click actions with bounding rects
  const clicks = actionLog.filter(
    (a) => (a.action === "click" || a.action === "type") && a.boundingRect
  );

  if (clicks.length === 0) {
    return { scale: 1, translateX: 0, translateY: 0 };
  }

  const currentTimeMs = (frame / fps) * 1000;

  // Find the active zoom target
  let activeClick: ActionEntry | null = null;
  let nextClick: ActionEntry | null = null;

  for (let i = 0; i < clicks.length; i++) {
    if (clicks[i].timestamp <= currentTimeMs) {
      activeClick = clicks[i];
      nextClick = clicks[i + 1] || null;
    }
  }

  if (!activeClick || !activeClick.boundingRect) {
    return { scale: 1, translateX: 0, translateY: 0 };
  }

  const rect = activeClick.boundingRect;
  const clickFrame = Math.round((activeClick.timestamp / 1000) * fps);
  const zoomInEnd = clickFrame + zoomDurationFrames;

  // Compute zoom-out start: either before next click or after hold period
  const holdFrames = fps * 1.5; // hold zoom for 1.5s
  const zoomOutStart = zoomInEnd + holdFrames;
  const zoomOutEnd = zoomOutStart + zoomDurationFrames;

  // If next click is soon, don't zoom out — stay zoomed and pan
  const nextClickFrame = nextClick
    ? Math.round((nextClick.timestamp / 1000) * fps)
    : Infinity;
  const shouldStayZoomed = nextClickFrame < zoomOutEnd + zoomDurationFrames;

  // Target: center the clicked element
  const centerX = rect.x + rect.width / 2;
  const centerY = rect.y + rect.height / 2;
  const targetTranslateX = width / 2 - centerX * zoomScale;
  const targetTranslateY = height / 2 - centerY * zoomScale;

  // Clamp translation to keep content visible
  const clampedTX = Math.max(
    Math.min(targetTranslateX, 0),
    width - width * zoomScale
  );
  const clampedTY = Math.max(
    Math.min(targetTranslateY, 0),
    height - height * zoomScale
  );

  if (frame < clickFrame) {
    // Before this click — no zoom (or transitioning from previous)
    return { scale: 1, translateX: 0, translateY: 0 };
  } else if (frame <= zoomInEnd) {
    // Zooming in with spring physics
    const progress = (frame - clickFrame) / zoomDurationFrames;
    return {
      scale: springInterpolate(1, zoomScale, progress, SMOOTH_ZOOM),
      translateX: springInterpolate(0, clampedTX, progress, SMOOTH_ZOOM),
      translateY: springInterpolate(0, clampedTY, progress, SMOOTH_ZOOM),
    };
  } else if (shouldStayZoomed || frame <= zoomOutStart) {
    // Holding zoom
    return { scale: zoomScale, translateX: clampedTX, translateY: clampedTY };
  } else if (frame <= zoomOutEnd) {
    // Zooming out
    const progress = (frame - zoomOutStart) / zoomDurationFrames;
    return {
      scale: springInterpolate(zoomScale, 1, progress, SMOOTH_ZOOM),
      translateX: springInterpolate(clampedTX, 0, progress, SMOOTH_ZOOM),
      translateY: springInterpolate(clampedTY, 0, progress, SMOOTH_ZOOM),
    };
  }

  return { scale: 1, translateX: 0, translateY: 0 };
}

// ── Main composition ──────────────────────────────────────────

export const DemoVideo: React.FC<DemoVideoProps> = ({
  webmSrc,
  actionLog,
  background,
  cursorColor,
  rippleColor,
  zoomScale,
  zoomDuration,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const currentTimeMs = (frame / fps) * 1000;

  // Compute zoom
  const zoom = computeZoomState(
    frame,
    fps,
    width,
    height,
    actionLog,
    zoomScale,
    zoomDuration
  );

  // Find current cursor position (last click/type position)
  let cursorX = width / 2;
  let cursorY = height / 2;
  let cursorVisible = false;

  const clicksWithRect = actionLog.filter(
    (a) => (a.action === "click" || a.action === "type") && a.boundingRect
  );
  for (const click of clicksWithRect) {
    if (click.timestamp <= currentTimeMs && click.boundingRect) {
      cursorX = click.boundingRect.x + click.boundingRect.width / 2;
      cursorY = click.boundingRect.y + click.boundingRect.height / 2;
      cursorVisible = true;
    }
  }

  // Find active click ripple
  let rippleProgress = -1;
  let rippleX = 0;
  let rippleY = 0;
  for (const click of clicksWithRect) {
    if (click.boundingRect) {
      const elapsed = currentTimeMs - click.timestamp;
      if (elapsed >= 0 && elapsed < 500) {
        rippleProgress = elapsed / 500;
        rippleX = click.boundingRect.x + click.boundingRect.width / 2;
        rippleY = click.boundingRect.y + click.boundingRect.height / 2;
      }
    }
  }

  // Resolve video source
  const videoSrc = webmSrc.startsWith("http") || webmSrc.startsWith("/")
    ? webmSrc
    : webmSrc
      ? staticFile(webmSrc)
      : "";

  return (
    <AbsoluteFill style={{ backgroundColor: background }}>
      {/* Gradient background visible around edges when zoomed */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(ellipse at center, ${background} 0%, #000 100%)`,
        }}
      />

      {/* Video + overlays container with zoom transform */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `scale(${zoom.scale}) translate(${zoom.translateX / zoom.scale}px, ${zoom.translateY / zoom.scale}px)`,
          transformOrigin: "0 0",
        }}
      >
        {/* Tab recording video */}
        {videoSrc && (
          <OffthreadVideo
            src={videoSrc}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "contain",
            }}
          />
        )}

        {/* Cursor overlay */}
        <Cursor
          x={cursorX}
          y={cursorY}
          color={cursorColor}
          visible={cursorVisible}
        />

        {/* Click ripple */}
        <ClickRipple
          x={rippleX}
          y={rippleY}
          progress={rippleProgress}
          color={rippleColor}
        />
      </div>
    </AbsoluteFill>
  );
};
