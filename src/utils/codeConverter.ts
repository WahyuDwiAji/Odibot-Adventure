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
  const lines: string[] = [
    '# Program Misi Koding Robot Kodi (Python 3)',
    '# Pembelajaran Dasar Koding dan Kecerdasan Artifisial (KA)',
    '',
  ];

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

  function serializeBlock(block: BlockCommand, depth: number): string[] {
    const res: string[] = [];
    const ind = indent(depth);

    switch (block.type) {
      case 'MOVE_FORWARD':
        res.push(`${ind}robot.maju()`);
        break;
      case 'TURN_LEFT':
        res.push(`${ind}robot.putar_kiri()`);
        break;
      case 'TURN_RIGHT':
        res.push(`${ind}robot.putar_kanan()`);
        break;
      case 'JUMP':
        res.push(`${ind}robot.lompat()`);
        break;
      case 'COLLECT':
        res.push(`${ind}robot.ambil_kristal()`);
        break;
      case 'TOGGLE_SWITCH':
        res.push(`${ind}robot.tekan_saklar()`);
        break;
      case 'CALL_F1':
        res.push(`${ind}fungsi_f1()`);
        break;
      case 'CALL_F2':
        res.push(`${ind}fungsi_f2()`);
        break;
      case 'SET_VAR': {
        const vName = block.varName || 'baterai';
        const vVal = block.varValue ?? 5;
        res.push(`${ind}${vName} = ${vVal}`);
        break;
      }
      case 'CHANGE_VAR': {
        const vName = block.varName || 'baterai';
        const delta = block.varDelta ?? -1;
        if (delta >= 0) {
          res.push(`${ind}${vName} += ${delta}`);
        } else {
          res.push(`${ind}${vName} -= ${Math.abs(delta)}`);
        }
        break;
      }
      case 'WHILE_VAR': {
        const vName = block.varName || 'baterai';
        const op = block.varOperator || '>';
        const vVal = block.varValue ?? 0;
        res.push(`${ind}while ${vName} ${op} ${vVal}:`);
        if (block.children && block.children.length > 0) {
          block.children.forEach((child) => {
            res.push(...serializeBlock(child, depth + 1));
          });
        } else {
          res.push(`${indent(depth + 1)}pass`);
        }
        break;
      }
      case 'IF_VAR': {
        const vName = block.varName || 'baterai';
        const op = block.varOperator || '>';
        const vVal = block.varValue ?? 0;
        const primary = block.negateCondition ? `not (${vName} ${op} ${vVal})` : `${vName} ${op} ${vVal}`;
        res.push(`${ind}if ${appendCompound(primary, block)}:`);
        if (block.children && block.children.length > 0) {
          block.children.forEach((child) => {
            res.push(...serializeBlock(child, depth + 1));
          });
        } else {
          res.push(`${indent(depth + 1)}pass`);
        }
        if (block.elseChildren && block.elseChildren.length > 0) {
          res.push(`${ind}else:`);
          block.elseChildren.forEach((child) => {
            res.push(...serializeBlock(child, depth + 1));
          });
        }
        break;
      }
      case 'READ_LIST': {
        const lName = block.listName || 'daftar_rute';
        res.push(`${ind}for perintah in ${lName}:`);
        res.push(`${indent(depth + 1)}robot.lakukan(perintah)`);
        break;
      }
      case 'REPEAT': {
        const count = block.repeatCount || 2;
        res.push(`${ind}for langkah in range(${count}):`);
        if (block.children && block.children.length > 0) {
          block.children.forEach((child) => {
            res.push(...serializeBlock(child, depth + 1));
          });
        } else {
          res.push(`${indent(depth + 1)}pass`);
        }
        break;
      }
      case 'IF_COLOR': {
        const color = block.conditionColor || 'BLUE';
        const colorName = color === 'BLUE' ? '"BIRU"' : '"KUNING"';
        const op = block.negateCondition ? '!=' : '==';
        const primary = `robot.sensor_ubin() ${op} ${colorName}`;
        res.push(`${ind}if ${appendCompound(primary, block)}:`);
        if (block.children && block.children.length > 0) {
          block.children.forEach((child) => {
            res.push(...serializeBlock(child, depth + 1));
          });
        } else {
          res.push(`${indent(depth + 1)}pass`);
        }
        if (block.elseChildren && block.elseChildren.length > 0) {
          res.push(`${ind}else:`);
          block.elseChildren.forEach((child) => {
            res.push(...serializeBlock(child, depth + 1));
          });
        }
        break;
      }
      case 'IF_OBSTACLE': {
        const condExpr = block.negateCondition
          ? 'not robot.sensor_depan_terhalang()'
          : 'robot.sensor_depan_terhalang()';
        res.push(`${ind}if ${appendCompound(condExpr, block)}:`);
        if (block.children && block.children.length > 0) {
          block.children.forEach((child) => {
            res.push(...serializeBlock(child, depth + 1));
          });
        } else {
          res.push(`${indent(depth + 1)}pass`);
        }
        if (block.elseChildren && block.elseChildren.length > 0) {
          res.push(`${ind}else:`);
          block.elseChildren.forEach((child) => {
            res.push(...serializeBlock(child, depth + 1));
          });
        }
        break;
      }
    }
    return res;
  }

  // F1 Function if present
  if (f1Blocks && f1Blocks.length > 0) {
    lines.push('def fungsi_f1():');
    f1Blocks.forEach((b) => {
      lines.push(...serializeBlock(b, 1));
    });
    lines.push('');
  }

  // F2 Function if present
  if (f2Blocks && f2Blocks.length > 0) {
    lines.push('def fungsi_f2():');
    f2Blocks.forEach((b) => {
      lines.push(...serializeBlock(b, 1));
    });
    lines.push('');
  }

  // Main Program
  lines.push('def main():');
  if (mainBlocks.length === 0) {
    lines.push('    # Tambahkan balok koding di panel kanan untuk menjalankan Kodi!');
    lines.push('    pass');
  } else {
    mainBlocks.forEach((b) => {
      lines.push(...serializeBlock(b, 1));
    });
  }

  lines.push('');
  lines.push('# Mulai eksekusi');
  lines.push('if __name__ == "__main__":');
  lines.push('    main()');

  return lines.join('\n');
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
