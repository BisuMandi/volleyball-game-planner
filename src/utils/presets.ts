import {
  BoardKey,
  GamePhase,
  MovementArrow,
  PhaseBoardState,
  PlayerId,
  PlayerTokenState,
  RotationNumber,
  SystemType,
  ZoneNumber,
} from '../types/volleyball';

const BASE_COORDS: Record<ZoneNumber, { x: number; y: number }> = {
  4: { x: 20, y: 20 },
  3: { x: 50, y: 20 },
  2: { x: 80, y: 20 },
  5: { x: 20, y: 68 },
  6: { x: 50, y: 68 },
  1: { x: 80, y: 68 },
};

// Rotation 1 lineup order clockwise from Zone 1 -> 6 -> 5 -> 4 -> 3 -> 2
const R1_BY_ZONE: Record<ZoneNumber, PlayerId> = {
  1: 'S',
  6: 'MB2',
  5: 'OH2',
  4: 'OPP',
  3: 'MB1',
  2: 'OH1',
};

const CLOCKWISE_ORDER: ZoneNumber[] = [1, 6, 5, 4, 3, 2];

export function getLineupForRotation(rotation: RotationNumber): Record<ZoneNumber, PlayerId> {
  const shift = rotation - 1; // 0 for R1, 1 for R2, ..., 5 for R6
  const result = {} as Record<ZoneNumber, PlayerId>;
  for (let i = 0; i < 6; i++) {
    const startZone = CLOCKWISE_ORDER[i];
    const targetZone = CLOCKWISE_ORDER[(i + shift) % 6];
    result[targetZone] = R1_BY_ZONE[startZone];
  }
  return result;
}

export function getZoneForPlayer(
  playerId: PlayerId,
  rotation: RotationNumber
): ZoneNumber {
  const lineup = getLineupForRotation(rotation);
  for (const z of CLOCKWISE_ORDER) {
    if (lineup[z] === playerId) return z;
  }
  return 1;
}

export function makeBoardKey(
  system: SystemType,
  rotation: RotationNumber,
  phase: GamePhase
): BoardKey {
  return `${system}-R${rotation}-${phase}`;
}

function buildPlayersFromZones(
  lineup: Record<ZoneNumber, PlayerId>,
  coords: Record<ZoneNumber, { x: number; y: number }>
): Record<PlayerId, PlayerTokenState> {
  const players = {} as Record<PlayerId, PlayerTokenState>;
  for (const z of CLOCKWISE_ORDER) {
    const id = lineup[z];
    players[id] = {
      id,
      x: coords[z].x,
      y: coords[z].y,
      zone: z,
    };
  }
  return players;
}

function makeArrow(
  id: string,
  actorId: PlayerId | 'BALL',
  style: 'solid' | 'dashed',
  color: string,
  from: { x: number; y: number },
  to: { x: number; y: number }
): MovementArrow {
  return {
    id,
    actorId,
    style,
    mode: 'straight',
    color,
    points: [from, to],
  };
}

function getActiveSetterId(system: SystemType, rotation: RotationNumber): PlayerId {
  if (system === '5-1') return 'S';
  // In 6-2, back-row setter runs the offense (S in R1-R3, OPP in R4-R6)
  return rotation <= 3 ? 'S' : 'OPP';
}

