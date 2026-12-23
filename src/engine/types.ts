export type PortalType = "object" | "fluid" | "sound" | "light";
export type PanelEdge = "top" | "right" | "bottom" | "left";

export type SceneKind =
  | "rainy-eaves"
  | "storm-shutter"
  | "rooftop-belfry"
  | "attic-waterwheel"
  | "clockmakers-bell"
  | "moonflower-lantern";

export type InteractableKind = "lever" | "shutter" | "key" | "wheel" | "ramp" | "wren";

export interface InteractableSpec {
  id: string;
  kind: InteractableKind;
  x: number;
  y: number;
  radius: number;
}

export interface PanelSpec {
  id: string;
  order: number;
  scene: SceneKind;
  initialLight: number;
  frameWobbleSeed?: number;
  interactables: InteractableSpec[];
}

export interface PortalEndpoint {
  panelId: string;
  edge: PanelEdge;
  offset: number;
}

export interface PortalSpec {
  id: string;
  type: PortalType;
  label: string;
  transferVelocityScale?: number;
  from: PortalEndpoint;
  to: PortalEndpoint;
}

export interface PagePalette {
  paper: string;
  ink: string;
  duskSky: string;
  dawnSky: string;
  halftoneDusk: string;
  halftoneDawn: string;
  brass: string;
  accentFluid: string;
  accentSound: string;
  accentLight: string;
  accentObject: string;
}

export interface ComicPageSpec {
  schemaVersion: string;
  pageId: string;
  title: string;
  subtitle?: string;
  issueNumber?: string;
  layout: {
    desktop: { columns: number; rows: number };
    mobile: { columns: number; rows: number };
    gutterPx: number;
  };
  palette: PagePalette;
  panels: PanelSpec[];
  portals: PortalSpec[];
}

export interface SfxBurst {
  id: number;
  panelId: string;
  text: string;
  x: number;
  y: number;
  age: number;
  duration: number;
  color: string;
  rotation: number;
  scale: number;
}

export interface GutterTransit {
  id: number;
  portalId: string;
  type: PortalType;
  progress: number;
  duration: number;
  payloadKind: "raindrop" | "marble" | "key" | "shockwave" | "sunbeam";
  vx: number;
  vy: number;
  onArrive?: () => void;
}

export interface PortalPulse {
  portalId: string;
  type: PortalType;
  age: number;
  duration: number;
}

export interface InteractionCounts {
  object: number;
  fluid: number;
  sound: number;
  light: number;
}

export interface TelemetryHotspot {
  panelId: string;
  id: string;
  kind: InteractableKind;
  clientX: number;
  clientY: number;
  active: boolean;
}

export interface LivingComicTelemetry {
  pageId: string;
  solved: boolean;
  xrayEnabled: boolean;
  muted: boolean;
  interactionCounts: InteractionCounts;
  panelStates: Record<string, Record<string, number | boolean | string>>;
  hotspots: TelemetryHotspot[];
  panelRects: Record<string, { x: number; y: number; width: number; height: number }>;
}

declare global {
  interface Window {
    __LIVING_COMIC__?: () => LivingComicTelemetry;
  }
}
