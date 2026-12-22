import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowStyle,
  CourtOrientation,
  CourtTextAnnotation,
  CourtTheme,
  CourtView,
  CourtZoneShape,
  DrawingTool,
  ExtraBoardItem,
  MovementArrow,
  OverlapViolation,
  PLAYER_ORDER,
  PathMode,
  PhaseBoardState,
  PlayerId,
  Point,
  StrokeWidth,
  SystemType,
} from '../types/volleyball';
import { getDisplayLabel } from '../utils/overlap';
import { buildCurveArcPoints, buildSmoothPath, simplifyPoints } from '../utils/svgPath';

interface CourtBoardProps {
  svgRef?: React.RefObject<SVGSVGElement | null>;
  board: PhaseBoardState;
  courtView: CourtView;
  courtOrientation: CourtOrientation;
  courtTheme: CourtTheme;
  system: SystemType;
  liberoEnabled: boolean;
  showZones: boolean;
  showOverlapOverlay: boolean;
  overlaps: OverlapViolation[];
  activeTool: DrawingTool;
  arrowStyle: ArrowStyle;
  pathMode: PathMode;
  arrowColor: string;
  strokeWidth: StrokeWidth;
  selectedPlayerId: PlayerId | null;
  onSelectPlayer: (id: PlayerId | null) => void;
  onMoveActor: (
    actorId: PlayerId | 'BALL',
    startPos: Point,
    endPos: Point,
    pathPoints: Point[]
  ) => void;
  onMoveExtra: (id: string, pos: Point) => void;
  onMoveText: (id: string, pos: Point) => void;
  onMoveArrow: (id: string, dx: number, dy: number) => void;
  onMoveShape: (id: string, x: number, y: number) => void;
  onAddArrow: (arrow: MovementArrow) => void;
  onAddShape: (shape: CourtZoneShape) => void;
  onRequestAddText: (pos: Point) => void;
  onEditText: (item: CourtTextAnnotation) => void;
  onEraseElement: (target: { kind: 'arrow' | 'shape' | 'text' | 'extra'; id: string }) => void;
}

type DragMode =
  | { type: 'actor'; actorId: PlayerId | 'BALL'; pointerId: number; start: Point; current: Point; raw: Point[]; offset: Point; moved: boolean }
  | { type: 'extra'; id: string; pointerId: number; current: Point; offset: Point }
  | { type: 'text'; id: string; pointerId: number; current: Point; offset: Point; start: Point; moved: boolean }
  | { type: 'move-arrow'; id: string; pointerId: number; startPt: Point; delta: Point }
  | { type: 'move-shape'; id: string; pointerId: number; startPt: Point; startX: number; startY: number; delta: Point }
  | { type: 'draw-arrow'; pointerId: number; start: Point; current: Point; raw: Point[] }
  | { type: 'draw-shape'; pointerId: number; start: Point; current: Point };

const ZONE_LABEL_COORDS: { zone: number; x: number; y: number }[] = [
  { zone: 4, x: 16.5, y: 17.5 },
  { zone: 3, x: 50, y: 17.5 },
  { zone: 2, x: 83.5, y: 17.5 },
  { zone: 5, x: 16.5, y: 69 },
  { zone: 6, x: 50, y: 69 },
  { zone: 1, x: 83.5, y: 69 },
];

interface ThemePalette {
  outerBg: string;
  homeA: string;
  homeB: string;
  oppA: string;
  oppB: string;
  lineColor: string;
  zoneLineColor: string;
  zoneDiscBg: string;
  zoneText: string;
  plankColor: string;
  labelColor: string;
  netBg: string;
  netLine: string;
  isBeach?: boolean;
  isChalk?: boolean;
}

const THEME_PALETTES: Record<CourtTheme, ThemePalette> = {
  taraflex: {
    outerBg: '#1E3A5F',
    homeA: '#2563A8',
    homeB: '#1F5696',
    oppA: '#C2613A',
    oppB: '#D46E44',
    lineColor: '#FFFFFF',
    zoneLineColor: 'rgba(255,255,255,0.22)',
    zoneDiscBg: 'rgba(15,23,42,0.22)',
    zoneText: 'rgba(255,255,255,0.72)',
    plankColor: 'rgba(255,255,255,0.03)',
    labelColor: 'rgba(255,255,255,0.68)',
    netBg: 'rgba(15,23,42,0.78)',
    netLine: '#FFFFFF',
  },
  indoor: {
    outerBg: '#173A5E',
    homeA: '#E58A46',
    homeB: '#D87532',
    oppA: '#CE6B2A',
    oppB: '#DD7F3E',
    lineColor: '#FFFFFF',
    zoneLineColor: 'rgba(255,255,255,0.28)',
    zoneDiscBg: 'rgba(15,23,42,0.16)',
    zoneText: 'rgba(255,255,255,0.78)',
    plankColor: 'rgba(255,255,255,0.06)',
    labelColor: 'rgba(255,255,255,0.78)',
    netBg: 'rgba(15,23,42,0.78)',
    netLine: '#FFFFFF',
  },
  chalk: {
    outerBg: '#E2E8F0',
    homeA: '#FFFFFF',
    homeB: '#F8FAFC',
    oppA: '#F1F5F9',
    oppB: '#E9EEF5',
    lineColor: '#0F172A',
    zoneLineColor: 'rgba(15,23,42,0.18)',
    zoneDiscBg: 'rgba(15,23,42,0.06)',
    zoneText: 'rgba(15,23,42,0.45)',
    plankColor: 'rgba(15,23,42,0.025)',
    labelColor: 'rgba(15,23,42,0.52)',
    netBg: 'rgba(15,23,42,0.85)',
    netLine: '#FFFFFF',
    isChalk: true,
  },
  beach: {
    outerBg: '#0E7490',
    homeA: '#F2D091',
    homeB: '#E9C179',
    oppA: '#E3B96E',
    oppB: '#EFC986',
    lineColor: '#1E3A8A',
    zoneLineColor: 'rgba(30,58,138,0.16)',
    zoneDiscBg: 'rgba(30,58,138,0.1)',
    zoneText: 'rgba(30,58,138,0.58)',
    plankColor: 'rgba(120,72,18,0.04)',
    labelColor: 'rgba(255,255,255,0.82)',
    netBg: 'rgba(15,23,42,0.82)',
    netLine: '#FFFFFF',
    isBeach: true,
  },
};

function getStrokeUnits(w: StrokeWidth = 2, courtView: CourtView): number {
  const base = courtView === 'half' ? 1 : 1.15;
  if (w === 1) return base * 0.82;
  if (w === 3) return base * 1.72;
  return base * 1.22;
}

