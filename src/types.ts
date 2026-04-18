export interface BoundingRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ActionEntry {
  action: string;
  timestamp: number; // ms from recording start
  selector?: string;
  url?: string;
  boundingRect?: BoundingRect;
  text?: string;
}

export type ActionLog = ActionEntry[];

export interface DemoVideoProps {
  webmSrc: string;
  actionLog: ActionLog;
  background: string;
  cursorColor: string;
  rippleColor: string;
  zoomScale: number;
  zoomDuration: number; // frames for zoom transition
}
