import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Download,
  Eraser,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Minus,
  MousePointer2,
  MoveRight,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Slash,
  Spline,
  Square,
  Trash2,
  Type,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import {
  ARROW_COLORS,
  AppPreferences,
  ArrowStyle,
  CourtOrientation,
  CourtTextAnnotation,
  CourtTheme,
  CourtView,
  CourtZoneShape,
  DrawingTool,
  ExtraItemKind,
  GamePhase,
  MovementArrow,
  PLAYER_ORDER,
  PathMode,
  PhaseBoardState,
  PlayerId,
  Point,
  RotationNumber,
  StrokeWidth,
  SystemType,
  TOKEN_COLORS,
} from '../types/volleyball';
import { checkOverlaps, getDisplayLabel } from '../utils/overlap';
import { cloneBoard } from '../utils/presets';
import { exportBoardAsPng } from '../utils/exportPng';
import { CourtBoard } from './CourtBoard';

interface StrategyViewProps {
  preferences: AppPreferences;
  currentBoard: PhaseBoardState;
  canUndo: boolean;
  canRedo: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onUpdatePreferences: (patch: Partial<AppPreferences>) => void;
  onUpdateBoard: (nextBoard: PhaseBoardState, pushHistory?: boolean) => void;
  onUndo: () => void;
  onRedo: () => void;
  onResetPhase: () => void;
  onSavePlay: (name: string, notes: string) => void;
  onRotateClockwise: () => void;
  onNotify: (msg: string) => void;
}

const ROTATIONS: RotationNumber[] = [1, 2, 3, 4, 5, 6];
const PHASES: GamePhase[] = ['Base', 'Serve', 'Serve-Receive', 'Attack'];

const TOOL_LIST: { id: DrawingTool; label: string; Icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'select', label: 'Move', Icon: MousePointer2 },
  { id: 'pen', label: 'Pen', Icon: Pencil },
  { id: 'arrow', label: 'Arrow', Icon: MoveRight },
  { id: 'dashed-arrow', label: 'Dashed', Icon: Minus },
  { id: 'curve', label: 'Arc', Icon: Spline },
  { id: 'line', label: 'Line', Icon: Slash },
  { id: 'circle', label: 'Circle', Icon: Circle },
  { id: 'rect', label: 'Zone', Icon: Square },
  { id: 'text', label: 'Text', Icon: Type },
  { id: 'eraser', label: 'Erase', Icon: Eraser },
];

const THEME_OPTIONS: { id: CourtTheme; label: string; swatch: string }[] = [
  { id: 'taraflex', label: 'Taraflex', swatch: '#2563A8' },
  { id: 'indoor', label: 'Maple', swatch: '#E07D38' },
  { id: 'chalk', label: 'Light', swatch: '#F1F5F9' },
  { id: 'beach', label: 'Beach', swatch: '#E8C078' },
];

