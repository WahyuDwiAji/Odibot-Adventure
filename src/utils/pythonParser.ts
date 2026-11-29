import { BlockCommand } from '../types/game';

export interface PythonParseResult {
  ok: boolean;
  mainBlocks: BlockCommand[];
  f1Blocks: BlockCommand[];
  f2Blocks: BlockCommand[];
  errors: { line: number; message: string }[];
}

function uid(prefix = 'py'): string {
  return `${prefix}-${Math.random().toString(36).substring(2, 8)}`;
}

interface ParsedLine {
  lineNum: number;
  indent: number;
  text: string;
}

export function parsePythonToBlocks(source: string): PythonParseResult {
  const rawLines = source.replace(/\r\n/g, '\n').split('\n');
  const lines: ParsedLine[] = [];

  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i];
    // Strip trailing inline comments outside quotes
    let cleaned = '';
    let inQuotes: '"' | "'" | null = null;
    for (let c = 0; c < raw.length; c++) {
      const ch = raw[c];
      if ((ch === '"' || ch === "'") && raw[c - 1] !== '\\') {
        inQuotes = inQuotes === ch ? null : inQuotes === null ? ch : inQuotes;
      } else if (ch === '#' && !inQuotes) {
        break;
      }
      cleaned += ch;
    }

    const trimmed = cleaned.trim();
    if (!trimmed) continue;

    // Ignore boilerplate main guard and metadata init comments already handled by level
    if (trimmed === 'if __name__ == "__main__":' || trimmed === "if __name__ == '__main__':") {
      continue;
    }

    const leadingMatch = raw.match(/^([ \t]*)/);
    const leading = (leadingMatch ? leadingMatch[1] : '').replace(/\t/g, '    ');
    lines.push({
      lineNum: i + 1,
      indent: leading.length,
      text: trimmed,
    });
  }

  const errors: { line: number; message: string }[] = [];
  const mainBlocks: BlockCommand[] = [];
  const f1Blocks: BlockCommand[] = [];
  const f2Blocks: BlockCommand[] = [];

  function parseBlockSequence(
    startIndex: number,
    minIndent: number
  ): { blocks: BlockCommand[]; nextIndex: number } {
    const result: BlockCommand[] = [];
    let idx = startIndex;

    while (idx < lines.length) {
      const cur = lines[idx];
      if (cur.indent < minIndent) {
        break;
      }

      const txt = cur.text;

      // Top-level def handler breaks out if we were inside another section
      if (txt.startsWith('def ')) {
        break;
      }

      // Skip boilerplate `main()` call from `if __name__ == "__main__":`
      if (txt === 'main()' && cur.indent >= 4) {
        idx++;
        continue;
      }

      if (txt === 'pass') {
        idx++;
        continue;
      }

      // 1. Simple robot/kodi actions
      if (/^(robot|kodi)\.maju\(\s*\)$/.test(txt)) {
        result.push({ id: uid(), type: 'MOVE_FORWARD' });
        idx++;
        continue;
      }
      if (/^(robot|kodi)\.putar_kiri\(\s*\)$/.test(txt)) {
        result.push({ id: uid(), type: 'TURN_LEFT' });
        idx++;
        continue;
      }
      if (/^(robot|kodi)\.putar_kanan\(\s*\)$/.test(txt)) {
        result.push({ id: uid(), type: 'TURN_RIGHT' });
        idx++;
        continue;
      }
      if (/^(robot|kodi)\.lompat\(\s*\)$/.test(txt)) {
        result.push({ id: uid(), type: 'JUMP' });
        idx++;
        continue;
      }
      if (/^(robot|kodi)\.ambil_kristal\(\s*\)$/.test(txt)) {
        result.push({ id: uid(), type: 'COLLECT' });
        idx++;
        continue;
      }
      if (/^(robot|kodi)\.tekan_saklar\(\s*\)$/.test(txt)) {
        result.push({ id: uid(), type: 'TOGGLE_SWITCH' });
        idx++;
        continue;
      }
      if (/^(fungsi_f1|F1|F1_manuver_reaktor)\(\s*\)$/.test(txt)) {
        result.push({ id: uid(), type: 'CALL_F1' });
        idx++;
        continue;
      }
      if (/^(fungsi_f2|F2)\(\s*\)$/.test(txt)) {
        result.push({ id: uid(), type: 'CALL_F2' });
        idx++;
        continue;
      }

      // 2. Variable mutations
      const incMatch = txt.match(/^([a-zA-Z_]\w*)\s*(\+=|-=)\s*(\d+)$/);
      if (incMatch) {
        const varName = incMatch[1];
        const sign = incMatch[2] === '+=' ? 1 : -1;
        const delta = parseInt(incMatch[3], 10) * sign;
        result.push({ id: uid(), type: 'CHANGE_VAR', varName, varDelta: delta });
        idx++;
        continue;
      }

      const setMatch = txt.match(/^([a-zA-Z_]\w*)\s*=\s*(-?\d+)$/);
      if (setMatch) {
        result.push({
          id: uid(),
          type: 'SET_VAR',
          varName: setMatch[1],
          varValue: parseInt(setMatch[2], 10),
        });
        idx++;
        continue;
      }

      // List literal initialization at top level (already defined in level, ignore cleanly)
      if (/^[a-zA-Z_]\w*\s*=\s*\[.*\]$/.test(txt)) {
        idx++;
        continue;
      }

      // 3. for i in range(N):
      const repeatMatch = txt.match(/^for\s+[a-zA-Z_]\w*\s+in\s+range\(\s*(\d+)\s*\)\s*:$/);
      if (repeatMatch) {
        const count = Math.max(1, Math.min(12, parseInt(repeatMatch[1], 10)));
        const childIndent = cur.indent + 1;
        const inner = parseBlockSequence(idx + 1, childIndent);
        result.push({
          id: uid(),
          type: 'REPEAT',
          repeatCount: count,
          children: inner.blocks,
        });
        idx = inner.nextIndex;
        continue;
      }

      // 4. for cmd in list_name:
      const listLoopMatch = txt.match(/^for\s+[a-zA-Z_]\w*\s+in\s+([a-zA-Z_]\w*)\s*:$/);
      if (listLoopMatch) {
        const listName = listLoopMatch[1];
        let nextIdx = idx + 1;
        while (nextIdx < lines.length && lines[nextIdx].indent > cur.indent) {
          nextIdx++;
        }
        result.push({ id: uid(), type: 'READ_LIST', listName });
        idx = nextIdx;
        continue;
      }

      // 5. while var op val:
      const whileMatch = txt.match(/^while\s+([a-zA-Z_]\w*)\s*(>=|==|>|<)\s*(-?\d+)\s*:$/);
      if (whileMatch) {
        const inner = parseBlockSequence(idx + 1, cur.indent + 1);
        result.push({
          id: uid(),
          type: 'WHILE_VAR',
          varName: whileMatch[1],
          varOperator: whileMatch[2] as '>' | '<' | '==' | '>=',
          varValue: parseInt(whileMatch[3], 10),
          children: inner.blocks,
        });
        idx = inner.nextIndex;
        continue;
      }

      // 6. if sensor_ubin == / != "BIRU" | "KUNING":
      const colorIfMatch = txt.match(
        /^if\s+(?:robot|kodi)\.sensor_ubin\(\s*\)\s*(==|!=)\s*["'](BIRU|KUNING|BLUE|YELLOW)["']\s*:$/i
      );
      if (colorIfMatch) {
        const isNot = colorIfMatch[1] === '!=';
        const rawCol = colorIfMatch[2].toUpperCase();
        const color = rawCol === 'KUNING' || rawCol === 'YELLOW' ? 'YELLOW' : 'BLUE';
        const thenRes = parseBlockSequence(idx + 1, cur.indent + 1);
        let nextIdx = thenRes.nextIndex;
        let elseBlocks: BlockCommand[] | undefined;

        if (
          nextIdx < lines.length &&
          lines[nextIdx].indent === cur.indent &&
          lines[nextIdx].text === 'else:'
        ) {
          const elseRes = parseBlockSequence(nextIdx + 1, cur.indent + 1);
          elseBlocks = elseRes.blocks;
          nextIdx = elseRes.nextIndex;
        }

        result.push({
          id: uid(),
          type: 'IF_COLOR',
          conditionColor: color,
          conditionType: color === 'BLUE' ? 'IS_BLUE' : 'IS_YELLOW',
          negateCondition: isNot || undefined,
          children: thenRes.blocks,
          elseChildren: elseBlocks,
        });
        idx = nextIdx;
        continue;
      }

      // 7. if [not] robot.sensor_depan_terhalang():
      const obsIfMatch = txt.match(
        /^if\s+(not\s+)?(?:robot|kodi)\.sensor_depan_terhalang\(\s*\)\s*:$/
      );
      if (obsIfMatch) {
        const isNot = Boolean(obsIfMatch[1]);
        const thenRes = parseBlockSequence(idx + 1, cur.indent + 1);
        let nextIdx = thenRes.nextIndex;
        let elseBlocks: BlockCommand[] | undefined;

        if (
          nextIdx < lines.length &&
          lines[nextIdx].indent === cur.indent &&
          lines[nextIdx].text === 'else:'
        ) {
          const elseRes = parseBlockSequence(nextIdx + 1, cur.indent + 1);
          elseBlocks = elseRes.blocks;
          nextIdx = elseRes.nextIndex;
        }

        result.push({
          id: uid(),
          type: 'IF_OBSTACLE',
          conditionType: 'IS_OBSTACLE_AHEAD',
          negateCondition: isNot || undefined,
          children: thenRes.blocks,
          elseChildren: elseBlocks,
        });
        idx = nextIdx;
        continue;
      }

      // 8. if var op val:
      const varIfMatch = txt.match(/^if\s+([a-zA-Z_]\w*)\s*(>=|==|>|<)\s*(-?\d+)\s*:$/);
      if (varIfMatch) {
        const thenRes = parseBlockSequence(idx + 1, cur.indent + 1);
        let nextIdx = thenRes.nextIndex;
        let elseBlocks: BlockCommand[] | undefined;

        if (
          nextIdx < lines.length &&
          lines[nextIdx].indent === cur.indent &&
          lines[nextIdx].text === 'else:'
        ) {
          const elseRes = parseBlockSequence(nextIdx + 1, cur.indent + 1);
          elseBlocks = elseRes.blocks;
          nextIdx = elseRes.nextIndex;
        }

        result.push({
          id: uid(),
          type: 'IF_VAR',
          varName: varIfMatch[1],
          varOperator: varIfMatch[2] as '>' | '<' | '==' | '>=',
          varValue: parseInt(varIfMatch[3], 10),
          children: thenRes.blocks,
          elseChildren: elseBlocks,
        });
        idx = nextIdx;
        continue;
      }

      // Unrecognized line
      if (txt === 'else:') {
        errors.push({
          line: cur.lineNum,
          message: '`else:` harus sejajar tepat di bawah blok `if ...:` yang sesuai.',
        });
        idx++;
        continue;
      }

      errors.push({
        line: cur.lineNum,
        message: `Perintah tidak dikenali: "${txt}". Gunakan misalnya robot.maju(), for i in range(3):, atau fungsi_f1().`,
      });
      idx++;
    }

    return { blocks: result, nextIndex: idx };
  }

  let i = 0;
  while (i < lines.length) {
    const cur = lines[i];
    if (cur.text === 'def fungsi_f1():') {
      const parsed = parseBlockSequence(i + 1, cur.indent + 1);
      f1Blocks.push(...parsed.blocks);
      i = parsed.nextIndex;
    } else if (cur.text === 'def fungsi_f2():') {
      const parsed = parseBlockSequence(i + 1, cur.indent + 1);
      f2Blocks.push(...parsed.blocks);
      i = parsed.nextIndex;
    } else if (cur.text === 'def main():') {
      const parsed = parseBlockSequence(i + 1, cur.indent + 1);
      mainBlocks.push(...parsed.blocks);
      i = parsed.nextIndex;
    } else {
      const parsed = parseBlockSequence(i, cur.indent);
      mainBlocks.push(...parsed.blocks);
      i = parsed.nextIndex;
    }
  }

  return {
    ok: errors.length === 0,
    mainBlocks,
    f1Blocks,
    f2Blocks,
    errors,
  };
}