function getTokenColors(
  id: PlayerId,
  isLibero: boolean,
  isActiveSetter: boolean,
  customColor?: string
): { fill: string; stroke: string; text: string; badgeBg: string; badgeText: string } {
  if (customColor) {
    const isLight = customColor.toUpperCase() === '#F59E0B' || customColor.toUpperCase() === '#FACC15';
    return {
      fill: customColor,
      stroke: isLight ? '#0F172A' : '#FFFFFF',
      text: isLight ? '#0F172A' : '#FFFFFF',
      badgeBg: isLight ? '#0F172A' : '#FFFFFF',
      badgeText: isLight ? '#F8FAFC' : '#0F172A',
    };
  }
  if (isLibero) {
    return {
      fill: '#FACC15',
      stroke: '#0F172A',
      text: '#0F172A',
      badgeBg: '#0F172A',
      badgeText: '#F8FAFC',
    };
  }
  if (isActiveSetter) {
    return {
      fill: '#2563EB',
      stroke: '#FFFFFF',
      text: '#FFFFFF',
      badgeBg: '#FFFFFF',
      badgeText: '#1E3A8A',
    };
  }
  if (id === 'MB1' || id === 'MB2') {
    return {
      fill: '#0F766E',
      stroke: '#FFFFFF',
      text: '#FFFFFF',
      badgeBg: '#FFFFFF',
      badgeText: '#115E59',
    };
  }
  if (id === 'OPP') {
    return {
      fill: '#334155',
      stroke: '#FFFFFF',
      text: '#FFFFFF',
      badgeBg: '#FFFFFF',
      badgeText: '#0F172A',
    };
  }
  return {
    fill: '#0F2544',
    stroke: '#FFFFFF',
    text: '#FFFFFF',
    badgeBg: '#FFFFFF',
    badgeText: '#0F2544',
  };
}

function getMarkerId(color: string): string {
  return `cd-arrow-${color.replace('#', '').toLowerCase()}`;
}

