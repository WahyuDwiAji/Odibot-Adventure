import { BlockCommand, CompoundCondition, LevelDefinition } from '../types/game';

function serializeSecondCondition(cond: CompoundCondition): string {
  let inner = '';
  if (cond.kind === 'IS_BLUE') {
    inner = 'robot.sensor_ubin() == "BIRU"';
  } else if (cond.kind === 'IS_YELLOW') {
    inner = 'robot.sensor_ubin() == "KUNING"';
  } else if (cond.kind === 'IS_OBSTACLE_AHEAD') {
    inner = 'robot.sensor_depan_terhalang()';
  } else {
    const vn = cond.varName || 'baterai';
    const op = cond.varOperator || '>';
    const vv = cond.varValue ?? 0;
    inner = `${vn} ${op} ${vv}`;
  }
  return cond.negate ? `not (${inner})` : inner;
}

export function blocksToPythonWithLineMap(
  mainBlocks: BlockCommand[],
  f1Blocks?: BlockCommand[],
  f2Blocks?: BlockCommand[],
  initialVars?: Record<string, number>,
  initialLists?: Record<string, string[]>
): { code: string; blockLineMap: Record<string, number> } {
  const lines: string[] = [
    '# Program Misi Koding Robot Kodi (Python 3)',
    '# Pembelajaran Dasar Koding dan Kecerdasan Artifisial (KA)',
    '',
  ];
  const blockLineMap: Record<string, number> = {};

  // Global variables & lists initialization
  if (initialVars && Object.keys(initialVars).length > 0) {
    lines.push('# === Inisialisasi Variabel ===');
    for (const [key, val] of Object.entries(initialVars)) {
      lines.push(`${key} = ${val}`);
    }
    lines.push('');
  }

  if (initialLists && Object.keys(initialLists).length > 0) {
    lines.push('# === Inisialisasi Struktur Data (Daftar / List) ===');
    for (const [key, list] of Object.entries(initialLists)) {
      lines.push(`${key} = [${list.map((item) => `"${item}"`).join(', ')}]`);
    }
    lines.push('');
  }

  function indent(level: number): string {
    return '    '.repeat(level);
  }

  function appendCompound(primaryExpr: string, block: BlockCommand): string {
    if (!block.logicOperator || !block.secondCondition) {
      return primaryExpr;
    }
    const opWord = block.logicOperator === 'OR' ? 'or' : 'and';
    return `${primaryExpr} ${opWord} ${serializeSecondCondition(block.secondCondition)}`;
  }

  function pushLine(line: string, blockId?: string) {
    lines.push(line);
    if (blockId && blockLineMap[blockId] === undefined) {
      blockLineMap[blockId] = lines.length;
    }
  }

  function serializeBlock(block: BlockCommand, depth: number) {
    const ind = indent(depth);

    switch (block.type) {
      case 'MOVE_FORWARD':
        pushLine(`${ind}robot.maju()`, block.id);
        break;
      case 'TURN_LEFT':
        pushLine(`${ind}robot.putar_kiri()`, block.id);
        break;
      case 'TURN_RIGHT':
        pushLine(`${ind}robot.putar_kanan()`, block.id);
        break;
      case 'JUMP':
        pushLine(`${ind}robot.lompat()`, block.id);
        break;
      case 'COLLECT':
        pushLine(`${ind}robot.ambil_kristal()`, block.id);
        break;
      case 'TOGGLE_SWITCH':
        pushLine(`${ind}robot.tekan_saklar()`, block.id);
        break;
      case 'CALL_F1':
        pushLine(`${ind}fungsi_f1()`, block.id);
        break;
      case 'CALL_F2':
        pushLine(`${ind}fungsi_f2()`, block.id);
        break;
      case 'SET_VAR': {
        const vName = block.varName || 'baterai';
        const vVal = block.varValue ?? 5;
        pushLine(`${ind}${vName} = ${vVal}`, block.id);
        break;
      }
      case 'CHANGE_VAR': {
        const vName = block.varName || 'baterai';
        const delta = block.varDelta ?? -1;
        if (delta >= 0) {
          pushLine(`${ind}${vName} += ${delta}`, block.id);
        } else {
          pushLine(`${ind}${vName} -= ${Math.abs(delta)}`, block.id);
        }
        break;
      }
      case 'WHILE_VAR': {
        const vName = block.varName || 'baterai';
        const op = block.varOperator || '>';
        const vVal = block.varValue ?? 0;
        pushLine(`${ind}while ${vName} ${op} ${vVal}:`, block.id);
        if (block.children && block.children.length > 0) {
          block.children.forEach((child) => serializeBlock(child, depth + 1));
        } else {
          pushLine(`${indent(depth + 1)}pass`);
        }
        break;
      }
      case 'IF_VAR': {
        const vName = block.varName || 'baterai';
        const op = block.varOperator || '>';
        const vVal = block.varValue ?? 0;
        const primary = block.negateCondition ? `not (${vName} ${op} ${vVal})` : `${vName} ${op} ${vVal}`;
        pushLine(`${ind}if ${appendCompound(primary, block)}:`, block.id);
        if (block.children && block.children.length > 0) {
          block.children.forEach((child) => serializeBlock(child, depth + 1));
        } else {
          pushLine(`${indent(depth + 1)}pass`);
        }
        if (block.elseChildren && block.elseChildren.length > 0) {
          pushLine(`${ind}else:`);
          block.elseChildren.forEach((child) => serializeBlock(child, depth + 1));
        }
        break;
      }
      case 'READ_LIST': {
        const lName = block.listName || 'daftar_rute';
        pushLine(`${ind}for perintah in ${lName}:`, block.id);
        pushLine(`${indent(depth + 1)}robot.lakukan(perintah)`);
        break;
      }
      case 'REPEAT': {
        const count = block.repeatCount || 2;
        pushLine(`${ind}for langkah in range(${count}):`, block.id);
        if (block.children && block.children.length > 0) {
          block.children.forEach((child) => serializeBlock(child, depth + 1));
        } else {
          pushLine(`${indent(depth + 1)}pass`);
        }
        break;
      }
      case 'IF_COLOR': {
        const color = block.conditionColor || 'BLUE';
        const colorName = color === 'BLUE' ? '"BIRU"' : '"KUNING"';
        const op = block.negateCondition ? '!=' : '==';
        const primary = `robot.sensor_ubin() ${op} ${colorName}`;
        pushLine(`${ind}if ${appendCompound(primary, block)}:`, block.id);
        if (block.children && block.children.length > 0) {
          block.children.forEach((child) => serializeBlock(child, depth + 1));
        } else {
          pushLine(`${indent(depth + 1)}pass`);
        }
        if (block.elseChildren && block.elseChildren.length > 0) {
          pushLine(`${ind}else:`);
          block.elseChildren.forEach((child) => serializeBlock(child, depth + 1));
        }
        break;
      }
      case 'IF_OBSTACLE': {
        const condExpr = block.negateCondition
          ? 'not robot.sensor_depan_terhalang()'
          : 'robot.sensor_depan_terhalang()';
        pushLine(`${ind}if ${appendCompound(condExpr, block)}:`, block.id);
        if (block.children && block.children.length > 0) {
          block.children.forEach((child) => serializeBlock(child, depth + 1));
        } else {
          pushLine(`${indent(depth + 1)}pass`);
        }
        if (block.elseChildren && block.elseChildren.length > 0) {
          pushLine(`${ind}else:`);
          block.elseChildren.forEach((child) => serializeBlock(child, depth + 1));
        }
        break;
      }
    }
  }

  // F1 Function if present
  if (f1Blocks && f1Blocks.length > 0) {
    lines.push('def fungsi_f1():');
    f1Blocks.forEach((b) => serializeBlock(b, 1));
    lines.push('');
  }

  // F2 Function if present
  if (f2Blocks && f2Blocks.length > 0) {
    lines.push('def fungsi_f2():');
    f2Blocks.forEach((b) => serializeBlock(b, 1));
    lines.push('');
  }

  // Main Program
  lines.push('def main():');
  if (mainBlocks.length === 0) {
    lines.push('    # Tambahkan balok koding di panel kanan untuk menjalankan Kodi!');
    lines.push('    pass');
  } else {
    mainBlocks.forEach((b) => serializeBlock(b, 1));
  }

  lines.push('');
  lines.push('# Mulai eksekusi');
  lines.push('if __name__ == "__main__":');
  lines.push('    main()');

  return { code: lines.join('\n'), blockLineMap };
}

