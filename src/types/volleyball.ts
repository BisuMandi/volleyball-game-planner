export type PlayerId = 'S' | 'OH1' | 'OH2' | 'MB1' | 'MB2' | 'OPP';

export type ZoneNumber = 1 | 2 | 3 | 4 | 5 | 6;

export type SystemType = '5-1' | '6-2';

export type RotationNumber = 1 | 2 | 3 | 4 | 5 | 6;

export type GamePhase = 'Base' | 'Serve' | 'Serve-Receive' | 'Attack';

export type CourtView = 'half' | 'full';

export type CourtOrientation = 'vertical' | 'horizontal';

export type CourtTheme = 'indoor' | 'taraflex' | 'chalk' | 'beach';

export type ArrowStyle = 'off' | 'solid' | 'dashed';

export type PathMode = 'straight' | 'exact';

export type StrokeWidth = 1 | 2 | 3;

export type DrawingTool =
  | 'select'
  | 'pen'
  | 'arrow'
  | 'dashed-arrow'
  | 'curve'
  | 'line'
  | 'circle'
  | 'rect'
  | 'text'
  | 'eraser';

export type ExtraItemKind = 'opponent' | 'player' | 'cone' | 'hoop' | 'ball';

export interface Point {
  x: number;
  y: number;
}

export interface PlayerTokenState {
  id: PlayerId;
  x: number; // 0 (left sideline) to 100 (right sideline)
  y: number; // 0 (net/center line) to 100 (end line), >100 behind baseline, <0 opponent side
  zone: ZoneNumber; // Current rotational starting zone (1-6)
  customLabel?: string;
  customColor?: string;
}

export interface ExtraBoardItem {
  id: string;
  kind: ExtraItemKind;
  x: number;
  y: number;
  label?: string;
  color?: string;
}

export interface MovementArrow {
  id: string;
  actorId: PlayerId | 'BALL' | 'FREE';
  kind?: 'arrow' | 'dashed-arrow' | 'line' | 'curve' | 'pen';
  style: 'solid' | 'dashed';
  mode: PathMode;
  color: string;
  strokeWidth?: StrokeWidth;
  points: Point[];
}

export interface CourtZoneShape {
  id: string;
  kind: 'circle' | 'rect';
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  opacity?: number;
}

export interface CourtTextAnnotation {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
}

export interface PhaseBoardState {
  players: Record<PlayerId, PlayerTokenState>;
  ball: Point;
  arrows: MovementArrow[];
  shapes?: CourtZoneShape[];
  texts?: CourtTextAnnotation[];
  extras?: ExtraBoardItem[];
}

export type BoardKey = `${SystemType}-R${RotationNumber}-${GamePhase}`;

export interface SavedPlay {
  id: string;
  name: string;
  notes: string;
  system: SystemType;
  rotation: RotationNumber;
  phase: GamePhase;
  liberoEnabled: boolean;
  board: PhaseBoardState;
  updatedAt: string;
}

export type DrillCategory =
  | 'Serving'
  | 'Serve-Receive'
  | 'Setting'
  | 'Attacking'
  | 'Blocking/Defense'
  | 'Conditioning';

export interface Drill {
  id: string;
  title: string;
  category: DrillCategory;
  durationMinutes: number;
  setupNotes: string;
  coachingCues: string;
  completed: boolean;
  updatedAt: string;
}

export interface PracticeChecklist {
  id: string;
  name: string;
  drillIds: string[];
  completedDrillIds: string[];
  notes: string;
  updatedAt: string;
}

export interface AppPreferences {
  system: SystemType;
  rotation: RotationNumber;
  phase: GamePhase;
  courtView: CourtView;
  courtOrientation: CourtOrientation;
  courtTheme: CourtTheme;
  liberoEnabled: boolean;
  showZones: boolean;
  showOverlapOverlay: boolean;
  overlapCheckEnabled: boolean;
  showOpponents: boolean;
  activeTool: DrawingTool;
  arrowStyle: ArrowStyle;
  pathMode: PathMode;
  arrowColor: string;
  strokeWidth: StrokeWidth;
}

export interface AppDataSnapshot {
  version: 1;
  exportedAt: string;
  boards: Record<string, PhaseBoardState>;
  savedPlays: SavedPlay[];
  drills: Drill[];
  checklists: PracticeChecklist[];
  preferences: AppPreferences;
}

export interface OverlapViolation {
  id: string;
  a: PlayerId;
  b: PlayerId;
  zoneA: ZoneNumber;
  zoneB: ZoneNumber;
  relation: 'front-back' | 'left-right';
  message: string;
}

export const PLAYER_ORDER: PlayerId[] = ['S', 'OH1', 'OH2', 'MB1', 'MB2', 'OPP'];

export const DRILL_CATEGORIES: DrillCategory[] = [
  'Serving',
  'Serve-Receive',
  'Setting',
  'Attacking',
  'Blocking/Defense',
  'Conditioning',
];

export const ARROW_COLORS: { name: string; hex: string }[] = [
  { name: 'Orange', hex: '#F97316' },
  { name: 'Sky', hex: '#38BDF8' },
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Yellow', hex: '#FACC15' },
  { name: 'Crimson', hex: '#EF4444' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Navy', hex: '#0F172A' },
];

export const TOKEN_COLORS: { name: string; hex: string }[] = [
  { name: 'Cobalt', hex: '#2563EB' },
  { name: 'Navy', hex: '#0F2544' },
  { name: 'Teal', hex: '#0F766E' },
  { name: 'Amber', hex: '#F59E0B' },
  { name: 'Crimson', hex: '#DC2626' },
  { name: 'Slate', hex: '#334155' },
  { name: 'Purple', hex: '#7C3AED' },
];
