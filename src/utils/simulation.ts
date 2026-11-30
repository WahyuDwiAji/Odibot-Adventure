import {
  BlockCommand,
  CompoundCondition,
  Direction,
  ExecutionStep,
  LevelDefinition,
  TileData,
  TileType,
} from '../types/game';

const DIRS: Direction[] = ['NORTH', 'EAST', 'SOUTH', 'WEST'];

export function turnLeft(dir: Direction): Direction {
  const idx = DIRS.indexOf(dir);
  return DIRS[(idx + 3) % 4];
}

export function turnRight(dir: Direction): Direction {
  const idx = DIRS.indexOf(dir);
  return DIRS[(idx + 1) % 4];
}

export function getForwardCoord(x: number, y: number, dir: Direction): { x: number; y: number } {
  switch (dir) {
    case 'NORTH':
      return { x, y: y - 1 };
    case 'SOUTH':
      return { x, y: y + 1 };
    case 'EAST':
      return { x: x + 1, y };
    case 'WEST':
      return { x: x - 1, y };
  }
}

function cloneTiles(grid: TileData[][]): TileData[][] {
  return grid.map((row) =>
    row.map((t) => ({
      ...t,
      portalTarget: t.portalTarget ? { ...t.portalTarget } : undefined,
      switchTargetCoords: t.switchTargetCoords
        ? t.switchTargetCoords.map((c) => ({ ...c }))
        : undefined,
    }))
  );
}

export interface SimulationResult {
  steps: ExecutionStep[];
  success: boolean;
  totalCrystalsCollected: number;
  totalCrystalsInLevel: number;
  failureReason?: string;
  reachedGoal: boolean;
}

