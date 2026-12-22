import { Point } from '../types/volleyball';

/**
 * Generates a smooth SVG path string from an array of points.
 * For straight lines (2 points) or exact hand-drawn paths, uses quadratic Bezier smoothing.
 */
export function buildSmoothPath(points: Point[], mode: 'straight' | 'exact'): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  }

  if (mode === 'straight' || points.length === 2) {
    const start = points[0];
    const end = points[points.length - 1];
    return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} L ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  }

  if (points.length === 3) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} Q ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)} ${points[2].x.toFixed(1)} ${points[2].y.toFixed(1)}`;
  }

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const midX = (curr.x + next.x) / 2;
    const midY = (curr.y + next.y) / 2;
    d += ` Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

/**
 * Computes a bowed 3-point quadratic Bezier curve from start to end,
 * detecting whether the arc should curve left or right (and how far)
 * from the actual dragged path points.
 */
export function buildCurveArcPoints(
  start: Point,
  end: Point,
  dragPoints: Point[] = []
): Point[] {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy);
  if (len < 1) return [start, end];

  // Unit perpendicular normal to chord start -> end
  const nx = -dy / len;
  const ny = dx / len;
  const midX = (start.x + end.x) / 2;
  const midY = (start.y + end.y) / 2;

  let maxAbsDev = 0;
  let maxSignedDev = 0;

  for (let i = 1; i < dragPoints.length - 1; i++) {
    const p = dragPoints[i];
    const signedDev = (p.x - start.x) * nx + (p.y - start.y) * ny;
    if (Math.abs(signedDev) > maxAbsDev) {
      maxAbsDev = Math.abs(signedDev);
      maxSignedDev = signedDev;
    }
  }

  let controlOffset: number;
  if (maxAbsDev >= 1.2) {
    // Follow the exact side (left or right) the user curved during drag.
    // Multiply by 2 because quadratic Bezier peaks at half the control offset (t = 0.5).
    const magnitude = Math.max(len * 0.16, Math.min(maxAbsDev * 2.0, len * 0.85));
    controlOffset = Math.sign(maxSignedDev) * magnitude;
  } else {
    // Gentle default bend when dragging nearly straight
    controlOffset = len * 0.24;
  }

  const ctrlX = midX + nx * controlOffset;
  const ctrlY = midY + ny * controlOffset;
  return [start, { x: Number(ctrlX.toFixed(1)), y: Number(ctrlY.toFixed(1)) }, end];
}

/**
 * Reduces excessive closely spaced points while preserving curve silhouette.
 */
export function simplifyPoints(points: Point[], minDistance = 1.6): Point[] {
  if (points.length <= 2) return points;
  const result: Point[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = result[result.length - 1];
    const curr = points[i];
    if (Math.hypot(curr.x - prev.x, curr.y - prev.y) >= minDistance) {
      result.push(curr);
    }
  }
  result.push(points[points.length - 1]);
  return result;
}