export function getPresetBoard(
  system: SystemType,
  rotation: RotationNumber,
  phase: GamePhase
): PhaseBoardState {
  const lineup = getLineupForRotation(rotation);
  const activeSetter = getActiveSetterId(system, rotation);

  if (phase === 'Base') {
    const players = buildPlayersFromZones(lineup, BASE_COORDS);
    return {
      players,
      ball: { x: 50, y: 12 },
      arrows: [],
    };
  }

  if (phase === 'Serve') {
    const coords: Record<ZoneNumber, { x: number; y: number }> = {
      4: { x: 24, y: 14 },
      3: { x: 50, y: 14 },
      2: { x: 76, y: 14 },
      5: { x: 22, y: 58 },
      6: { x: 50, y: 62 },
      1: { x: 78, y: 109 },
    };
    const players = buildPlayersFromZones(lineup, coords);
    const arrows: MovementArrow[] = [
      makeArrow('srv-ball', 'BALL', 'dashed', '#FFFFFF', { x: 78, y: 102 }, { x: 26, y: -62 }),
    ];

    // Show server stepping onto court into Zone 1 defense after serve
    arrows.push(
      makeArrow('srv-enter', lineup[1], 'dashed', '#2563EB', { x: 78, y: 106 }, { x: 80, y: 70 })
    );

    return {
      players,
      ball: { x: 78, y: 102 },
      arrows,
    };
  }

  if (phase === 'Serve-Receive') {
    let coords: Record<ZoneNumber, { x: number; y: number }>;
    if (rotation === 1) {
      coords = {
        4: { x: 14, y: 16 },
        3: { x: 44, y: 16 },
        2: { x: 79, y: 54 },
        5: { x: 22, y: 68 },
        6: { x: 50, y: 70 },
        1: { x: 84, y: 62 },
      };
    } else if (rotation === 2) {
      coords = {
        4: { x: 20, y: 64 },
        3: { x: 62, y: 12 },
        2: { x: 84, y: 16 },
        5: { x: 48, y: 72 },
        6: { x: 56, y: 20 },
        1: { x: 78, y: 66 },
      };
    } else if (rotation === 3) {
      coords = {
        4: { x: 22, y: 14 },
        3: { x: 50, y: 58 },
        2: { x: 82, y: 14 },
        5: { x: 26, y: 22 },
        6: { x: 52, y: 70 },
        1: { x: 80, y: 68 },
      };
    } else if (rotation === 4) {
      coords = {
        4: { x: 18, y: 12 },
        3: { x: 32, y: 16 },
        2: { x: 80, y: 58 },
        5: { x: 22, y: 68 },
        6: { x: 50, y: 70 },
        1: { x: 84, y: 66 },
      };
    } else if (rotation === 5) {
      coords = {
        4: { x: 20, y: 58 },
        3: { x: 62, y: 12 },
        2: { x: 80, y: 16 },
        5: { x: 48, y: 70 },
        6: { x: 60, y: system === '5-1' ? 32 : 20 },
        1: { x: 80, y: 68 },
      };
    } else {
      // Rotation 6
      coords = {
        4: { x: 18, y: 15 },
        3: { x: 48, y: 56 },
        2: { x: 68, y: 12 },
        5: { x: 24, y: system === '5-1' ? 40 : 24 },
        6: { x: 52, y: 70 },
        1: { x: 80, y: 68 },
      };
    }

    const players = buildPlayersFromZones(lineup, coords);
    const setterPos = players[activeSetter];
    const arrows: MovementArrow[] = [];

    // Show setter release arrow to target (63, 12) when not already sitting there
    if (Math.hypot(setterPos.x - 63, setterPos.y - 12) > 8) {
      arrows.push(
        makeArrow(
          'sr-setter-release',
          activeSetter,
          'solid',
          '#EA580C',
          { x: setterPos.x, y: setterPos.y },
          { x: 63, y: 12 }
        )
      );
    }

    return {
      players,
      ball: { x: 50, y: -62 },
      arrows,
    };
  }

  // Attack phase: front-row attack alignment + active setter at target + coverage/pipe
  const backZones: ZoneNumber[] = [1, 6, 5];
  const frontPlayers = CLOCKWISE_ORDER.filter((z) => !backZones.includes(z)).map((z) => lineup[z]);
  const backPlayers = CLOCKWISE_ORDER.filter((z) => backZones.includes(z)).map((z) => lineup[z]);

  const players = {} as Record<PlayerId, PlayerTokenState>;

  // Place active setter right at the setting target
  players[activeSetter] = {
    id: activeSetter,
    x: 63,
    y: 12,
    zone: getZoneForPlayer(activeSetter, rotation),
  };

  // Assign attack lanes to remaining front row hitters
  const frontHitters = frontPlayers.filter((id) => id !== activeSetter);
  const assignFront = (id: PlayerId, x: number, y: number) => {
    players[id] = { id, x, y, zone: getZoneForPlayer(id, rotation) };
  };

  // Identify OH, MB, OPP among front hitters
  const frontMB = frontHitters.find((id) => id === 'MB1' || id === 'MB2');
  const frontOH = frontHitters.find((id) => id === 'OH1' || id === 'OH2');
  const frontOther = frontHitters.filter((id) => id !== frontMB && id !== frontOH);

  if (frontOH) assignFront(frontOH, 12, 30); // Outside approach
  if (frontMB) assignFront(frontMB, 44, 24); // Middle quick approach
  frontOther.forEach((id, idx) => {
    if (frontHitters.length === 3 && !frontOH && idx === 0) assignFront(id, 12, 30);
    else if (frontHitters.length === 3 && !frontMB && idx === 0) assignFront(id, 44, 24);
    else assignFront(id, 88, 30); // Right-side / Opposite approach
  });

  // Assign back row defense/coverage & pipe
  const backDefenders = backPlayers.filter((id) => id !== activeSetter);
  const backOH = backDefenders.find((id) => id === 'OH1' || id === 'OH2');
  const backMB = backDefenders.find((id) => id === 'MB1' || id === 'MB2');
  const backRest = backDefenders.filter((id) => id !== backOH && id !== backMB);

  if (backOH) {
    players[backOH] = { id: backOH, x: 48, y: 54, zone: getZoneForPlayer(backOH, rotation) }; // Pipe / cover
  }
  if (backMB) {
    players[backMB] = { id: backMB, x: 24, y: 74, zone: getZoneForPlayer(backMB, rotation) }; // Left-back defense
  }
  backRest.forEach((id, idx) => {
    players[id] = {
      id,
      x: backOH ? 76 : idx === 0 ? 48 : 76,
      y: backOH ? 70 : idx === 0 ? 54 : 70,
      zone: getZoneForPlayer(id, rotation),
    };
  });

  // Safety guarantee all 6 players populated
  for (const z of CLOCKWISE_ORDER) {
    const id = lineup[z];
    if (!players[id]) {
      players[id] = { id, x: BASE_COORDS[z].x, y: BASE_COORDS[z].y, zone: z };
    }
  }

  const arrows: MovementArrow[] = [];
  if (frontOH) {
    arrows.push(
      makeArrow('atk-oh', frontOH, 'solid', '#EA580C', { x: players[frontOH].x, y: players[frontOH].y }, { x: 14, y: 6 })
    );
  }
  if (frontMB) {
    arrows.push(
      makeArrow('atk-mb', frontMB, 'solid', '#2563EB', { x: players[frontMB].x, y: players[frontMB].y }, { x: 48, y: 7 })
    );
  }
  const rsHitter = frontOther[frontOther.length - 1];
  if (rsHitter) {
    arrows.push(
      makeArrow('atk-rs', rsHitter, 'solid', '#059669', { x: players[rsHitter].x, y: players[rsHitter].y }, { x: 84, y: 7 })
    );
  }
  if (backOH) {
    arrows.push(
      makeArrow('atk-pipe', backOH, 'dashed', '#EA580C', { x: players[backOH].x, y: players[backOH].y }, { x: 50, y: 31 })
    );
  }

  return {
    players,
    ball: { x: 63, y: 12 },
    arrows,
  };
}

export function cloneBoard(board: PhaseBoardState): PhaseBoardState {
  return {
    players: {
      S: { ...board.players.S },
      OH1: { ...board.players.OH1 },
      OH2: { ...board.players.OH2 },
      MB1: { ...board.players.MB1 },
      MB2: { ...board.players.MB2 },
      OPP: { ...board.players.OPP },
    },
    ball: { ...board.ball },
    arrows: board.arrows.map((a) => ({
      ...a,
      points: a.points.map((p) => ({ ...p })),
    })),
    shapes: (board.shapes ?? []).map((s) => ({ ...s })),
    texts: (board.texts ?? []).map((t) => ({ ...t })),
    extras: (board.extras ?? []).map((item) => ({ ...item })),
  };
}
