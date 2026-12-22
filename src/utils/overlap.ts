import {
  OverlapViolation,
  PLAYER_ORDER,
  PlayerId,
  PlayerTokenState,
  ZoneNumber,
} from '../types/volleyball';

const TOLERANCE = 0.25;

// Clockwise shift: 1 -> 6 -> 5 -> 4 -> 3 -> 2 -> 1
export function rotateZoneClockwise(zone: ZoneNumber): ZoneNumber {
  const map: Record<ZoneNumber, ZoneNumber> = {
    1: 6,
    6: 5,
    5: 4,
    4: 3,
    3: 2,
    2: 1,
  };
  return map[zone];
}

export function getBackRowMiddleId(players: Record<PlayerId, PlayerTokenState>): PlayerId | null {
  const backZones: ZoneNumber[] = [1, 6, 5];
  if (backZones.includes(players.MB1.zone)) return 'MB1';
  if (backZones.includes(players.MB2.zone)) return 'MB2';
  return null;
}

export function getDisplayLabel(
  id: PlayerId,
  players: Record<PlayerId, PlayerTokenState>,
  liberoEnabled: boolean,
  system: '5-1' | '6-2'
): { short: string; full: string; isLibero: boolean; isActiveSetter: boolean } {
  const backZones: ZoneNumber[] = [1, 6, 5];
  const isLibero = liberoEnabled && (id === 'MB1' || id === 'MB2') && backZones.includes(players[id].zone);

  if (isLibero) {
    return { short: 'L', full: `Libero (for ${id})`, isLibero: true, isActiveSetter: false };
  }

  if (system === '6-2') {
    if (id === 'S') {
      const isBack = backZones.includes(players.S.zone);
      return {
        short: isBack ? 'S' : 'OPP',
        full: isBack ? 'Setter 1 (Back Row)' : 'Opposite / Right Side (S1)',
        isLibero: false,
        isActiveSetter: isBack,
      };
    }
    if (id === 'OPP') {
      const isBack = backZones.includes(players.OPP.zone);
      return {
        short: isBack ? 'S2' : 'OPP',
        full: isBack ? 'Setter 2 (Back Row)' : 'Opposite / Right Side',
        isLibero: false,
        isActiveSetter: isBack,
      };
    }
  }

  const names: Record<PlayerId, string> = {
    S: 'Setter',
    OH1: 'Outside Hitter 1',
    OH2: 'Outside Hitter 2',
    MB1: 'Middle Blocker 1',
    MB2: 'Middle Blocker 2',
    OPP: 'Opposite Hitter',
  };

  const custom = players[id].customLabel?.trim();
  return {
    short: custom ? custom : id,
    full: custom ? `${custom} (${names[id]})` : names[id],
    isLibero: false,
    isActiveSetter: id === 'S',
  };
}

/**
 * Checks official volleyball rotational overlap rules:
 * - Front row (4, 3, 2) must stay closer to net (smaller y) than corresponding back row (5, 6, 1)
 * - Left-to-right order in front row: 4 < 3 < 2
 * - Left-to-right order in back row: 5 < 6 < 1
 */
export function checkOverlaps(
  players: Record<PlayerId, PlayerTokenState>,
  liberoEnabled = false,
  system: '5-1' | '6-2' = '5-1'
): OverlapViolation[] {
  const byZone = new Map<ZoneNumber, PlayerTokenState>();
  for (const id of PLAYER_ORDER) {
    byZone.set(players[id].zone, players[id]);
  }

  const violations: OverlapViolation[] = [];
  const label = (id: PlayerId) => getDisplayLabel(id, players, liberoEnabled, system).short;

  const frontBackPairs: [ZoneNumber, ZoneNumber][] = [
    [4, 5],
    [3, 6],
    [2, 1],
  ];

  for (const [frontZ, backZ] of frontBackPairs) {
    const front = byZone.get(frontZ);
    const back = byZone.get(backZ);
    if (!front || !back) continue;
    // Front player must have smaller y (closer to net at y=0) than back player
    if (front.y >= back.y - TOLERANCE) {
      violations.push({
        id: `fb-${frontZ}-${backZ}`,
        a: front.id,
        b: back.id,
        zoneA: frontZ,
        zoneB: backZ,
        relation: 'front-back',
        message: `${label(front.id)} (Z${frontZ}) must stay in front of ${label(back.id)} (Z${backZ})`,
      });
    }
  }

  const leftRightPairs: [ZoneNumber, ZoneNumber][] = [
    [4, 3],
    [3, 2],
    [5, 6],
    [6, 1],
  ];

  for (const [leftZ, rightZ] of leftRightPairs) {
    const left = byZone.get(leftZ);
    const right = byZone.get(rightZ);
    if (!left || !right) continue;
    // Left player must have smaller x than right player
    if (left.x >= right.x - TOLERANCE) {
      violations.push({
        id: `lr-${leftZ}-${rightZ}`,
        a: left.id,
        b: right.id,
        zoneA: leftZ,
        zoneB: rightZ,
        relation: 'left-right',
        message: `${label(left.id)} (Z${leftZ}) must stay left of ${label(right.id)} (Z${rightZ})`,
      });
    }
  }

  return violations;
}