/**
 * Converts visual block structures to formatted Python code for learning Coding & AI fundamentals
 */
export function blocksToPython(
  mainBlocks: BlockCommand[],
  f1Blocks?: BlockCommand[],
  f2Blocks?: BlockCommand[],
  initialVars?: Record<string, number>,
  initialLists?: Record<string, string[]>
): string {
  return blocksToPythonWithLineMap(mainBlocks, f1Blocks, f2Blocks, initialVars, initialLists).code;
}

/**
 * Counts total command blocks including nested children
 */
export function countTotalBlocks(
  mainBlocks: BlockCommand[],
  f1Blocks?: BlockCommand[],
  f2Blocks?: BlockCommand[]
): number {
  function countList(list: BlockCommand[]): number {
    let count = 0;
    for (const item of list) {
      count += 1;
      if (item.children) {
        count += countList(item.children);
      }
      if (item.elseChildren) {
        count += countList(item.elseChildren);
      }
    }
    return count;
  }

  return (
    countList(mainBlocks) +
    (f1Blocks ? countList(f1Blocks) : 0) +
    (f2Blocks ? countList(f2Blocks) : 0)
  );
}

/**
 * Mengembalikan array nilai acuan jumlah balok/langkah dinamis per level:
 * [batasBintang3, batasBintang2, batasBintang1]
 * Evaluasi menggunakan operator <= sehingga mencapai angka batas tetap meraih bintang tersebut.
 */
export function getLevelThresholds(level: LevelDefinition): [number, number, number] {
  const threeStarLimit = Math.max(1, level.maxBlocksFor3Stars);

  let activeTiles = 0;
  let crystalCount = 0;
  for (const row of level.tiles) {
    for (const tile of row) {
      if (tile.type !== 'EMPTY') activeTiles++;
      if (tile.hasCrystal) crystalCount++;
    }
  }

  const complexityMargin = Math.floor(activeTiles / 8) + Math.floor(crystalCount / 2);
  const twoStarBuffer = Math.max(2, Math.ceil(threeStarLimit * 0.35), complexityMargin);
  const twoStarLimit = threeStarLimit + twoStarBuffer;
  const oneStarLimit = twoStarLimit + Math.max(4, Math.ceil(threeStarLimit * 0.6));

  return [threeStarLimit, twoStarLimit, oneStarLimit];
}