export function runSimulation(
  level: LevelDefinition,
  mainBlocks: BlockCommand[],
  f1Blocks: BlockCommand[] = [],
  f2Blocks: BlockCommand[] = []
): SimulationResult {
  // Deep clone tiles
  const tiles: TileData[][] = cloneTiles(level.tiles);

  let totalCrystalsInLevel = 0;
  tiles.forEach((row) => {
    row.forEach((t) => {
      if (t.hasCrystal) totalCrystalsInLevel += 1;
    });
  });

  let currentPos = { ...level.startPos };
  let currentDir = level.startDir;
  let currentHeight = tiles[currentPos.y]?.[currentPos.x]?.height ?? 0;
  let crystalsCollected = 0;

  // Variables and Lists environment
  const variables: Record<string, number> = { ...(level.initialVariables || {}) };
  const lists: Record<string, string[]> = Object.fromEntries(
    Object.entries(level.initialLists || {}).map(([k, arr]) => [k, [...arr]])
  );

  const steps: ExecutionStep[] = [];
  let executionCount = 0;
  const MAX_STEPS = 250;
  let failed = false;
  let failureReason = '';

  function canPushCrate(
    crateX: number,
    crateY: number,
    dir: Direction
  ): { ok: boolean; destX: number; destY: number; reason?: string } {
    const dest = getForwardCoord(crateX, crateY, dir);
    if (
      dest.x < 0 ||
      dest.x >= level.gridWidth ||
      dest.y < 0 ||
      dest.y >= level.gridHeight
    ) {
      return {
        ok: false,
        destX: dest.x,
        destY: dest.y,
        reason: 'Peti tidak bisa didorong keluar dari batas arena.',
      };
    }
    const crateTile = tiles[crateY][crateX];
    const destTile = tiles[dest.y]?.[dest.x];
    if (!destTile) {
      return { ok: false, destX: dest.x, destY: dest.y, reason: 'Ubin tujuan peti tidak valid.' };
    }
    if (destTile.hasCrate) {
      return {
        ok: false,
        destX: dest.x,
        destY: dest.y,
        reason: 'Dua peti tidak dapat didorong bersamaan!',
      };
    }
    if (destTile.type === 'EMPTY') {
      return { ok: true, destX: dest.x, destY: dest.y };
    }
    if (destTile.height !== crateTile.height) {
      return {
        ok: false,
        destX: dest.x,
        destY: dest.y,
        reason: 'Peti terhalang perbedaan ketinggian tebing!',
      };
    }
    if (destTile.type === 'HAZARD' && destTile.isHazardActive) {
      return {
        ok: false,
        destX: dest.x,
        destY: dest.y,
        reason: 'Peti tidak bisa didorong menembus laser aktif!',
      };
    }
    return { ok: true, destX: dest.x, destY: dest.y };
  }

  function isObstacleAhead(): boolean {
    const forward = getForwardCoord(currentPos.x, currentPos.y, currentDir);
    if (
      forward.x < 0 ||
      forward.x >= level.gridWidth ||
      forward.y < 0 ||
      forward.y >= level.gridHeight
    ) {
      return true; // Edge of station
    }
    const targetTile = tiles[forward.y]?.[forward.x];
    if (!targetTile || targetTile.type === 'EMPTY') {
      return true;
    }
    if (targetTile.height !== currentHeight) {
      return true;
    }
    if (targetTile.type === 'HAZARD' && targetTile.isHazardActive) {
      return true;
    }
    if (targetTile.hasCrate) {
      return !canPushCrate(forward.x, forward.y, currentDir).ok;
    }
    return false;
  }

  function checkVarCondition(
    varName: string = 'baterai',
    op: string = '>',
    targetVal: number = 0
  ): boolean {
    const val = variables[varName] ?? 0;
    switch (op) {
      case '>':
        return val > targetVal;
      case '<':
        return val < targetVal;
      case '==':
        return val === targetVal;
      case '>=':
        return val >= targetVal;
      default:
        return val > targetVal;
    }
  }

  function evalSecondCondition(cond: CompoundCondition): { matched: boolean; label: string } {
    let raw = false;
    let baseLabel = '';
    if (cond.kind === 'IS_BLUE') {
      raw = tiles[currentPos.y]?.[currentPos.x]?.type === 'COLOR_BLUE';
      baseLabel = 'Ubin Biru';
    } else if (cond.kind === 'IS_YELLOW') {
      raw = tiles[currentPos.y]?.[currentPos.x]?.type === 'COLOR_YELLOW';
      baseLabel = 'Ubin Kuning';
    } else if (cond.kind === 'IS_OBSTACLE_AHEAD') {
      raw = isObstacleAhead();
      baseLabel = 'Ada Halangan';
    } else {
      const vn = cond.varName || 'baterai';
      const op = cond.varOperator || '>';
      const vv = typeof cond.varValue === 'number' ? cond.varValue : 0;
      raw = checkVarCondition(vn, op, vv);
      baseLabel = `${vn} ${op} ${vv}`;
    }
    const matched = cond.negate ? !raw : raw;
    const label = cond.negate ? `NOT(${baseLabel})` : baseLabel;
    return { matched, label };
  }

  function combineWithLogic(
    primary: boolean,
    primaryLabel: string,
    block: BlockCommand
  ): { matched: boolean; fullLabel: string } {
    if (!block.logicOperator || !block.secondCondition) {
      return { matched: primary, fullLabel: primaryLabel };
    }
    const sec = evalSecondCondition(block.secondCondition);
    const matched = block.logicOperator === 'AND' ? primary && sec.matched : primary || sec.matched;
    return {
      matched,
      fullLabel: `${primaryLabel} ${block.logicOperator} ${sec.label}`,
    };
  }

  function activateSwitchAt(
    sx: number,
    sy: number,
    changes: NonNullable<ExecutionStep['tileStateChanges']>,
    forceActive?: boolean
  ): boolean {
    const swTile = tiles[sy]?.[sx];
    if (!swTile || swTile.type !== 'SWITCH') return false;
    swTile.isSwitchActive = forceActive !== undefined ? forceActive : !swTile.isSwitchActive;
    if (variables['saklar_aktif'] !== undefined) {
      variables['saklar_aktif'] = swTile.isSwitchActive ? 1 : 0;
    }
    if (variables['saklar1'] !== undefined || variables['saklar2'] !== undefined) {
      if (sx <= 2 && variables['saklar1'] !== undefined) {
        variables['saklar1'] = swTile.isSwitchActive ? 1 : 0;
      } else if (variables['saklar2'] !== undefined) {
        variables['saklar2'] = swTile.isSwitchActive ? 1 : 0;
      } else if (variables['saklar1'] !== undefined) {
        variables['saklar1'] = swTile.isSwitchActive ? 1 : 0;
      }
    }
    changes.push({ x: sx, y: sy, isSwitchActive: swTile.isSwitchActive });

    if (swTile.switchTargetCoords && swTile.switchTargetCoords.length > 0) {
      swTile.switchTargetCoords.forEach((coord) => {
        const targetT = tiles[coord.y]?.[coord.x];
        if (targetT && targetT.type === 'HAZARD') {
          targetT.isHazardActive =
            forceActive !== undefined ? !forceActive : !targetT.isHazardActive;
          changes.push({
            x: coord.x,
            y: coord.y,
            isHazardActive: targetT.isHazardActive,
          });
        }
      });
    } else {
      tiles.forEach((row, ry) => {
        row.forEach((targetT, rx) => {
          if (targetT.type === 'HAZARD') {
            targetT.isHazardActive = !swTile.isSwitchActive;
            changes.push({
              x: rx,
              y: ry,
              isHazardActive: targetT.isHazardActive,
            });
          }
        });
      });
    }
    return Boolean(swTile.isSwitchActive);
  }

  function findPortalDestination(px: number, py: number): { x: number; y: number } | null {
    const pTile = tiles[py]?.[px];
    if (!pTile || pTile.type !== 'PORTAL') return null;
    if (pTile.portalTarget) {
      const target = tiles[pTile.portalTarget.y]?.[pTile.portalTarget.x];
      if (target && target.type !== 'EMPTY') {
        return { x: pTile.portalTarget.x, y: pTile.portalTarget.y };
      }
    }
    const pairId = pTile.portalPairId ?? 1;
    for (let y = 0; y < level.gridHeight; y++) {
      for (let x = 0; x < level.gridWidth; x++) {
        if (x === px && y === py) continue;
        const candidate = tiles[y]?.[x];
        if (candidate?.type === 'PORTAL' && (candidate.portalPairId ?? 1) === pairId) {
          return { x, y };
        }
      }
    }
    return null;
  }

  function applyLandingEffects(
    tileChanges: NonNullable<ExecutionStep['tileStateChanges']>
  ): string[] {
    const notes: string[] = [];
    const landedTile = tiles[currentPos.y]?.[currentPos.x];
    if (!landedTile) return notes;

    if (landedTile.type === 'CHARGER' && !landedTile.isChargerUsed) {
      landedTile.isChargerUsed = true;
      tileChanges.push({ x: currentPos.x, y: currentPos.y, isChargerUsed: true });
      if (variables['baterai'] !== undefined) {
        variables['baterai'] += 4;
        notes.push('Baterai terisi +4 di Pad Charger!');
      } else {
        variables['baterai'] = 4;
        notes.push('Energi terisi +4 di Pad Charger!');
      }
    }

    if (landedTile.type === 'PORTAL') {
      const dest = findPortalDestination(currentPos.x, currentPos.y);
      if (dest) {
        currentPos = { x: dest.x, y: dest.y };
        currentHeight = tiles[dest.y]?.[dest.x]?.height ?? currentHeight;
        notes.push(`Teleportasi kuantum ke (${dest.x}, ${dest.y})!`);
      }
    }

    return notes;
  }

  function pushStep(
    step: Omit<ExecutionStep, 'tilesSnapshot' | 'variablesSnapshot' | 'listsSnapshot'>
  ) {
    steps.push({
      ...step,
      tilesSnapshot: cloneTiles(tiles),
      variablesSnapshot: { ...variables },
      listsSnapshot: Object.fromEntries(
        Object.entries(lists).map(([k, arr]) => [k, [...arr]])
      ),
    });
  }

  function executeBlockList(
    blocks: BlockCommand[],
    scope: 'MAIN' | 'F1' | 'F2',
    depth: number
  ) {
    if (failed || executionCount >= MAX_STEPS) return;
    if (depth > 12) {
      pushStep({
        blockId: blocks[0]?.id || 'recursion-limit',
        scope,
        action: scope === 'F1' ? 'CALL_F1' : scope === 'F2' ? 'CALL_F2' : 'REPEAT',
        robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
        crystalsCollected,
        status: 'BLOCKED',
        message: 'Fungsi memanggil dirinya sendiri terlalu banyak (infinite recursion)!',
      });
      failed = true;
      failureReason =
        'Batas pemanggilan fungsi berulang tercapai! Jangan panggil F1/F2 di dalam dirinya sendiri tanpa henti.';
      return;
    }

    for (const block of blocks) {
      if (failed || executionCount >= MAX_STEPS) return;

      switch (block.type) {
        case 'MOVE_FORWARD': {
          executionCount++;

          if (variables['baterai'] !== undefined) {
            if (variables['baterai'] <= 0) {
              pushStep({
                blockId: block.id,
                scope,
                action: 'MOVE_FORWARD',
                robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
                crystalsCollected,
                status: 'OUT_OF_ENERGY',
                message: 'Baterai Kodi habis! Perhatikan penggunaan energi.',
              });
              failed = true;
              failureReason =
                'Baterai robot habis sebelum sampai tujuan! Gunakan loop, charger, atau optimasi langkah.';
              return;
            }
            variables['baterai'] -= 1;
          }

          const fwd = getForwardCoord(currentPos.x, currentPos.y, currentDir);

          if (
            fwd.x < 0 ||
            fwd.x >= level.gridWidth ||
            fwd.y < 0 ||
            fwd.y >= level.gridHeight ||
            !tiles[fwd.y]?.[fwd.x] ||
            tiles[fwd.y][fwd.x].type === 'EMPTY'
          ) {
            pushStep({
              blockId: block.id,
              scope,
              action: 'MOVE_FORWARD',
              robotState: { x: fwd.x, y: fwd.y, height: currentHeight, dir: currentDir },
              crystalsCollected,
              status: 'FALLEN',
              message: 'Kodi jatuh keluar dari platform stasiun luar angkasa!',
            });
            failed = true;
            failureReason = 'Kodi jatuh ke jurang ruang hampa! Periksa langkah atau arah belok.';
            return;
          }

          const targetTile = tiles[fwd.y][fwd.x];

          if (targetTile.height > currentHeight) {
            pushStep({
              blockId: block.id,
              scope,
              action: 'MOVE_FORWARD',
              robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
              crystalsCollected,
              status: 'BLOCKED',
              message: 'Kodi menabrak tebing! Gunakan blok "Lompat" untuk mendaki.',
            });
            failed = true;
            failureReason = 'Kodi menabrak ubin yang lebih tinggi. Gunakan instruksi Lompat!';
            return;
          }

          if (targetTile.height < currentHeight) {
            pushStep({
              blockId: block.id,
              scope,
              action: 'MOVE_FORWARD',
              robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
              crystalsCollected,
              status: 'BLOCKED',
              message: 'Ketinggian terlalu curam untuk melangkah! Gunakan "Lompat" untuk turun dengan aman.',
            });
            failed = true;
            failureReason = 'Kodi tidak bisa melangkah turun tanpa instruksi Lompat.';
            return;
          }

          if (targetTile.type === 'HAZARD' && targetTile.isHazardActive) {
            pushStep({
              blockId: block.id,
              scope,
              action: 'MOVE_FORWARD',
              robotState: { x: fwd.x, y: fwd.y, height: targetTile.height, dir: currentDir },
              crystalsCollected,
              status: 'ZAPPED',
              message: 'Kodi terkena sengatan laser merah!',
            });
            failed = true;
            failureReason = 'Laser merah aktif menghalangi jalan! Injak saklar terlebih dahulu.';
            return;
          }

          const tileChanges: NonNullable<ExecutionStep['tileStateChanges']> = [];
          const extraNotes: string[] = [];

          // Handle pushable crate
          if (targetTile.hasCrate) {
            const pushCheck = canPushCrate(fwd.x, fwd.y, currentDir);
            if (!pushCheck.ok) {
              pushStep({
                blockId: block.id,
                scope,
                action: 'MOVE_FORWARD',
                robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
                crystalsCollected,
                status: 'BLOCKED',
                message: pushCheck.reason || 'Peti terhalang dan tidak dapat didorong!',
              });
              failed = true;
              failureReason = pushCheck.reason || 'Peti tidak dapat didorong ke depan.';
              return;
            }

            const destTile = tiles[pushCheck.destY][pushCheck.destX];
            targetTile.hasCrate = false;
            tileChanges.push({ x: fwd.x, y: fwd.y, hasCrate: false });

            if (destTile.type === 'EMPTY') {
              // Crate fills abyss into walkable PATH
              destTile.type = 'PATH' as TileType;
              destTile.height = targetTile.height;
              destTile.hasCrate = false;
              tileChanges.push({
                x: pushCheck.destX,
                y: pushCheck.destY,
                type: 'PATH',
                height: destTile.height,
                hasCrate: false,
              });
              extraNotes.push('Peti mengisi jurang menjadi jembatan!');
            } else {
              destTile.hasCrate = true;
              tileChanges.push({ x: pushCheck.destX, y: pushCheck.destY, hasCrate: true });
              if (destTile.type === 'SWITCH') {
                activateSwitchAt(pushCheck.destX, pushCheck.destY, tileChanges, true);
                extraNotes.push('Peti menekan saklar & menonaktifkan laser!');
              } else {
                extraNotes.push('Mendorong peti ke depan.');
              }
            }
          }

          currentPos = fwd;
          currentHeight = targetTile.height;
          if (variables['langkah'] !== undefined) {
            variables['langkah'] += 1;
          }

          extraNotes.push(...applyLandingEffects(tileChanges));

          pushStep({
            blockId: block.id,
            scope,
            action: 'MOVE_FORWARD',
            robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
            tileStateChanges: tileChanges.length > 0 ? tileChanges : undefined,
            crystalsCollected,
            status: 'SUCCESS',
            message: extraNotes.length > 0 ? extraNotes.join(' ') : 'Maju satu langkah.',
          });
          break;
        }

        case 'TURN_LEFT': {
          executionCount++;
          currentDir = turnLeft(currentDir);
          pushStep({
            blockId: block.id,
            scope,
            action: 'TURN_LEFT',
            robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
            crystalsCollected,
            status: 'SUCCESS',
            message: 'Putar kiri 90 derajat.',
          });
          break;
        }

        case 'TURN_RIGHT': {
          executionCount++;
          currentDir = turnRight(currentDir);
          pushStep({
            blockId: block.id,
            scope,
            action: 'TURN_RIGHT',
            robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
            crystalsCollected,
            status: 'SUCCESS',
            message: 'Putar kanan 90 derajat.',
          });
          break;
        }

        case 'JUMP': {
          executionCount++;
          const fwd = getForwardCoord(currentPos.x, currentPos.y, currentDir);

          if (
            fwd.x < 0 ||
            fwd.x >= level.gridWidth ||
            fwd.y < 0 ||
            fwd.y >= level.gridHeight ||
            !tiles[fwd.y]?.[fwd.x] ||
            tiles[fwd.y][fwd.x].type === 'EMPTY'
          ) {
            pushStep({
              blockId: block.id,
              scope,
              action: 'JUMP',
              robotState: { x: fwd.x, y: fwd.y, height: currentHeight, dir: currentDir },
              crystalsCollected,
              status: 'FALLEN',
              message: 'Kodi melompat keluar dari stasiun!',
            });
            failed = true;
            failureReason = 'Kodi melompat ke jurang hampa!';
            return;
          }

          const targetTile = tiles[fwd.y][fwd.x];
          if (targetTile.height > currentHeight + 1) {
            pushStep({
              blockId: block.id,
              scope,
              action: 'JUMP',
              robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
              crystalsCollected,
              status: 'BLOCKED',
              message: 'Dinding terlalu tinggi untuk dilompati!',
            });
            failed = true;
            failureReason =
              'Dinding terlalu tinggi (+2 tingkat). Lompatan hanya bisa menjangkau selisih 1 tingkat.';
            return;
          }

          if (targetTile.hasCrate) {
            pushStep({
              blockId: block.id,
              scope,
              action: 'JUMP',
              robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
              crystalsCollected,
              status: 'BLOCKED',
              message: 'Ada peti di depan! Gunakan "Maju" untuk mendorongnya.',
            });
            failed = true;
            failureReason = 'Tidak bisa melompat langsung ke atas ubin yang berisi peti.';
            return;
          }

          if (targetTile.type === 'HAZARD' && targetTile.isHazardActive) {
            pushStep({
              blockId: block.id,
              scope,
              action: 'JUMP',
              robotState: { x: fwd.x, y: fwd.y, height: targetTile.height, dir: currentDir },
              crystalsCollected,
              status: 'ZAPPED',
              message: 'Kodi terkena sengatan laser merah!',
            });
            failed = true;
            failureReason = 'Laser merah aktif menghalangi jalan! Injak saklar terlebih dahulu.';
            return;
          }

          currentPos = fwd;
          currentHeight = targetTile.height;
          if (variables['langkah'] !== undefined) {
            variables['langkah'] += 1;
          }

          const tileChanges: NonNullable<ExecutionStep['tileStateChanges']> = [];
          const extraNotes = applyLandingEffects(tileChanges);

          pushStep({
            blockId: block.id,
            scope,
            action: 'JUMP',
            robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
            tileStateChanges: tileChanges.length > 0 ? tileChanges : undefined,
            crystalsCollected,
            status: 'SUCCESS',
            message: extraNotes.length > 0 ? `Melompat! ${extraNotes.join(' ')}` : 'Melompat!',
          });
          break;
        }

        case 'COLLECT': {
          executionCount++;
          const tile = tiles[currentPos.y]?.[currentPos.x];
          if (tile && tile.hasCrystal) {
            tile.hasCrystal = false;
            crystalsCollected++;

            if (variables['kristal'] !== undefined) {
              variables['kristal'] += 1;
            }

            pushStep({
              blockId: block.id,
              scope,
              action: 'COLLECT',
              robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
              tileStateChanges: [
                { x: currentPos.x, y: currentPos.y, hasCrystal: false },
              ],
              crystalsCollected,
              status: 'SUCCESS',
              message: 'Berhasil mengumpulkan 1 Kristal Biner!',
            });
          } else {
            pushStep({
              blockId: block.id,
              scope,
              action: 'COLLECT',
              robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
              crystalsCollected,
              status: 'NOTHING_TO_COLLECT',
              message: 'Tidak ada kristal di ubin ini.',
            });
          }
          break;
        }

        case 'TOGGLE_SWITCH': {
          executionCount++;
          const tile = tiles[currentPos.y]?.[currentPos.x];
          if (tile && tile.type === 'SWITCH') {
            const changes: NonNullable<ExecutionStep['tileStateChanges']> = [];
            const nowActive = activateSwitchAt(currentPos.x, currentPos.y, changes);
            pushStep({
              blockId: block.id,
              scope,
              action: 'TOGGLE_SWITCH',
              robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
              tileStateChanges: changes,
              crystalsCollected,
              status: 'SUCCESS',
              message: nowActive
                ? 'Saklar ditekan! Gerbang laser dinonaktifkan.'
                : 'Saklar dimatikan kembali.',
            });
          } else {
            pushStep({
              blockId: block.id,
              scope,
              action: 'TOGGLE_SWITCH',
              robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
              crystalsCollected,
              status: 'SUCCESS',
              message: 'Tidak ada saklar di ubin ini.',
            });
          }
          break;
        }

        case 'SET_VAR': {
          executionCount++;
          const vName = block.varName || 'baterai';
          const vVal = typeof block.varValue === 'number' ? block.varValue : 5;
          variables[vName] = vVal;

          pushStep({
            blockId: block.id,
            scope,
            action: 'SET_VAR',
            robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
            crystalsCollected,
            status: 'SUCCESS',
            message: `Set variabel ${vName} = ${vVal}`,
          });
          break;
        }

        case 'CHANGE_VAR': {
          executionCount++;
          const vName = block.varName || 'baterai';
          const delta = block.varDelta ?? -1;
          variables[vName] = (variables[vName] ?? 0) + delta;

          pushStep({
            blockId: block.id,
            scope,
            action: 'CHANGE_VAR',
            robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
            crystalsCollected,
            status: 'SUCCESS',
            message: `Ubah ${vName} menjadi ${variables[vName]}`,
          });
          break;
        }

        case 'REPEAT': {
          if (!block.children || block.children.length === 0) {
            pushStep({
              blockId: block.id,
              scope,
              action: 'REPEAT',
              robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
              crystalsCollected,
              status: 'BLOCKED',
              message: 'Blok "Ulangi (Loop)" masih kosong! Masukkan perintah ke dalamnya terlebih dahulu.',
            });
            failed = true;
            failureReason =
              'Blok "Ulangi (Loop)" masih kosong! Klik kotak Ulangi lalu tekan balok Maju/Lompat/Ambil untuk mengisinya.';
            return;
          }
          const count = block.repeatCount || 2;
          for (let i = 0; i < count; i++) {
            if (failed || executionCount >= MAX_STEPS) break;
            pushStep({
              blockId: block.id,
              scope,
              action: 'REPEAT',
              robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
              crystalsCollected,
              status: 'SUCCESS',
              message: `Memproses perulangan Loop (${i + 1}/${count})...`,
            });
            executeBlockList(block.children, scope, depth + 1);
          }
          break;
        }

        case 'WHILE_VAR': {
          if (!block.children || block.children.length === 0) {
            pushStep({
              blockId: block.id,
              scope,
              action: 'WHILE_VAR',
              robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
              crystalsCollected,
              status: 'BLOCKED',
              message: 'Blok "Selama (While)" masih kosong! Masukkan perintah ke dalamnya terlebih dahulu.',
            });
            failed = true;
            failureReason =
              'Blok "Selama (While)" masih kosong! Masukkan perintah (misal Maju & Ambil Kristal) ke dalam kotak loop terlebih dahulu.';
            return;
          }
          const vName = block.varName || 'baterai';
          const op = block.varOperator || '>';
          const targetVal = typeof block.varValue === 'number' ? block.varValue : 0;

          let loopLimit = 60;
          while (checkVarCondition(vName, op, targetVal) && loopLimit > 0) {
            if (failed || executionCount >= MAX_STEPS) break;
            pushStep({
              blockId: block.id,
              scope,
              action: 'WHILE_VAR',
              robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
              crystalsCollected,
              status: 'SUCCESS',
              message: `Memeriksa syarat Selama (${vName} ${op} ${targetVal}) = Benar`,
            });
            executeBlockList(block.children, scope, depth + 1);
            loopLimit--;
          }
          if (!failed && loopLimit === 0 && checkVarCondition(vName, op, targetVal)) {
            pushStep({
              blockId: block.id,
              scope,
              action: 'WHILE_VAR',
              robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
              crystalsCollected,
              status: 'BLOCKED',
              message: `Perulangan "Selama (${vName} ${op} ${targetVal})" tidak berhenti!`,
            });
            failed = true;
            failureReason = `Loop "Selama (${vName} ${op} ${targetVal})" berjalan tanpa henti! Pastikan nilai ${vName} berubah di dalam loop.`;
            return;
          }
          break;
        }

        case 'IF_VAR': {
          const vName = block.varName || 'baterai';
          const op = block.varOperator || '>';
          const targetVal = typeof block.varValue === 'number' ? block.varValue : 0;
          const rawMatch = checkVarCondition(vName, op, targetVal);
          const primaryMatch = block.negateCondition ? !rawMatch : rawMatch;
          const { matched, fullLabel } = combineWithLogic(
            primaryMatch,
            `${block.negateCondition ? 'NOT ' : ''}${vName} ${op} ${targetVal}`,
            block
          );
          const hasElse = Boolean(block.elseChildren && block.elseChildren.length > 0);

          pushStep({
            blockId: block.id,
            scope,
            action: 'IF_VAR',
            robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
            crystalsCollected,
            status: 'SUCCESS',
            message: matched
              ? `Cek (${fullLabel}): BENAR → Jalankan JIKA`
              : `Cek (${fullLabel}): SALAH → ${hasElse ? 'Jalankan ELSE' : 'Lewati'}`,
          });

          if (matched) {
            if (block.children) {
              executeBlockList(block.children, scope, depth + 1);
            }
          } else if (block.elseChildren && block.elseChildren.length > 0) {
            executeBlockList(block.elseChildren, scope, depth + 1);
          }
          break;
        }

        case 'READ_LIST': {
          const lName = block.listName || 'daftar_rute';
          const items = lists[lName] || [];

          for (const item of items) {
            if (failed || executionCount >= MAX_STEPS) break;

            const normalizedItem = item.toUpperCase().trim();
            if (normalizedItem === 'MAJU') {
              executeBlockList([{ id: block.id + '-mv', type: 'MOVE_FORWARD' }], scope, depth + 1);
            } else if (normalizedItem === 'KIRI' || normalizedItem === 'PUTAR_KIRI') {
              executeBlockList([{ id: block.id + '-tl', type: 'TURN_LEFT' }], scope, depth + 1);
            } else if (normalizedItem === 'KANAN' || normalizedItem === 'PUTAR_KANAN') {
              executeBlockList([{ id: block.id + '-tr', type: 'TURN_RIGHT' }], scope, depth + 1);
            } else if (normalizedItem === 'LOMPAT') {
              executeBlockList([{ id: block.id + '-jp', type: 'JUMP' }], scope, depth + 1);
            } else if (normalizedItem === 'AMBIL') {
              executeBlockList([{ id: block.id + '-cl', type: 'COLLECT' }], scope, depth + 1);
            } else if (
              normalizedItem === 'SAKLAR' ||
              normalizedItem === 'TEKAN_SAKLAR' ||
              normalizedItem === 'TOGGLE_SWITCH'
            ) {
              executeBlockList([{ id: block.id + '-sw', type: 'TOGGLE_SWITCH' }], scope, depth + 1);
            }
          }
          break;
        }

        case 'IF_COLOR': {
          const tile = tiles[currentPos.y]?.[currentPos.x];
          const targetColor = block.conditionColor || 'BLUE';
          const rawMatch =
            (targetColor === 'BLUE' && tile?.type === 'COLOR_BLUE') ||
            (targetColor === 'YELLOW' && tile?.type === 'COLOR_YELLOW');
          const primaryMatch = block.negateCondition ? !rawMatch : rawMatch;
          const colorLabel = targetColor === 'BLUE' ? 'Biru' : 'Kuning';
          const prefixLabel = block.negateCondition ? `Bukan ${colorLabel}` : colorLabel;
          const { matched, fullLabel } = combineWithLogic(primaryMatch, prefixLabel, block);
          const hasElse = Boolean(block.elseChildren && block.elseChildren.length > 0);

          pushStep({
            blockId: block.id,
            scope,
            action: 'IF_COLOR',
            robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
            crystalsCollected,
            status: 'SUCCESS',
            message: matched
              ? `Sensor (${fullLabel}): BENAR → Jalankan JIKA`
              : `Sensor (${fullLabel}): SALAH → ${hasElse ? 'Jalankan ELSE' : 'Lewati'}`,
          });

          if (matched) {
            if (block.children) {
              executeBlockList(block.children, scope, depth + 1);
            }
          } else if (block.elseChildren && block.elseChildren.length > 0) {
            executeBlockList(block.elseChildren, scope, depth + 1);
          }
          break;
        }

        case 'IF_OBSTACLE': {
          const rawObstacle = isObstacleAhead();
          const primaryMatch = block.negateCondition ? !rawObstacle : rawObstacle;
          const baseLabel = block.negateCondition ? 'TIDAK Terhalang' : 'Ada Halangan';
          const { matched, fullLabel } = combineWithLogic(primaryMatch, baseLabel, block);
          const hasElse = Boolean(block.elseChildren && block.elseChildren.length > 0);

          pushStep({
            blockId: block.id,
            scope,
            action: 'IF_OBSTACLE',
            robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
            crystalsCollected,
            status: 'SUCCESS',
            message: matched
              ? `Radar (${fullLabel}): BENAR → Jalankan JIKA`
              : `Radar (${fullLabel}): SALAH → ${hasElse ? 'Jalankan ELSE' : 'Lewati'}`,
          });

          if (matched) {
            if (block.children) {
              executeBlockList(block.children, scope, depth + 1);
            }
          } else if (block.elseChildren && block.elseChildren.length > 0) {
            executeBlockList(block.elseChildren, scope, depth + 1);
          }
          break;
        }

        case 'CALL_F1': {
          if (f1Blocks.length === 0) {
            pushStep({
              blockId: block.id,
              scope,
              action: 'CALL_F1',
              robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
              crystalsCollected,
              status: 'BLOCKED',
              message: 'Fungsi F1() masih kosong! Buka tab F1 lalu masukkan perintahnya.',
            });
            failed = true;
            failureReason =
              'Fungsi F1() masih kosong! Klik tab F1 di sebelah Program Utama lalu isi perintahnya.';
            return;
          }
          executeBlockList(f1Blocks, 'F1', depth + 1);
          break;
        }

        case 'CALL_F2': {
          if (f2Blocks.length === 0) {
            pushStep({
              blockId: block.id,
              scope,
              action: 'CALL_F2',
              robotState: { x: currentPos.x, y: currentPos.y, height: currentHeight, dir: currentDir },
              crystalsCollected,
              status: 'BLOCKED',
              message: 'Fungsi F2() masih kosong! Buka tab F2 lalu masukkan perintahnya.',
            });
            failed = true;
            failureReason =
              'Fungsi F2() masih kosong! Klik tab F2 di sebelah Program Utama lalu isi perintahnya.';
            return;
          }
          executeBlockList(f2Blocks, 'F2', depth + 1);
          break;
        }
      }
    }
  }

  // Execute Main Program
  executeBlockList(mainBlocks, 'MAIN', 0);

  if (executionCount >= MAX_STEPS) {
    failed = true;
    failureReason =
      'Batas langkah maksimum tercapai! Kemungkinan terdapat perulangan tanpa henti (infinite loop).';
  }

  const finalTile = tiles[currentPos.y]?.[currentPos.x];
  const reachedGoal = !failed && finalTile?.type === 'GOAL';
  const allCrystalsCollected = crystalsCollected >= totalCrystalsInLevel;

  const success = reachedGoal && allCrystalsCollected;

  if (!failed && !reachedGoal) {
    failureReason = 'Kodi belum sampai di ubin Terminal Emas Tujuan.';
  } else if (!failed && reachedGoal && !allCrystalsCollected) {
    failureReason = `Masih ada ${totalCrystalsInLevel - crystalsCollected} kristal yang belum terkumpul!`;
  }

  // Enrich steps with real computer trace log
  steps.forEach((step, idx) => {
    if (!step.traceLog) {
      const varInfo = step.variablesSnapshot
        ? Object.entries(step.variablesSnapshot)
            .map(([k, v]) => `${k}=${v}`)
            .join(', ')
        : '';
      step.traceLog = `#${idx + 1} [${step.scope}] ${step.action} -> Pos: (${step.robotState.x}, ${step.robotState.y}) [${step.robotState.dir}] ${varInfo ? `| ${varInfo}` : ''} | Status: ${step.status}`;
    }
  });

  return {
    steps,
    success,
    totalCrystalsCollected: crystalsCollected,
    totalCrystalsInLevel,
    failureReason,
    reachedGoal,
  };
}