export const CourtBoard: React.FC<CourtBoardProps> = ({
  svgRef: externalRef,
  board,
  courtView,
  courtOrientation,
  courtTheme,
  system,
  liberoEnabled,
  showZones,
  showOverlapOverlay,
  overlaps,
  activeTool,
  arrowStyle,
  pathMode,
  arrowColor,
  strokeWidth,
  selectedPlayerId,
  onSelectPlayer,
  onMoveActor,
  onMoveExtra,
  onMoveText,
  onMoveArrow,
  onMoveShape,
  onAddArrow,
  onAddShape,
  onRequestAddText,
  onEditText,
  onEraseElement,
}) => {
  const internalRef = useRef<SVGSVGElement | null>(null);
  const svgRef = externalRef ?? internalRef;
  const [drag, setDrag] = useState<DragMode | null>(null);

  const palette = THEME_PALETTES[courtTheme];
  const isHoriz = courtOrientation === 'horizontal';

  // Transform logical (0..100, -100..100) <-> SVG display coordinates
  const toSvg = (p: Point): Point =>
    isHoriz ? { x: p.y, y: 100 - p.x } : { x: p.x, y: p.y };

  const fromSvg = (p: Point): Point =>
    isHoriz ? { x: 100 - p.y, y: p.x } : { x: p.x, y: p.y };

  // ViewBox bounds in SVG display coordinates
  const bounds = useMemo(() => {
    if (isHoriz) {
      if (courtView === 'half') {
        return { xMin: -12, xMax: 116, yMin: -10, yMax: 110 };
      }
      return { xMin: -112, xMax: 114, yMin: -11, yMax: 111 };
    }
    if (courtView === 'half') {
      return { xMin: -11, xMax: 111, yMin: -12, yMax: 117 };
    }
    return { xMin: -12, xMax: 112, yMin: -112, yMax: 115 };
  }, [courtView, isHoriz]);

  const vbWidth = bounds.xMax - bounds.xMin;
  const vbHeight = bounds.yMax - bounds.yMin;
  const tokenRadius = courtView === 'half' ? 6.0 : 5.9;
  const ballRadius = courtView === 'half' ? 4.3 : 4.2;

  const uniqueColors = useMemo(() => {
    const set = new Set<string>([
      '#F97316',
      '#38BDF8',
      '#10B981',
      '#FACC15',
      '#EF4444',
      '#FFFFFF',
      '#0F172A',
      '#2563EB',
      '#EA580C',
      '#059669',
      '#DC2626',
      arrowColor,
    ]);
    board.arrows.forEach((a) => set.add(a.color));
    return Array.from(set);
  }, [board.arrows, arrowColor]);

  const violatingIds = useMemo(() => {
    const ids = new Set<PlayerId>();
    if (!showOverlapOverlay) return ids;
    for (const v of overlaps) {
      ids.add(v.a);
      ids.add(v.b);
    }
    return ids;
  }, [overlaps, showOverlapOverlay]);

  function clientToLogical(clientX: number, clientY: number): Point | null {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;

    const scale = Math.min(rect.width / vbWidth, rect.height / vbHeight);
    const renderedW = vbWidth * scale;
    const renderedH = vbHeight * scale;
    const offsetX = (rect.width - renderedW) / 2;
    const offsetY = (rect.height - renderedH) / 2;

    const sx = bounds.xMin + (clientX - rect.left - offsetX) / scale;
    const sy = bounds.yMin + (clientY - rect.top - offsetY) / scale;
    return fromSvg({ x: sx, y: sy });
  }

  function clampLogical(p: Point, pad: number): Point {
    if (courtView === 'half') {
      return {
        x: Math.max(-10 + pad, Math.min(110 - pad, p.x)),
        y: Math.max(-10 + pad, Math.min(114 - pad, p.y)),
      };
    }
    return {
      x: Math.max(-10 + pad, Math.min(110 - pad, p.x)),
      y: Math.max(-109 + pad, Math.min(112 - pad, p.y)),
    };
  }

  // Board surface pointer down (for drawing tools, text tool, or clearing selection)
  function handleSvgPointerDown(e: React.PointerEvent<SVGSVGElement>) {
    const pt = clientToLogical(e.clientX, e.clientY);
    if (!pt) return;

    if (activeTool === 'select') {
      onSelectPlayer(null);
      return;
    }

    if (activeTool === 'eraser') {
      return;
    }

    if (activeTool === 'text') {
      onRequestAddText(clampLogical(pt, 4));
      return;
    }

    if (activeTool === 'circle' || activeTool === 'rect') {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDrag({
        type: 'draw-shape',
        pointerId: e.pointerId,
        start: pt,
        current: pt,
      });
      return;
    }

    // Freehand pen, arrow, dashed-arrow, curve, line
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({
      type: 'draw-arrow',
      pointerId: e.pointerId,
      start: pt,
      current: pt,
      raw: [pt],
    });
  }

  function handleActorPointerDown(
    e: React.PointerEvent<SVGGElement>,
    actorId: PlayerId | 'BALL'
  ) {
    if (activeTool !== 'select') return;
    e.stopPropagation();
    const pt = clientToLogical(e.clientX, e.clientY);
    if (!pt) return;

    const startPos =
      actorId === 'BALL'
        ? { ...board.ball }
        : { x: board.players[actorId].x, y: board.players[actorId].y };

    if (actorId !== 'BALL') {
      onSelectPlayer(actorId);
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({
      type: 'actor',
      actorId,
      pointerId: e.pointerId,
      start: startPos,
      current: startPos,
      raw: [startPos],
      offset: { x: startPos.x - pt.x, y: startPos.y - pt.y },
      moved: false,
    });
  }

  function handleExtraPointerDown(
    e: React.PointerEvent<SVGGElement>,
    item: ExtraBoardItem
  ) {
    e.stopPropagation();
    if (activeTool === 'eraser') {
      onEraseElement({ kind: 'extra', id: item.id });
      return;
    }
    if (activeTool !== 'select') return;
    const pt = clientToLogical(e.clientX, e.clientY);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({
      type: 'extra',
      id: item.id,
      pointerId: e.pointerId,
      current: { x: item.x, y: item.y },
      offset: { x: item.x - pt.x, y: item.y - pt.y },
    });
  }

  function handleTextPointerDown(
    e: React.PointerEvent<SVGGElement>,
    item: CourtTextAnnotation
  ) {
    e.stopPropagation();
    if (activeTool === 'eraser') {
      onEraseElement({ kind: 'text', id: item.id });
      return;
    }
    if (activeTool !== 'select') return;
    const pt = clientToLogical(e.clientX, e.clientY);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({
      type: 'text',
      id: item.id,
      pointerId: e.pointerId,
      start: { x: item.x, y: item.y },
      current: { x: item.x, y: item.y },
      offset: { x: item.x - pt.x, y: item.y - pt.y },
      moved: false,
    });
  }

  function handleSvgPointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const pt = clientToLogical(e.clientX, e.clientY);
    if (!pt) return;

    if (drag.type === 'actor') {
      const pad = drag.actorId === 'BALL' ? ballRadius : tokenRadius;
      const next = clampLogical({ x: pt.x + drag.offset.x, y: pt.y + drag.offset.y }, pad);
      const last = drag.raw[drag.raw.length - 1];
      const append = Math.hypot(next.x - last.x, next.y - last.y) >= 1.2;
      const moved = drag.moved || Math.hypot(next.x - drag.start.x, next.y - drag.start.y) >= 1.4;
      setDrag({
        ...drag,
        current: next,
        raw: append ? [...drag.raw, next] : drag.raw,
        moved,
      });
      return;
    }

    if (drag.type === 'extra') {
      const next = clampLogical({ x: pt.x + drag.offset.x, y: pt.y + drag.offset.y }, 3.5);
      setDrag({ ...drag, current: next });
      return;
    }

    if (drag.type === 'text') {
      const next = clampLogical({ x: pt.x + drag.offset.x, y: pt.y + drag.offset.y }, 4);
      const moved = drag.moved || Math.hypot(next.x - drag.start.x, next.y - drag.start.y) >= 1.4;
      setDrag({ ...drag, current: next, moved });
      return;
    }

    if (drag.type === 'move-arrow') {
      setDrag({
        ...drag,
        delta: { x: pt.x - drag.startPt.x, y: pt.y - drag.startPt.y },
      });
      return;
    }

    if (drag.type === 'move-shape') {
      setDrag({
        ...drag,
        delta: { x: pt.x - drag.startPt.x, y: pt.y - drag.startPt.y },
      });
      return;
    }

    if (drag.type === 'draw-arrow') {
      const clamped = clampLogical(pt, 1);
      const last = drag.raw[drag.raw.length - 1];
      const append = Math.hypot(clamped.x - last.x, clamped.y - last.y) >= 1.4;
      setDrag({
        ...drag,
        current: clamped,
        raw: append ? [...drag.raw, clamped] : drag.raw,
      });
      return;
    }

    if (drag.type === 'draw-shape') {
      setDrag({ ...drag, current: clampLogical(pt, 1) });
    }
  }

  function finishDrag(e: React.PointerEvent<SVGSVGElement>) {
    if (!drag || e.pointerId !== drag.pointerId) return;

    if (drag.type === 'actor') {
      const finalPoints =
        pathMode === 'exact'
          ? simplifyPoints([...drag.raw, drag.current], 1.5)
          : [drag.start, drag.current];
      if (drag.moved) {
        onMoveActor(drag.actorId, drag.start, drag.current, finalPoints);
      }
      setDrag(null);
      return;
    }

    if (drag.type === 'extra') {
      onMoveExtra(drag.id, {
        x: Number(drag.current.x.toFixed(1)),
        y: Number(drag.current.y.toFixed(1)),
      });
      setDrag(null);
      return;
    }

    if (drag.type === 'text') {
      if (drag.moved) {
        onMoveText(drag.id, {
          x: Number(drag.current.x.toFixed(1)),
          y: Number(drag.current.y.toFixed(1)),
        });
      } else {
        const found = (board.texts ?? []).find((t) => t.id === drag.id);
        if (found) onEditText(found);
      }
      setDrag(null);
      return;
    }

    if (drag.type === 'move-arrow') {
      if (Math.hypot(drag.delta.x, drag.delta.y) >= 0.8) {
        onMoveArrow(
          drag.id,
          Number(drag.delta.x.toFixed(1)),
          Number(drag.delta.y.toFixed(1))
        );
      }
      setDrag(null);
      return;
    }

    if (drag.type === 'move-shape') {
      if (Math.hypot(drag.delta.x, drag.delta.y) >= 0.8) {
        onMoveShape(
          drag.id,
          Number((drag.startX + drag.delta.x).toFixed(1)),
          Number((drag.startY + drag.delta.y).toFixed(1))
        );
      }
      setDrag(null);
      return;
    }

    if (drag.type === 'draw-arrow') {
      const dist = Math.hypot(drag.current.x - drag.start.x, drag.current.y - drag.start.y);
      if (dist >= 2.2) {
        let points: Point[] = [drag.start, drag.current];
        let kind: MovementArrow['kind'] = 'arrow';
        let style: 'solid' | 'dashed' = 'solid';
        let mode: PathMode = 'straight';

        if (activeTool === 'pen') {
          kind = 'pen';
          style = 'solid';
          mode = 'exact';
          points = simplifyPoints([...drag.raw, drag.current], 1.3);
        } else if (activeTool === 'dashed-arrow') {
          kind = 'dashed-arrow';
          style = 'dashed';
          mode = 'straight';
          points = [drag.start, drag.current];
        } else if (activeTool === 'line') {
          kind = 'line';
          style = 'solid';
          mode = 'straight';
          points = [drag.start, drag.current];
        } else if (activeTool === 'curve') {
          kind = 'curve';
          style = 'solid';
          mode = 'exact';
          points = buildCurveArcPoints(drag.start, drag.current, [...drag.raw, drag.current]);
        } else {
          // solid arrow tool
          kind = 'arrow';
          style = 'solid';
          mode = 'straight';
          points = [drag.start, drag.current];
        }

        onAddArrow({
          id: `cd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          actorId: 'FREE',
          kind,
          style,
          mode,
          color: arrowColor,
          strokeWidth,
          points: points.map((p) => ({
            x: Number(p.x.toFixed(1)),
            y: Number(p.y.toFixed(1)),
          })),
        });
      }
      setDrag(null);
      return;
    }

    if (drag.type === 'draw-shape') {
      const x = Math.min(drag.start.x, drag.current.x);
      const y = Math.min(drag.start.y, drag.current.y);
      const w = Math.abs(drag.current.x - drag.start.x);
      const h = Math.abs(drag.current.y - drag.start.y);
      if (w >= 4 && h >= 4) {
        onAddShape({
          id: `shape-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: activeTool === 'circle' ? 'circle' : 'rect',
          x: Number(x.toFixed(1)),
          y: Number(y.toFixed(1)),
          width: Number(w.toFixed(1)),
          height: Number(h.toFixed(1)),
          color: arrowColor,
          opacity: 0.22,
        });
      }
      setDrag(null);
    }
  }

  function renderShape(shape: CourtZoneShape, isPreview = false) {
    const isMoving = drag?.type === 'move-shape' && drag.id === shape.id;
    const dx = isMoving ? drag.delta.x : 0;
    const dy = isMoving ? drag.delta.y : 0;

    const p1 = toSvg({ x: shape.x + dx, y: shape.y + dy });
    const p2 = toSvg({ x: shape.x + shape.width + dx, y: shape.y + shape.height + dy });
    const sx = Math.min(p1.x, p2.x);
    const sy = Math.min(p1.y, p2.y);
    const sw = Math.abs(p2.x - p1.x);
    const sh = Math.abs(p2.y - p1.y);
    const isEraseMode = activeTool === 'eraser' && !isPreview;
    const isSelectMode = activeTool === 'select' && !isPreview;

    const commonProps = {
      fill: shape.color,
      fillOpacity: isMoving ? Math.min(0.4, (shape.opacity ?? 0.22) + 0.12) : shape.opacity ?? 0.22,
      stroke: shape.color,
      strokeWidth: isMoving ? 1.45 : 0.9,
      strokeDasharray: isPreview ? '2.5 2' : isMoving ? undefined : '3.2 1.8',
      className: isEraseMode
        ? 'cursor-crosshair hover:opacity-50'
        : isSelectMode
        ? 'cursor-move hover:opacity-90'
        : 'pointer-events-none',
      style: isSelectMode || isEraseMode ? { touchAction: 'none' as const } : undefined,
      onPointerDown: isEraseMode
        ? (e: React.PointerEvent<SVGElement>) => {
            e.stopPropagation();
            onEraseElement({ kind: 'shape', id: shape.id });
          }
        : isSelectMode
        ? (e: React.PointerEvent<SVGElement>) => {
            e.stopPropagation();
            const pt = clientToLogical(e.clientX, e.clientY);
            if (!pt) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            setDrag({
              type: 'move-shape',
              id: shape.id,
              pointerId: e.pointerId,
              startPt: pt,
              startX: shape.x,
              startY: shape.y,
              delta: { x: 0, y: 0 },
            });
          }
        : undefined,
    };

    if (shape.kind === 'circle') {
      return (
        <ellipse
          key={shape.id}
          cx={sx + sw / 2}
          cy={sy + sh / 2}
          rx={sw / 2}
          ry={sh / 2}
          {...commonProps}
        />
      );
    }

    return <rect key={shape.id} x={sx} y={sy} width={sw} height={sh} rx={2.2} {...commonProps} />;
  }

  function renderArrow(arrow: MovementArrow, isPreview = false) {
    const isMoving = drag?.type === 'move-arrow' && drag.id === arrow.id;
    const dx = isMoving ? drag.delta.x : 0;
    const dy = isMoving ? drag.delta.y : 0;
    const svgPts = arrow.points.map((p) => toSvg({ x: p.x + dx, y: p.y + dy }));
    const d = buildSmoothPath(svgPts, arrow.mode);
    if (!d) return null;

    const kind = arrow.kind ?? (arrow.style === 'dashed' ? 'dashed-arrow' : 'arrow');
    const hasArrowHead = kind === 'arrow' || kind === 'dashed-arrow' || kind === 'curve';
    const isDashed = arrow.style === 'dashed' || kind === 'dashed-arrow';
    const strokeDasharray = isDashed ? '3.4 2.6' : undefined;
    const sw = getStrokeUnits(arrow.strokeWidth ?? 2, courtView);
    const needsOutline = arrow.color.toUpperCase() === '#FFFFFF' && palette.isChalk;
    const isEraseMode = activeTool === 'eraser' && !isPreview;
    const isSelectMode = activeTool === 'select' && !isPreview;
    const isInteractive = isEraseMode || isSelectMode;

    return (
      <g
        key={arrow.id}
        opacity={isPreview ? 0.8 : isMoving ? 0.88 : 0.98}
        className={
          isEraseMode
            ? 'cursor-crosshair group'
            : isSelectMode
            ? 'cursor-move group'
            : 'pointer-events-none'
        }
        style={isInteractive ? { touchAction: 'none' } : undefined}
        onPointerDown={
          isEraseMode
            ? (e) => {
                e.stopPropagation();
                onEraseElement({ kind: 'arrow', id: arrow.id });
              }
            : isSelectMode
            ? (e) => {
                e.stopPropagation();
                const pt = clientToLogical(e.clientX, e.clientY);
                if (!pt) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                setDrag({
                  type: 'move-arrow',
                  id: arrow.id,
                  pointerId: e.pointerId,
                  startPt: pt,
                  delta: { x: 0, y: 0 },
                });
              }
            : undefined
        }
      >
        {/* Wide invisible hit target for easy dragging or erasing on touchscreens */}
        {isInteractive && (
          <path
            d={d}
            fill="none"
            stroke="transparent"
            strokeWidth={6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {/* Subtle halo while actively dragging an arrow/line/arc */}
        {isMoving && (
          <path
            d={d}
            fill="none"
            stroke="#38BDF8"
            strokeWidth={sw + 1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.4"
          />
        )}
        {needsOutline && (
          <path
            d={d}
            fill="none"
            stroke="rgba(15,23,42,0.5)"
            strokeWidth={sw + 0.9}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={strokeDasharray}
          />
        )}
        <path
          d={d}
          fill="none"
          stroke={arrow.color}
          strokeWidth={sw}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={strokeDasharray}
          markerEnd={hasArrowHead ? `url(#${getMarkerId(arrow.color)})` : undefined}
        />
        {kind !== 'pen' && (
          <circle
            cx={svgPts[0].x}
            cy={svgPts[0].y}
            r={sw * 0.85}
            fill={arrow.color}
            stroke={palette.isChalk ? '#0F172A' : '#FFFFFF'}
            strokeWidth={0.35}
          />
        )}
      </g>
    );
  }

  // Helper to draw court rectangles using logical corners mapped via toSvg
  function svgRectFromLogical(x1: number, y1: number, x2: number, y2: number) {
    const a = toSvg({ x: x1, y: y1 });
    const b = toSvg({ x: x2, y: y2 });
    return {
      x: Math.min(a.x, b.x),
      y: Math.min(a.y, b.y),
      width: Math.abs(b.x - a.x),
      height: Math.abs(b.y - a.y),
    };
  }

  const homeRect = svgRectFromLogical(0, 0, 100, 100);
  const oppRect = svgRectFromLogical(0, -100, 100, 0);
  const attackHomeA = toSvg({ x: 0, y: 33.33 });
  const attackHomeB = toSvg({ x: 100, y: 33.33 });
  const attackHomeExtL1 = toSvg({ x: -7, y: 33.33 });
  const attackHomeExtL2 = toSvg({ x: 0, y: 33.33 });
  const attackHomeExtR1 = toSvg({ x: 100, y: 33.33 });
  const attackHomeExtR2 = toSvg({ x: 107, y: 33.33 });
  const attackHomeLabel = toSvg({ x: 103.5, y: 33.33 });

  const attackOppA = toSvg({ x: 0, y: -33.33 });
  const attackOppB = toSvg({ x: 100, y: -33.33 });
  const attackOppExtL1 = toSvg({ x: -7, y: -33.33 });
  const attackOppExtL2 = toSvg({ x: 0, y: -33.33 });
  const attackOppExtR1 = toSvg({ x: 100, y: -33.33 });
  const attackOppExtR2 = toSvg({ x: 107, y: -33.33 });

  const netA = toSvg({ x: -4.5, y: 0 });
  const netB = toSvg({ x: 104.5, y: 0 });
  const antL = toSvg({ x: 0, y: 0 });
  const antR = toSvg({ x: 100, y: 0 });
  const postL = toSvg({ x: -5.2, y: 0 });
  const postR = toSvg({ x: 105.2, y: 0 });

  const getActorLogicalPos = (id: PlayerId): Point => {
    if (drag?.type === 'actor' && drag.actorId === id) return drag.current;
    return { x: board.players[id].x, y: board.players[id].y };
  };

  const ballLogicalPos: Point =
    drag?.type === 'actor' && drag.actorId === 'BALL' ? drag.current : board.ball;
  const ballSvg = toSvg(ballLogicalPos);

  const livePreviewArrow: MovementArrow | null = useMemo(() => {
    if (drag?.type === 'actor' && arrowStyle !== 'off') {
      const dist = Math.hypot(drag.current.x - drag.start.x, drag.current.y - drag.start.y);
      if (dist < 2.2) return null;
      return {
        id: 'preview-actor-arrow',
        actorId: drag.actorId,
        kind: arrowStyle === 'dashed' ? 'dashed-arrow' : 'arrow',
        style: arrowStyle,
        mode: pathMode,
        color: arrowColor,
        strokeWidth,
        points: pathMode === 'exact' ? [...drag.raw, drag.current] : [drag.start, drag.current],
      };
    }

    if (drag?.type === 'draw-arrow') {
      let pts: Point[] = [drag.start, drag.current];
      let kind: MovementArrow['kind'] = 'arrow';
      let style: 'solid' | 'dashed' = 'solid';
      let mode: PathMode = 'straight';
      if (activeTool === 'pen') {
        kind = 'pen';
        mode = 'exact';
        pts = [...drag.raw, drag.current];
      } else if (activeTool === 'dashed-arrow') {
        kind = 'dashed-arrow';
        style = 'dashed';
      } else if (activeTool === 'line') {
        kind = 'line';
      } else if (activeTool === 'curve') {
        kind = 'curve';
        mode = 'exact';
        pts = buildCurveArcPoints(drag.start, drag.current, [...drag.raw, drag.current]);
      }
      return {
        id: 'preview-draw-arrow',
        actorId: 'FREE',
        kind,
        style,
        mode,
        color: arrowColor,
        strokeWidth,
        points: pts,
      };
    }
    return null;
  }, [drag, activeTool, arrowStyle, pathMode, arrowColor, strokeWidth]);

  const livePreviewShape: CourtZoneShape | null = useMemo(() => {
    if (drag?.type !== 'draw-shape') return null;
    return {
      id: 'preview-shape',
      kind: activeTool === 'circle' ? 'circle' : 'rect',
      x: Math.min(drag.start.x, drag.current.x),
      y: Math.min(drag.start.y, drag.current.y),
      width: Math.abs(drag.current.x - drag.start.x),
      height: Math.abs(drag.current.y - drag.start.y),
      color: arrowColor,
      opacity: 0.22,
    };
  }, [drag, activeTool, arrowColor]);

  const cursorClass =
    activeTool === 'eraser'
      ? 'cursor-crosshair'
      : activeTool === 'text'
      ? 'cursor-text'
      : activeTool === 'select'
      ? 'cursor-default'
      : 'cursor-crosshair';

  return (
    <div
      className="relative w-full h-full flex items-center justify-center overflow-hidden rounded-2xl shadow-2xl ring-1 ring-white/10 select-none"
      style={{ backgroundColor: palette.outerBg }}
    >
      <svg
        ref={svgRef}
        viewBox={`${bounds.xMin} ${bounds.yMin} ${vbWidth} ${vbHeight}`}
        preserveAspectRatio="xMidYMid meet"
        className={`w-full h-full block touch-none ${cursorClass} ${
          isHoriz
            ? 'max-h-[68vh] sm:max-h-[calc(100vh-158px)]'
            : 'max-h-[72vh] sm:max-h-[calc(100vh-158px)]'
        }`}
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        role="img"
        aria-label={`Interactive volleyball ${courtView} ${courtOrientation} court board`}
      >
        <defs>
          <linearGradient id="cdHomeSurface" x1={isHoriz ? '0' : '0'} y1="0" x2={isHoriz ? '1' : '0'} y2={isHoriz ? '0' : '1'}>
            <stop offset="0%" stopColor={palette.homeA} />
            <stop offset="100%" stopColor={palette.homeB} />
          </linearGradient>
          <linearGradient id="cdOppSurface" x1={isHoriz ? '0' : '0'} y1="0" x2={isHoriz ? '1' : '0'} y2={isHoriz ? '0' : '1'}>
            <stop offset="0%" stopColor={palette.oppA} />
            <stop offset="100%" stopColor={palette.oppB} />
          </linearGradient>
          <pattern id="cdPlanks" width="6" height="6" patternUnits="userSpaceOnUse">
            <line
              x1={isHoriz ? '0' : '0'}
              y1="0"
              x2={isHoriz ? '6' : '0'}
              y2={isHoriz ? '0' : '6'}
              stroke={palette.plankColor}
              strokeWidth="0.35"
            />
          </pattern>
          <pattern id="cdNetMesh" width="2.5" height="2.5" patternUnits="userSpaceOnUse">
            <path d="M 2.5 0 L 0 0 0 2.5" fill="none" stroke="rgba(255,255,255,0.52)" strokeWidth="0.35" />
          </pattern>
          <filter id="cdTokenShadow" x="-45%" y="-45%" width="190%" height="190%">
            <feDropShadow dx="0" dy="0.9" stdDeviation="1.15" floodColor="#020617" floodOpacity="0.45" />
          </filter>
          {uniqueColors.map((hex) => (
            <marker
              key={hex}
              id={getMarkerId(hex)}
              viewBox="0 0 10 10"
              refX="8.2"
              refY="5"
              markerWidth="4.4"
              markerHeight="4.4"
              orient="auto-start-reverse"
            >
              <path
                d="M 0 1.2 L 9.5 5 L 0 8.8 L 2.2 5 Z"
                fill={hex}
                stroke={hex.toUpperCase() === '#FFFFFF' && palette.isChalk ? '#0F172A' : 'none'}
                strokeWidth="0.6"
              />
            </marker>
          ))}
        </defs>

        {/* Full free-zone background */}
        <rect x={bounds.xMin} y={bounds.yMin} width={vbWidth} height={vbHeight} fill={palette.outerBg} />

        {/* Opponent Half (in Full-Court view) */}
        {courtView === 'full' && (
          <g>
            <rect {...oppRect} fill="url(#cdOppSurface)" />
            <rect {...oppRect} fill="url(#cdPlanks)" />
            {!palette.isBeach && (
              <>
                <line x1={attackOppA.x} y1={attackOppA.y} x2={attackOppB.x} y2={attackOppB.y} stroke={palette.lineColor} strokeWidth="0.95" />
                <line x1={attackOppExtL1.x} y1={attackOppExtL1.y} x2={attackOppExtL2.x} y2={attackOppExtL2.y} stroke={palette.lineColor} strokeWidth="0.65" strokeDasharray="1.8 1.5" />
                <line x1={attackOppExtR1.x} y1={attackOppExtR1.y} x2={attackOppExtR2.x} y2={attackOppExtR2.y} stroke={palette.lineColor} strokeWidth="0.65" strokeDasharray="1.8 1.5" />
              </>
            )}
            <rect {...oppRect} fill="none" stroke={palette.lineColor} strokeWidth="1.2" />
            {(() => {
              const lp = toSvg({ x: 50, y: -66 });
              return (
                <text
                  x={lp.x}
                  y={lp.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={palette.labelColor}
                  fontSize="5.4"
                  fontWeight="700"
                  fontFamily="Outfit, sans-serif"
                  letterSpacing="0.8"
                  opacity="0.45"
                  className="pointer-events-none"
                >
                  OPPONENT
                </text>
              );
            })()}
          </g>
        )}

        {/* Home Half Court */}
        <rect {...homeRect} fill="url(#cdHomeSurface)" />
        <rect {...homeRect} fill="url(#cdPlanks)" />

        {/* Subtle zone dividing lines */}
        {showZones && (
          <g className="pointer-events-none">
            {[33.33, 66.67].map((lx) => {
              const a = toSvg({ x: lx, y: 0 });
              const b = toSvg({ x: lx, y: 100 });
              return (
                <line
                  key={lx}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={palette.zoneLineColor}
                  strokeWidth="0.55"
                  strokeDasharray="2.2 2.4"
                />
              );
            })}
          </g>
        )}

        {/* 3m Attack Line (hidden for Beach mode) */}
        {!palette.isBeach && (
          <>
            <line x1={attackHomeA.x} y1={attackHomeA.y} x2={attackHomeB.x} y2={attackHomeB.y} stroke={palette.lineColor} strokeWidth="1.15" />
            <line x1={attackHomeExtL1.x} y1={attackHomeExtL1.y} x2={attackHomeExtL2.x} y2={attackHomeExtL2.y} stroke={palette.lineColor} strokeWidth="0.65" strokeDasharray="1.8 1.5" />
            <line x1={attackHomeExtR1.x} y1={attackHomeExtR1.y} x2={attackHomeExtR2.x} y2={attackHomeExtR2.y} stroke={palette.lineColor} strokeWidth="0.65" strokeDasharray="1.8 1.5" />
            <text
              x={attackHomeLabel.x}
              y={attackHomeLabel.y}
              fill={palette.labelColor}
              fontSize="3.2"
              fontWeight="600"
              textAnchor="middle"
              dominantBaseline="middle"
              fontFamily="JetBrains Mono, monospace"
              className="pointer-events-none"
            >
              3m
            </text>
          </>
        )}

        {/* Home boundary lines */}
        <rect {...homeRect} fill="none" stroke={palette.lineColor} strokeWidth="1.25" />

        {/* Service zone hash marks */}
        {[0, 100].map((lx) => {
          const h1 = toSvg({ x: lx, y: 100 });
          const h2 = toSvg({ x: lx, y: 104.2 });
          return (
            <line
              key={lx}
              x1={h1.x}
              y1={h1.y}
              x2={h2.x}
              y2={h2.y}
              stroke={palette.lineColor}
              strokeWidth="0.85"
              opacity="0.78"
            />
          );
        })}

        {/* Shaded Tactical Zone Shapes (drawn under players for crisp legibility) */}
        {(board.shapes ?? []).map((s) => renderShape(s, false))}
        {livePreviewShape && renderShape(livePreviewShape, true)}

        {/* Position Zone Numbers 1-6 */}
        {showZones && (
          <g className="pointer-events-none">
            {ZONE_LABEL_COORDS.map(({ zone, x, y }) => {
              const sp = toSvg({ x, y });
              return (
                <g key={zone}>
                  <circle cx={sp.x} cy={sp.y} r="6.1" fill={palette.zoneDiscBg} />
                  <text
                    x={sp.x}
                    y={sp.y + 0.3}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={palette.zoneText}
                    fontSize="6.2"
                    fontWeight="700"
                    fontFamily="Outfit, sans-serif"
                  >
                    {zone}
                  </text>
                </g>
              );
            })}
          </g>
        )}

        {/* Net Strip & Antennas */}
        <g className="pointer-events-none">
          <rect
            x={isHoriz ? -2.0 : netA.x}
            y={isHoriz ? netB.y : -2.0}
            width={isHoriz ? 4.0 : netB.x - netA.x}
            height={isHoriz ? netA.y - netB.y : 4.0}
            fill={palette.netBg}
          />
          <rect
            x={isHoriz ? -1.6 : netA.x}
            y={isHoriz ? netB.y : -1.6}
            width={isHoriz ? 3.2 : netB.x - netA.x}
            height={isHoriz ? netA.y - netB.y : 3.2}
            fill="url(#cdNetMesh)"
          />
          <line x1={netA.x} y1={netA.y} x2={netB.x} y2={netB.y} stroke={palette.netLine} strokeWidth="0.85" />
          {/* Antennas */}
          {[antL, antR].map((ant, idx) => (
            <rect
              key={idx}
              x={isHoriz ? ant.x - 3.2 : ant.x - 0.9}
              y={isHoriz ? ant.y - 0.9 : ant.y - 3.2}
              width={isHoriz ? 6.4 : 1.8}
              height={isHoriz ? 1.8 : 6.4}
              rx="0.5"
              fill="#DC2626"
              stroke="#FFFFFF"
              strokeWidth="0.4"
            />
          ))}
          {/* Posts */}
          <circle cx={postL.x} cy={postL.y} r="1.5" fill="#94A3B8" stroke="#0F172A" strokeWidth="0.5" />
          <circle cx={postR.x} cy={postR.y} r="1.5" fill="#94A3B8" stroke="#0F172A" strokeWidth="0.5" />
        </g>

        {/* Half-court net label */}
        {courtView === 'half' &&
          (() => {
            const np = toSvg({ x: 50, y: -7 });
            return (
              <text
                x={np.x}
                y={np.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={palette.labelColor}
                fontSize="3.8"
                fontWeight="700"
                fontFamily="Outfit, sans-serif"
                letterSpacing="1.1"
                className="pointer-events-none"
              >
                NET
              </text>
            );
          })()}

        {/* Overlap violation dashed connector lines */}
        {showOverlapOverlay &&
          overlaps.map((v) => {
            const pA = toSvg(getActorLogicalPos(v.a));
            const pB = toSvg(getActorLogicalPos(v.b));
            return (
              <g key={v.id} className="pointer-events-none">
                <line x1={pA.x} y1={pA.y} x2={pB.x} y2={pB.y} stroke="#FFFFFF" strokeWidth="2.4" strokeDasharray="2.8 2.2" opacity="0.88" />
                <line x1={pA.x} y1={pA.y} x2={pB.x} y2={pB.y} stroke="#DC2626" strokeWidth="1.45" strokeDasharray="2.8 2.2" />
              </g>
            );
          })}

        {/* Committed Arrows, Curves, Lines, Pen Strokes */}
        {board.arrows.map((arrow) => renderArrow(arrow, false))}

        {/* Live preview arrow / pen / curve */}
        {livePreviewArrow && renderArrow(livePreviewArrow, true)}

        {/* Extra Draggable Items (Opponents, Extra Players, Cones, Target Hoops, Extra Balls) */}
        {(board.extras ?? []).map((item) => {
          const isDragging = drag?.type === 'extra' && drag.id === item.id;
          const pos = toSvg(isDragging ? drag.current : { x: item.x, y: item.y });
          const isErase = activeTool === 'eraser';

          if (item.kind === 'cone') {
            return (
              <g
                key={item.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                onPointerDown={(e) => handleExtraPointerDown(e, item)}
                className={isErase ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}
                style={{ touchAction: 'none' }}
              >
                <circle r={4.8} fill="transparent" />
                <polygon
                  points="0,-4 3.8,2.8 -3.8,2.8"
                  fill={item.color ?? '#F97316'}
                  stroke="#FFFFFF"
                  strokeWidth="0.65"
                  filter="url(#cdTokenShadow)"
                />
                <circle cy={-0.3} r={0.9} fill="#FFFFFF" opacity="0.85" />
              </g>
            );
          }

          if (item.kind === 'hoop') {
            return (
              <g
                key={item.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                onPointerDown={(e) => handleExtraPointerDown(e, item)}
                className={isErase ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}
                style={{ touchAction: 'none' }}
              >
                <circle r={6.4} fill={item.color ?? '#FACC15'} fillOpacity="0.18" stroke={item.color ?? '#FACC15'} strokeWidth="1.25" strokeDasharray="2 1.2" />
                <circle r={1.2} fill={item.color ?? '#FACC15'} />
              </g>
            );
          }

          if (item.kind === 'ball') {
            return (
              <g
                key={item.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                onPointerDown={(e) => handleExtraPointerDown(e, item)}
                className={isErase ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}
                style={{ touchAction: 'none' }}
              >
                <circle r={5.4} fill="transparent" />
                <circle r={3.5} fill="#F8FAFC" stroke="#0F172A" strokeWidth="0.55" filter="url(#cdTokenShadow)" />
                <path d="M 0 -3.5 A 3.5 3.5 0 0 1 3 -1.6 Q 1 -0.3 0 0 Z" fill="#2563EB" />
                <path d="M 0 3.5 A 3.5 3.5 0 0 1 -3 1.6 Q -1 0.3 0 0 Z" fill="#FACC15" />
              </g>
            );
          }

          const isOpp = item.kind === 'opponent';
          const fill = item.color ?? (isOpp ? '#DC2626' : '#0F766E');
          const label = item.label ?? (isOpp ? 'X' : 'P');

          return (
            <g
              key={item.id}
              transform={`translate(${pos.x}, ${pos.y})`}
              onPointerDown={(e) => handleExtraPointerDown(e, item)}
              className={isErase ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}
              style={{ touchAction: 'none' }}
            >
              <circle r={tokenRadius + 1.5} fill="transparent" />
              <circle
                r={tokenRadius * 0.92}
                fill={fill}
                stroke={isOpp ? '#FEE2E2' : '#FFFFFF'}
                strokeWidth="0.9"
                filter="url(#cdTokenShadow)"
              />
              <text
                y={0.35}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#FFFFFF"
                fontSize={label.length >= 3 ? '3.5' : '4.3'}
                fontWeight="700"
                fontFamily="Outfit, sans-serif"
              >
                {label}
              </text>
            </g>
          );
        })}

        {/* Main 6 Draggable Home Player Tokens */}
        {PLAYER_ORDER.map((id) => {
          const token = board.players[id];
          const pos = toSvg(getActorLogicalPos(id));
          const { short, isLibero, isActiveSetter } = getDisplayLabel(
            id,
            board.players,
            liberoEnabled,
            system
          );
          const colors = getTokenColors(id, isLibero, isActiveSetter, token.customColor);
          const isViolating = violatingIds.has(id);
          const isSelected = selectedPlayerId === id;
          const isDragging = drag?.type === 'actor' && drag.actorId === id;

          return (
            <g
              key={id}
              transform={`translate(${pos.x}, ${pos.y})`}
              onPointerDown={(e) => handleActorPointerDown(e, id)}
              className={activeTool === 'select' ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'}
              style={{ touchAction: 'none' }}
              role="button"
              aria-label={`${short} in Zone ${token.zone}`}
            >
              {/* Selection halo */}
              {(isSelected || isDragging) && (
                <circle
                  r={tokenRadius + 2.2}
                  fill="rgba(56,189,248,0.22)"
                  stroke="#38BDF8"
                  strokeWidth="0.9"
                />
              )}

              {/* Overlap warning outer ring */}
              {isViolating && (
                <circle r={tokenRadius + 1.75} fill="none" stroke="#EF4444" strokeWidth="1.35" />
              )}

              <circle r={tokenRadius + 2.4} fill="transparent" />
              <circle
                r={tokenRadius}
                fill={colors.fill}
                stroke={isViolating ? '#EF4444' : colors.stroke}
                strokeWidth={isViolating ? 1.1 : 0.95}
                filter="url(#cdTokenShadow)"
              />

              <text
                y={0.4}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={colors.text}
                fontSize={short.length >= 4 ? '3.1' : short.length === 3 ? '3.8' : short.length === 2 ? '4.4' : '5.1'}
                fontWeight="700"
                fontFamily="Outfit, sans-serif"
              >
                {short}
              </text>

              {/* Zone badge */}
              <g transform={`translate(${tokenRadius * 0.72}, ${tokenRadius * 0.68})`}>
                <circle
                  r="2.4"
                  fill={isViolating ? '#DC2626' : colors.badgeBg}
                  stroke="#0F172A"
                  strokeWidth="0.32"
                />
                <text
                  y={0.2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill={isViolating ? '#FFFFFF' : colors.badgeText}
                  fontSize="2.7"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {token.zone}
                </text>
              </g>

              {isViolating && (
                <g transform={`translate(${-tokenRadius * 0.72}, ${-tokenRadius * 0.68})`}>
                  <circle r="2.5" fill="#DC2626" stroke="#FFFFFF" strokeWidth="0.45" />
                  <text
                    y="0.28"
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="#FFFFFF"
                    fontSize="3.2"
                    fontWeight="800"
                    fontFamily="Outfit, sans-serif"
                  >
                    !
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Primary Draggable Volleyball */}
        <g
          transform={`translate(${ballSvg.x}, ${ballSvg.y})`}
          onPointerDown={(e) => handleActorPointerDown(e, 'BALL')}
          className={activeTool === 'select' ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'}
          style={{ touchAction: 'none' }}
          role="button"
          aria-label="Volleyball"
        >
          <circle r={ballRadius + 3.2} fill="transparent" />
          <circle r={ballRadius} fill="#F8FAFC" stroke="#0F172A" strokeWidth="0.65" filter="url(#cdTokenShadow)" />
          <path
            d={`M 0 ${-ballRadius} A ${ballRadius} ${ballRadius} 0 0 1 ${ballRadius * 0.88} ${-ballRadius * 0.48} Q ${ballRadius * 0.28} ${-ballRadius * 0.1} 0 0 Z`}
            fill="#2563EB"
          />
          <path
            d={`M 0 ${ballRadius} A ${ballRadius} ${ballRadius} 0 0 1 ${-ballRadius * 0.88} ${ballRadius * 0.48} Q ${-ballRadius * 0.28} ${ballRadius * 0.1} 0 0 Z`}
            fill="#FACC15"
          />
          <path
            d={`M ${-ballRadius * 0.88} ${-ballRadius * 0.48} Q ${-ballRadius * 0.25} ${-ballRadius * 0.1} 0 0 Q ${ballRadius * 0.35} ${ballRadius * 0.35} ${ballRadius * 0.72} ${ballRadius * 0.68}`}
            fill="none"
            stroke="#0F172A"
            strokeWidth="0.48"
          />
          <path
            d={`M 0 ${-ballRadius} Q ${-ballRadius * 0.1} ${-ballRadius * 0.45} 0 0 Q ${ballRadius * 0.1} ${ballRadius * 0.45} 0 ${ballRadius}`}
            fill="none"
            stroke="#0F172A"
            strokeWidth="0.48"
          />
          <circle r={ballRadius} fill="none" stroke="#0F172A" strokeWidth="0.62" />
        </g>

        {/* Editable Court Text Annotations */}
        {(board.texts ?? []).map((t) => {
          const isDragging = drag?.type === 'text' && drag.id === t.id;
          const sp = toSvg(isDragging ? drag.current : { x: t.x, y: t.y });
          const isErase = activeTool === 'eraser';
          const padW = Math.max(11, t.text.length * 2.55 + 4);
          return (
            <g
              key={t.id}
              transform={`translate(${sp.x}, ${sp.y})`}
              onPointerDown={(e) => handleTextPointerDown(e, t)}
              className={
                isErase
                  ? 'cursor-crosshair'
                  : activeTool === 'select'
                  ? 'cursor-move'
                  : 'pointer-events-none'
              }
              style={{ touchAction: 'none' }}
            >
              <rect
                x={-padW / 2}
                y={-3.6}
                width={padW}
                height={7.2}
                rx={1.8}
                fill={t.color === '#0F172A' ? 'rgba(255,255,255,0.9)' : 'rgba(15,23,42,0.78)'}
                stroke={t.color}
                strokeWidth="0.55"
              />
              <text
                y={0.35}
                textAnchor="middle"
                dominantBaseline="middle"
                fill={t.color}
                fontSize="3.7"
                fontWeight="700"
                fontFamily="Outfit, sans-serif"
              >
                {t.text}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