export const StrategyView: React.FC<StrategyViewProps> = ({
  preferences,
  currentBoard,
  canUndo,
  canRedo,
  isFullscreen,
  onToggleFullscreen,
  onUpdatePreferences,
  onUpdateBoard,
  onUndo,
  onRedo,
  onResetPhase,
  onSavePlay,
  onRotateClockwise,
  onNotify,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [selectedPlayerId, setSelectedPlayerId] = useState<PlayerId | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Save Play Modal
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [playName, setPlayName] = useState('');
  const [playNotes, setPlayNotes] = useState('');

  // Text Annotation Modal
  const [textModal, setTextModal] = useState<{
    isNew: boolean;
    id?: string;
    pos: Point;
    value: string;
    color: string;
  } | null>(null);

  const {
    system,
    rotation,
    phase,
    courtView,
    courtOrientation,
    courtTheme,
    liberoEnabled,
    showZones,
    showOverlapOverlay,
    overlapCheckEnabled,
    activeTool,
    arrowStyle,
    pathMode,
    arrowColor,
    strokeWidth,
  } = preferences;

  const overlaps = useMemo(
    () =>
      overlapCheckEnabled
        ? checkOverlaps(currentBoard.players, liberoEnabled, system)
        : [],
    [overlapCheckEnabled, currentBoard.players, liberoEnabled, system]
  );

  const isPostServePhase = phase === 'Attack';
  const totalDrawings =
    currentBoard.arrows.length +
    (currentBoard.shapes?.length ?? 0) +
    (currentBoard.texts?.length ?? 0);

  function handleMoveActor(
    actorId: PlayerId | 'BALL',
    startPos: Point,
    endPos: Point,
    pathPoints: Point[]
  ) {
    const dist = Math.hypot(endPos.x - startPos.x, endPos.y - startPos.y);
    if (dist < 0.6) return;

    const next = cloneBoard(currentBoard);
    if (actorId === 'BALL') {
      next.ball = { x: Number(endPos.x.toFixed(1)), y: Number(endPos.y.toFixed(1)) };
    } else {
      next.players[actorId] = {
        ...next.players[actorId],
        x: Number(endPos.x.toFixed(1)),
        y: Number(endPos.y.toFixed(1)),
      };
    }

    if (arrowStyle !== 'off' && dist >= 2.2) {
      next.arrows.push({
        id: `arr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        actorId,
        kind: arrowStyle === 'dashed' ? 'dashed-arrow' : 'arrow',
        style: arrowStyle,
        mode: pathMode,
        color: arrowColor,
        strokeWidth,
        points: pathPoints.map((p) => ({
          x: Number(p.x.toFixed(1)),
          y: Number(p.y.toFixed(1)),
        })),
      });
    }

    onUpdateBoard(next, true);
  }

  function handleMoveExtra(id: string, pos: Point) {
    const next = cloneBoard(currentBoard);
    next.extras = (next.extras ?? []).map((item) =>
      item.id === id ? { ...item, x: pos.x, y: pos.y } : item
    );
    onUpdateBoard(next, true);
  }

  function handleMoveText(id: string, pos: Point) {
    const next = cloneBoard(currentBoard);
    next.texts = (next.texts ?? []).map((t) =>
      t.id === id ? { ...t, x: pos.x, y: pos.y } : t
    );
    onUpdateBoard(next, true);
  }

  function handleMoveArrow(id: string, dx: number, dy: number) {
    const next = cloneBoard(currentBoard);
    next.arrows = next.arrows.map((a) =>
      a.id === id
        ? {
            ...a,
            points: a.points.map((p) => ({
              x: Number((p.x + dx).toFixed(1)),
              y: Number((p.y + dy).toFixed(1)),
            })),
          }
        : a
    );
    onUpdateBoard(next, true);
  }

  function handleMoveShape(id: string, x: number, y: number) {
    const next = cloneBoard(currentBoard);
    next.shapes = (next.shapes ?? []).map((s) =>
      s.id === id ? { ...s, x, y } : s
    );
    onUpdateBoard(next, true);
  }

  function handleAddArrow(arrow: MovementArrow) {
    const next = cloneBoard(currentBoard);
    next.arrows.push(arrow);
    onUpdateBoard(next, true);
  }

  function handleAddShape(shape: CourtZoneShape) {
    const next = cloneBoard(currentBoard);
    next.shapes = [...(next.shapes ?? []), shape];
    onUpdateBoard(next, true);
  }

  function handleRequestAddText(pos: Point) {
    setTextModal({
      isNew: true,
      pos,
      value: '',
      color: arrowColor,
    });
  }

  function handleEditText(item: CourtTextAnnotation) {
    setTextModal({
      isNew: false,
      id: item.id,
      pos: { x: item.x, y: item.y },
      value: item.text,
      color: item.color,
    });
  }

  function handleSubmitText(e: React.FormEvent) {
    e.preventDefault();
    if (!textModal || !textModal.value.trim()) return;
    const next = cloneBoard(currentBoard);
    const trimmed = textModal.value.trim().toUpperCase().slice(0, 18);
    if (textModal.isNew) {
      next.texts = [
        ...(next.texts ?? []),
        {
          id: `txt-${Date.now()}`,
          x: Number(textModal.pos.x.toFixed(1)),
          y: Number(textModal.pos.y.toFixed(1)),
          text: trimmed,
          color: textModal.color,
        },
      ];
    } else if (textModal.id) {
      next.texts = (next.texts ?? []).map((t) =>
        t.id === textModal.id ? { ...t, text: trimmed, color: textModal.color } : t
      );
    }
    onUpdateBoard(next, true);
    setTextModal(null);
    onUpdatePreferences({ activeTool: 'select' });
  }

  function handleEraseElement(target: { kind: 'arrow' | 'shape' | 'text' | 'extra'; id: string }) {
    const next = cloneBoard(currentBoard);
    if (target.kind === 'arrow') {
      next.arrows = next.arrows.filter((a) => a.id !== target.id);
    } else if (target.kind === 'shape') {
      next.shapes = (next.shapes ?? []).filter((s) => s.id !== target.id);
    } else if (target.kind === 'text') {
      next.texts = (next.texts ?? []).filter((t) => t.id !== target.id);
    } else if (target.kind === 'extra') {
      next.extras = (next.extras ?? []).filter((i) => i.id !== target.id);
    }
    onUpdateBoard(next, true);
  }

  function handleAddExtra(kind: ExtraItemKind) {
    const next = cloneBoard(currentBoard);
    const offset = ((next.extras?.length ?? 0) % 5) * 4;
    const isOpp = kind === 'opponent';
    const x = isOpp ? 35 + offset : 45 + offset;
    const y = isOpp && courtView === 'full' ? -25 - offset : 42 + offset;
    next.extras = [
      ...(next.extras ?? []),
      {
        id: `ext-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        kind,
        x,
        y,
        label:
          kind === 'opponent'
            ? `O${((next.extras ?? []).filter((e) => e.kind === 'opponent').length % 6) + 1}`
            : kind === 'player'
            ? `P${((next.extras ?? []).filter((e) => e.kind === 'player').length % 6) + 1}`
            : undefined,
        color:
          kind === 'opponent'
            ? '#DC2626'
            : kind === 'cone'
            ? '#F97316'
            : kind === 'hoop'
            ? '#FACC15'
            : '#0F766E',
      },
    ];
    onUpdateBoard(next, true);
    onUpdatePreferences({ activeTool: 'select' });
    onNotify(`Added ${kind} marker`);
  }

  function handleAddOpponentLineup() {
    const next = cloneBoard(currentBoard);
    const nonOpp = (next.extras ?? []).filter((i) => i.kind !== 'opponent');
    const oppCoords = [
      { label: 'O4', x: 80, y: -18 },
      { label: 'O3', x: 50, y: -18 },
      { label: 'O2', x: 20, y: -18 },
      { label: 'O5', x: 80, y: -66 },
      { label: 'O6', x: 50, y: -66 },
      { label: 'O1', x: 20, y: -66 },
    ];
    next.extras = [
      ...nonOpp,
      ...oppCoords.map((o, i) => ({
        id: `opp-${Date.now()}-${i}`,
        kind: 'opponent' as ExtraItemKind,
        x: o.x,
        y: o.y,
        label: o.label,
        color: '#DC2626',
      })),
    ];
    onUpdateBoard(next, true);
    if (courtView !== 'full') {
      onUpdatePreferences({ courtView: 'full', activeTool: 'select' });
    } else {
      onUpdatePreferences({ activeTool: 'select' });
    }
    onNotify('Added 6 opposing players');
  }

  function handleClearDrawings() {
    if (totalDrawings === 0) return;
    const next = cloneBoard(currentBoard);
    next.arrows = [];
    next.shapes = [];
    next.texts = [];
    onUpdateBoard(next, true);
    onNotify('Cleared drawings & annotations');
  }

  function handleClearExtras() {
    if ((currentBoard.extras?.length ?? 0) === 0) return;
    const next = cloneBoard(currentBoard);
    next.extras = [];
    onUpdateBoard(next, true);
    onNotify('Removed extra markers');
  }

  function handleStepPhase(dir: -1 | 1) {
    const idx = PHASES.indexOf(phase);
    const nextIdx = (idx + dir + PHASES.length) % PHASES.length;
    onUpdatePreferences({ phase: PHASES[nextIdx] });
  }

  async function handleExportPng() {
    if (!svgRef.current || isExporting) return;
    setIsExporting(true);
    try {
      await exportBoardAsPng({
        svgElement: svgRef.current,
        title: `${system} · Rotation ${rotation} · ${phase}`,
        subtitle: 'Sideout Tactical Board',
        theme: courtTheme,
        filename: `sideout-${system}-R${rotation}-${phase.toLowerCase()}.png`,
      });
      onNotify('Exported 1200×720 PNG image');
    } catch {
      onNotify('Could not export PNG on this browser');
    } finally {
      setIsExporting(false);
    }
  }

  function handleUpdateSelectedPlayer(patch: { customLabel?: string; customColor?: string }) {
    if (!selectedPlayerId) return;
    const next = cloneBoard(currentBoard);
    next.players[selectedPlayerId] = {
      ...next.players[selectedPlayerId],
      ...patch,
    };
    onUpdateBoard(next, true);
  }

  function handleOpenSave() {
    setPlayName(`${system} R${rotation} ${phase}`);
    setPlayNotes('');
    setShowSaveModal(true);
  }

  function handleSubmitSave(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = playName.trim();
    if (!trimmed) return;
    onSavePlay(trimmed, playNotes.trim());
    setShowSaveModal(false);
  }

  const selectedPlayer = selectedPlayerId ? currentBoard.players[selectedPlayerId] : null;
  const selectedPlayerMeta = selectedPlayerId
    ? getDisplayLabel(selectedPlayerId, currentBoard.players, liberoEnabled, system)
    : null;

  return (
    <div
      className={`w-full flex flex-col ${
        isFullscreen ? 'fixed inset-0 z-50 bg-[#0B1220] p-2 sm:p-3' : 'px-2.5 sm:px-4 pt-2.5 pb-20 md:pb-4'
      }`}
    >
      {/* Compact Studio Context Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        {/* Phase Stepper + System/Rotation quick chip */}
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="flex items-center bg-[#151F30] border border-[#243248] rounded-xl p-0.5">
            <button
              type="button"
              onClick={() => handleStepPhase(-1)}
              aria-label="Previous phase"
              className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-300 hover:bg-[#22304A] hover:text-white cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs sm:text-sm font-semibold text-white whitespace-nowrap tabular-nums">
              {system} · R{rotation} · {phase}
            </span>
            <button
              type="button"
              onClick={() => handleStepPhase(1)}
              aria-label="Next phase"
              className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-300 hover:bg-[#22304A] hover:text-white cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onRotateClockwise}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-500 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            title="Rotate all 6 players clockwise"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Rotate</span>
          </button>
        </div>

        {/* Right Quick Actions: Undo, Redo, Save, Export PNG, Fullscreen, Inspector Toggle */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo"
            title="Undo"
            className="w-9 h-9 flex items-center justify-center rounded-xl bg-[#151F30] border border-[#243248] text-slate-200 hover:bg-[#1E2C43] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo"
            title="Redo"
            className="w-9 h-9 flex items-center justify-center rounded-xl bg-[#151F30] border border-[#243248] text-slate-200 hover:bg-[#1E2C43] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            disabled={isExporting}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl bg-[#151F30] border border-[#243248] text-slate-100 text-xs font-semibold hover:bg-[#1E2C43] cursor-pointer whitespace-nowrap"
            title="Download 1200×720 PNG"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isExporting ? 'Saving...' : 'PNG'}</span>
          </button>
          <button
            type="button"
            onClick={handleOpenSave}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl bg-[#151F30] border border-[#243248] text-slate-100 text-xs font-semibold hover:bg-[#1E2C43] cursor-pointer whitespace-nowrap"
            title="Save play to playbook"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Save</span>
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen court'}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen court'}
            className="w-9 h-9 flex items-center justify-center rounded-xl bg-[#151F30] border border-[#243248] text-slate-200 hover:bg-[#1E2C43] cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          {!isFullscreen && (
            <button
              type="button"
              onClick={() => setInspectorOpen((v) => !v)}
              aria-label={inspectorOpen ? 'Collapse settings panel' : 'Open settings panel'}
              title={inspectorOpen ? 'Hide inspector' : 'Show inspector'}
              className="hidden lg:flex w-9 h-9 items-center justify-center rounded-xl bg-[#151F30] border border-[#243248] text-slate-200 hover:bg-[#1E2C43] cursor-pointer"
            >
              {inspectorOpen ? (
                <PanelRightClose className="w-4 h-4" />
              ) : (
                <PanelRightOpen className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Main CourtDraw Studio Layout: Left Tool Dock | Center Court | Right Collapsible Inspector */}
      <div className="flex-1 flex flex-col lg:flex-row gap-2.5 sm:gap-3 min-h-0">
        {/* Left Vertical Drawing Tool Dock (Horizontal scrollable rail on mobile) */}
        <aside
          aria-label="Drawing tools"
          className="flex lg:flex-col items-center gap-1 p-1.5 bg-[#151F30] border border-[#243248] rounded-2xl overflow-x-auto lg:overflow-y-auto no-scrollbar shrink-0"
        >
          {TOOL_LIST.map(({ id, label, Icon }) => {
            const active = activeTool === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onUpdatePreferences({ activeTool: id })}
                title={label}
                aria-label={label}
                aria-pressed={active}
                className={`min-w-[44px] lg:w-14 h-11 lg:h-12 px-2 flex flex-col items-center justify-center gap-0.5 rounded-xl transition-all shrink-0 cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-900/40'
                    : 'text-slate-300 hover:bg-[#1F2D45] hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="text-[10px] font-semibold leading-none">{label}</span>
              </button>
            );
          })}

          <div className="w-px h-7 lg:w-8 lg:h-px bg-[#243248] mx-1 lg:my-1 shrink-0" />

          <button
            type="button"
            onClick={handleClearDrawings}
            disabled={totalDrawings === 0}
            title="Clear all drawings"
            aria-label="Clear all drawings"
            className="min-w-[44px] lg:w-14 h-11 lg:h-12 px-2 flex flex-col items-center justify-center gap-0.5 rounded-xl text-slate-400 hover:bg-red-500/20 hover:text-red-300 disabled:opacity-35 disabled:cursor-not-allowed shrink-0 cursor-pointer"
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span className="text-[10px] font-semibold leading-none">Clear</span>
          </button>
        </aside>

        {/* Center Court Canvas + Bottom Palette & Overlap Strip */}
        <div className="flex-1 flex flex-col gap-2.5 min-w-0 min-h-0">
          <div className="flex-1 min-h-[300px] sm:min-h-[420px] flex items-center justify-center">
            <CourtBoard
              svgRef={svgRef}
              board={currentBoard}
              courtView={courtView}
              courtOrientation={courtOrientation}
              courtTheme={courtTheme}
              system={system}
              liberoEnabled={liberoEnabled}
              showZones={showZones}
              showOverlapOverlay={overlapCheckEnabled && showOverlapOverlay}
              overlaps={overlaps}
              activeTool={activeTool}
              arrowStyle={arrowStyle}
              pathMode={pathMode}
              arrowColor={arrowColor}
              strokeWidth={strokeWidth}
              selectedPlayerId={selectedPlayerId}
              onSelectPlayer={setSelectedPlayerId}
              onMoveActor={handleMoveActor}
              onMoveExtra={handleMoveExtra}
              onMoveText={handleMoveText}
              onMoveArrow={handleMoveArrow}
              onMoveShape={handleMoveShape}
              onAddArrow={handleAddArrow}
              onAddShape={handleAddShape}
              onRequestAddText={handleRequestAddText}
              onEditText={handleEditText}
              onEraseElement={handleEraseElement}
            />
          </div>

          {/* Bottom Floating Palette Bar: Colors + Thickness + Overlap Status */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#151F30] border border-[#243248] rounded-2xl">
            {/* Color swatches */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {ARROW_COLORS.map((c) => {
                const selected = arrowColor.toUpperCase() === c.hex.toUpperCase();
                return (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => onUpdatePreferences({ arrowColor: c.hex })}
                    aria-label={`Color ${c.name}`}
                    className={`w-7 h-7 rounded-full transition-transform cursor-pointer flex items-center justify-center ${
                      selected ? 'ring-2 ring-offset-2 ring-offset-[#151F30] ring-sky-400 scale-110' : 'hover:scale-105'
                    } ${c.hex === '#0F172A' ? 'border border-slate-500' : ''}`}
                    style={{ backgroundColor: c.hex }}
                  />
                );
              })}

              {/* Custom color picker */}
              {(() => {
                const isCustom = !ARROW_COLORS.some(
                  (c) => c.hex.toUpperCase() === arrowColor.toUpperCase()
                );
                return (
                  <label
                    title={`Custom color (${arrowColor.toUpperCase()})`}
                    className={`relative w-7 h-7 rounded-full cursor-pointer flex items-center justify-center transition-transform hover:scale-105 overflow-hidden ${
                      isCustom
                        ? 'ring-2 ring-offset-2 ring-offset-[#151F30] ring-sky-400 scale-110'
                        : 'border border-dashed border-slate-400'
                    }`}
                    style={{
                      background: isCustom
                        ? arrowColor
                        : 'conic-gradient(#EF4444, #FACC15, #10B981, #38BDF8, #8B5CF6, #EF4444)',
                    }}
                  >
                    <input
                      type="color"
                      value={arrowColor}
                      onChange={(e) => onUpdatePreferences({ arrowColor: e.target.value })}
                      aria-label="Pick custom drawing color"
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                    {!isCustom && (
                      <span className="w-3.5 h-3.5 rounded-full bg-[#151F30] text-white text-[10px] font-bold flex items-center justify-center pointer-events-none leading-none">
                        +
                      </span>
                    )}
                  </label>
                );
              })()}

              <div className="w-px h-5 bg-[#2A3A54] mx-1" />

              {/* Stroke thickness */}
              <div className="flex items-center gap-0.5 bg-[#0F172A] p-0.5 rounded-lg">
                {([1, 2, 3] as StrokeWidth[]).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => onUpdatePreferences({ strokeWidth: w })}
                    aria-label={`Stroke width ${w}`}
                    className={`w-8 h-7 flex items-center justify-center rounded-md cursor-pointer ${
                      strokeWidth === w ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <span
                      className="rounded-full bg-current block w-4"
                      style={{ height: `${w === 1 ? 1.5 : w === 2 ? 3 : 5}px` }}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Compact Live Overlap Toggle / Status */}
            <button
              type="button"
              onClick={() => onUpdatePreferences({ overlapCheckEnabled: !overlapCheckEnabled })}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                !overlapCheckEnabled
                  ? 'bg-[#0F172A] text-slate-400 hover:text-white border border-[#243248]'
                  : overlaps.length === 0
                  ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  : isPostServePhase
                  ? 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                  : 'bg-red-500/20 text-red-300 hover:bg-red-500/30'
              }`}
              title={overlapCheckEnabled ? 'Disable overlap check' : 'Enable overlap check'}
            >
              {!overlapCheckEnabled ? (
                <EyeOff className="w-3.5 h-3.5 shrink-0" />
              ) : overlaps.length === 0 ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="whitespace-nowrap">
                {!overlapCheckEnabled
                  ? 'Overlap check off'
                  : overlaps.length === 0
                  ? 'Legal alignment'
                  : `${overlaps.length} overlap${overlaps.length === 1 ? '' : 's'}`}
              </span>
            </button>
          </div>

          {/* Detailed Overlap Messages (only shown when enabled, violations exist, and not fullscreen) */}
          {!isFullscreen && overlapCheckEnabled && overlaps.length > 0 && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs border ${
                isPostServePhase
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                  : 'bg-red-500/12 border-red-500/35 text-red-200'
              }`}
            >
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {overlaps.map((v) => (
                  <span key={v.id}>{v.message}</span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Collapsible Inspector Panel */}
        {!isFullscreen && inspectorOpen && (
          <aside className="w-full lg:w-[296px] xl:w-[316px] shrink-0 space-y-3 lg:overflow-y-auto lg:max-h-[calc(100vh-120px)] pr-0.5">
            {/* Selected Player Quick Editor (appears when a player is tapped in Move mode) */}
            {selectedPlayer && selectedPlayerMeta && (
              <section className="rounded-2xl bg-[#151F30] border border-sky-500/40 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      Edit Token: {selectedPlayerMeta.short}
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Zone {selectedPlayer.zone} · {selectedPlayerMeta.full}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPlayerId(null)}
                    aria-label="Close token editor"
                    className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:bg-[#22304A] hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    Custom jersey label
                  </label>
                  <input
                    type="text"
                    maxLength={5}
                    value={selectedPlayer.customLabel ?? ''}
                    placeholder={selectedPlayer.id}
                    onChange={(e) =>
                      handleUpdateSelectedPlayer({
                        customLabel: e.target.value.toUpperCase() || undefined,
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg bg-[#0F172A] border border-[#2A3A54] text-xs font-semibold text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-medium text-slate-400">Token color</span>
                    {selectedPlayer.customColor && (
                      <button
                        type="button"
                        onClick={() => handleUpdateSelectedPlayer({ customColor: undefined })}
                        className="text-[11px] text-sky-400 hover:text-sky-300 cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {TOKEN_COLORS.map((tc) => (
                      <button
                        key={tc.hex}
                        type="button"
                        onClick={() => handleUpdateSelectedPlayer({ customColor: tc.hex })}
                        aria-label={`Set token color ${tc.name}`}
                        className={`w-6 h-6 rounded-full cursor-pointer ${
                          selectedPlayer.customColor?.toUpperCase() === tc.hex.toUpperCase()
                            ? 'ring-2 ring-white ring-offset-2 ring-offset-[#151F30]'
                            : ''
                        }`}
                        style={{ backgroundColor: tc.hex }}
                      />
                    ))}
                    <label
                      title="Custom token color"
                      className={`relative w-6 h-6 rounded-full cursor-pointer flex items-center justify-center overflow-hidden ${
                        selectedPlayer.customColor &&
                        !TOKEN_COLORS.some(
                          (tc) => tc.hex.toUpperCase() === selectedPlayer.customColor?.toUpperCase()
                        )
                          ? 'ring-2 ring-white ring-offset-2 ring-offset-[#151F30]'
                          : 'border border-dashed border-slate-400'
                      }`}
                      style={{
                        background:
                          selectedPlayer.customColor &&
                          !TOKEN_COLORS.some(
                            (tc) => tc.hex.toUpperCase() === selectedPlayer.customColor?.toUpperCase()
                          )
                            ? selectedPlayer.customColor
                            : 'conic-gradient(#EF4444, #FACC15, #10B981, #38BDF8, #8B5CF6, #EF4444)',
                      }}
                    >
                      <input
                        type="color"
                        value={selectedPlayer.customColor ?? '#2563EB'}
                        onChange={(e) =>
                          handleUpdateSelectedPlayer({ customColor: e.target.value })
                        }
                        aria-label="Pick custom token color"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                    </label>
                  </div>
                </div>
              </section>
            )}

            {/* Rotation System & Phases */}
            <section className="rounded-2xl bg-[#151F30] border border-[#243248] p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">Rotation &amp; Phase</h2>
                <button
                  type="button"
                  onClick={onResetPhase}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-white cursor-pointer"
                  title="Reset current phase to preset"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 bg-[#0F172A] rounded-xl">
                {(['5-1', '6-2'] as SystemType[]).map((sys) => (
                  <button
                    key={sys}
                    type="button"
                    onClick={() => onUpdatePreferences({ system: sys })}
                    className={`py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      system === sys ? 'bg-[#22324D] text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {sys} System
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-6 gap-1">
                {ROTATIONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => onUpdatePreferences({ rotation: r })}
                    className={`h-9 rounded-lg text-xs font-bold font-mono tabular-nums cursor-pointer transition-colors ${
                      rotation === r
                        ? 'bg-blue-600 text-white'
                        : 'bg-[#0F172A] text-slate-300 hover:bg-[#1F2D45]'
                    }`}
                  >
                    R{r}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-1">
                {PHASES.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onUpdatePreferences({ phase: p })}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      phase === p
                        ? 'bg-[#22324D] text-sky-300 ring-1 ring-sky-500/40'
                        : 'bg-[#0F172A] text-slate-400 hover:text-white'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onUpdatePreferences({ liberoEnabled: !liberoEnabled })}
                className={`w-full py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                  liberoEnabled
                    ? 'bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40'
                    : 'bg-[#0F172A] text-slate-400 hover:text-white'
                }`}
              >
                <span>Libero (L) replaces back-row MB</span>
                <span className="font-mono">{liberoEnabled ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => onUpdatePreferences({ overlapCheckEnabled: !overlapCheckEnabled })}
                className={`w-full py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                  overlapCheckEnabled
                    ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/35'
                    : 'bg-[#0F172A] text-slate-400 hover:text-white'
                }`}
              >
                <span>Overlap Check</span>
                <span className="font-mono">{overlapCheckEnabled ? 'ON' : 'OFF'}</span>
              </button>
            </section>

            {/* Court Setup & Themes */}
            <section className="rounded-2xl bg-[#151F30] border border-[#243248] p-3.5 space-y-3">
              <h2 className="text-sm font-bold text-white">Court View &amp; Surface</h2>

              <div className="grid grid-cols-2 gap-1 p-1 bg-[#0F172A] rounded-xl">
                {(['full', 'half'] as CourtView[]).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => onUpdatePreferences({ courtView: v })}
                    className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      courtView === v ? 'bg-[#22324D] text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {v === 'full' ? 'Full Court' : 'Half Court'}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 bg-[#0F172A] rounded-xl">
                {(['horizontal', 'vertical'] as CourtOrientation[]).map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => onUpdatePreferences({ courtOrientation: o })}
                    className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      courtOrientation === o ? 'bg-[#22324D] text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {o === 'horizontal' ? 'Horizontal' : 'Vertical'}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {THEME_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onUpdatePreferences({ courtTheme: t.id })}
                    className={`p-1.5 rounded-lg flex flex-col items-center gap-1 border text-[10px] font-semibold cursor-pointer transition-colors ${
                      courtTheme === t.id
                        ? 'bg-[#22324D] border-sky-400 text-white'
                        : 'bg-[#0F172A] border-transparent text-slate-400 hover:text-white'
                    }`}
                  >
                    <span
                      className="w-6 h-4 rounded-sm border border-white/25"
                      style={{ backgroundColor: t.swatch }}
                    />
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => onUpdatePreferences({ showZones: !showZones })}
                className="w-full py-2 px-3 rounded-xl bg-[#0F172A] text-xs font-medium text-slate-300 hover:text-white flex items-center justify-between cursor-pointer"
              >
                <span>Show Zone Numbers (1–6)</span>
                {showZones ? <Eye className="w-3.5 h-3.5 text-sky-400" /> : <EyeOff className="w-3.5 h-3.5 text-slate-500" />}
              </button>
            </section>

            {/* Auto-Path on Drag (for Move Tool) */}
            <section className="rounded-2xl bg-[#151F30] border border-[#243248] p-3.5 space-y-2.5">
              <h2 className="text-sm font-bold text-white">Auto-Path on Drag</h2>
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#0F172A] rounded-xl">
                {(
                  [
                    { id: 'off', label: 'Off' },
                    { id: 'solid', label: 'Arrow' },
                    { id: 'dashed', label: 'Dashed' },
                  ] as { id: ArrowStyle; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdatePreferences({ arrowStyle: opt.id })}
                    className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      arrowStyle === opt.id ? 'bg-[#22324D] text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className={`grid grid-cols-2 gap-1 p-1 bg-[#0F172A] rounded-xl ${arrowStyle === 'off' ? 'opacity-40 pointer-events-none' : ''}`}>
                {(
                  [
                    { id: 'straight', label: 'Straight' },
                    { id: 'exact', label: 'Exact Path' },
                  ] as { id: PathMode; label: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onUpdatePreferences({ pathMode: m.id })}
                    className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      pathMode === m.id ? 'bg-[#22324D] text-sky-300' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </section>

            {/* CourtDraw Equipment & Opponent Tokens */}
            <section className="rounded-2xl bg-[#151F30] border border-[#243248] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">Add Tokens &amp; Gear</h2>
                {(currentBoard.extras?.length ?? 0) > 0 && (
                  <button
                    type="button"
                    onClick={handleClearExtras}
                    className="text-[11px] text-red-400 hover:text-red-300 cursor-pointer"
                  >
                    Clear ({currentBoard.extras?.length})
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleAddOpponentLineup}
                className="w-full py-2 px-3 rounded-xl bg-red-600/20 border border-red-500/40 text-red-200 text-xs font-semibold hover:bg-red-600/30 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Add 6 Opponent Players</span>
              </button>

              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { kind: 'opponent', label: 'Opponent' },
                    { kind: 'player', label: 'Player' },
                    { kind: 'cone', label: 'Cone' },
                    { kind: 'hoop', label: 'Target Hoop' },
                    { kind: 'ball', label: 'Extra Ball' },
                  ] as { kind: ExtraItemKind; label: string }[]
                ).map((item) => (
                  <button
                    key={item.kind}
                    type="button"
                    onClick={() => handleAddExtra(item.kind)}
                    className="py-2 px-2.5 rounded-xl bg-[#0F172A] border border-[#243248] text-slate-200 text-xs font-medium hover:bg-[#1E2C43] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                ))}
              </div>
            </section>
          </aside>
        )}
      </div>

      {/* Save Custom Play Modal */}
      {showSaveModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setShowSaveModal(false)}
        >
          <form
            onSubmit={handleSubmitSave}
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-[#151F30] border border-[#2A3A54] p-6 shadow-2xl space-y-4 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-white">Save Play to Playbook</h3>
                <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                  {system} · R{rotation} · {phase} · {totalDrawings} marks
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-400 hover:bg-[#22304A] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label htmlFor="play-name" className="block text-xs font-semibold text-slate-300 mb-1.5">
                Play name
              </label>
              <input
                id="play-name"
                type="text"
                required
                value={playName}
                onChange={(e) => setPlayName(e.target.value)}
                placeholder="e.g., R2 Slide Option vs Double Block"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B1220] border border-[#2A3A54] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label htmlFor="play-notes" className="block text-xs font-semibold text-slate-300 mb-1.5">
                Coaching notes
              </label>
              <textarea
                id="play-notes"
                rows={3}
                value={playNotes}
                onChange={(e) => setPlayNotes(e.target.value)}
                placeholder="Key reads, seam responsibilities, or coverage cues..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1220] border border-[#2A3A54] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowSaveModal(false)}
                className="flex-1 min-h-[44px] rounded-xl border border-[#2A3A54] text-sm font-semibold text-slate-300 hover:bg-[#1F2D45] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 cursor-pointer"
              >
                Save Play
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Text Annotation Modal */}
      {textModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setTextModal(null)}
        >
          <form
            onSubmit={handleSubmitText}
            className="w-full max-w-sm rounded-t-3xl sm:rounded-2xl bg-[#151F30] border border-[#2A3A54] p-6 shadow-2xl space-y-4 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">
                {textModal.isNew ? 'Add Court Label' : 'Edit Court Label'}
              </h3>
              <button
                type="button"
                onClick={() => setTextModal(null)}
                className="w-9 h-9 flex items-center justify-center rounded-xl text-slate-400 hover:bg-[#22304A] hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <input
              type="text"
              autoFocus
              required
              maxLength={18}
              value={textModal.value}
              onChange={(e) => setTextModal({ ...textModal, value: e.target.value })}
              placeholder="e.g., PIPE, SEAM, SHORT"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B1220] border border-[#2A3A54] text-sm font-semibold text-white uppercase placeholder:text-slate-500 placeholder:normal-case focus:outline-none focus:ring-2 focus:ring-blue-500"
            />

            <div className="flex items-center gap-2 flex-wrap">
              {ARROW_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setTextModal({ ...textModal, color: c.hex })}
                  aria-label={`Label color ${c.name}`}
                  className={`w-7 h-7 rounded-full cursor-pointer ${
                    textModal.color.toUpperCase() === c.hex.toUpperCase()
                      ? 'ring-2 ring-sky-400 ring-offset-2 ring-offset-[#151F30]'
                      : ''
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
              <label
                title="Custom label color"
                className={`relative w-7 h-7 rounded-full cursor-pointer flex items-center justify-center overflow-hidden ${
                  !ARROW_COLORS.some(
                    (c) => c.hex.toUpperCase() === textModal.color.toUpperCase()
                  )
                    ? 'ring-2 ring-sky-400 ring-offset-2 ring-offset-[#151F30]'
                    : 'border border-dashed border-slate-400'
                }`}
                style={{
                  background: !ARROW_COLORS.some(
                    (c) => c.hex.toUpperCase() === textModal.color.toUpperCase()
                  )
                    ? textModal.color
                    : 'conic-gradient(#EF4444, #FACC15, #10B981, #38BDF8, #8B5CF6, #EF4444)',
                }}
              >
                <input
                  type="color"
                  value={textModal.color}
                  onChange={(e) => setTextModal({ ...textModal, color: e.target.value })}
                  aria-label="Pick custom label color"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTextModal(null)}
                className="flex-1 min-h-[44px] rounded-xl border border-[#2A3A54] text-sm font-semibold text-slate-300 hover:bg-[#1F2D45] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-500 cursor-pointer"
              >
                {textModal.isNew ? 'Place Label' : 'Update'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
