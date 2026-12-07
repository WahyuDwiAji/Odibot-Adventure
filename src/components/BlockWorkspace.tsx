import React, { useState, useMemo, useEffect, useRef } from 'react';
import { BlockCommand, CommandType, LevelDefinition } from '../types/game';
import {
  countTotalBlocks,
  blocksToPythonWithLineMap,
  getLevelThresholds,
} from '../utils/codeConverter';
import { parsePythonToBlocks } from '../utils/pythonParser';
import { sounds } from '../utils/audio';
import { CommandBlockIcon, OdibotModeIcon } from './OdibotIcons';
import {
  Trash2,
  ChevronUp,
  ChevronDown,
  Plus,
  Minus,
  Layers,
  Copy,
  Check,
  ListOrdered,
  HelpCircle,
  Lightbulb,
  Zap,
  Play,
  Square,
  CornerDownRight,
  X,
  Undo2,
  Redo2,
  GripVertical,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';

interface BlockWorkspaceProps {
  level: LevelDefinition;
  mainBlocks: BlockCommand[];
  f1Blocks: BlockCommand[];
  f2Blocks: BlockCommand[];
  setMainBlocks: React.Dispatch<React.SetStateAction<BlockCommand[]>>;
  setF1Blocks: React.Dispatch<React.SetStateAction<BlockCommand[]>>;
  setF2Blocks: React.Dispatch<React.SetStateAction<BlockCommand[]>>;
  activeExecutingBlockId?: string;
  isSimulating: boolean;
  onLoadStarterCode?: () => void;
  autoRunEnabled?: boolean;
  onToggleAutoRun?: () => void;
  autoRunCountdown?: number | null;
  onRunCode?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  onApplyPythonProgram?: (prog: { main: BlockCommand[]; f1: BlockCommand[]; f2: BlockCommand[] }) => void;
  onRunPythonProgram?: (prog: { main: BlockCommand[]; f1: BlockCommand[]; f2: BlockCommand[] }) => void;
  breakpoints?: Set<string>;
  onToggleBreakpoint?: (id: string) => void;
  pausedBreakpointBlockId?: string | null;
  errorBlockId?: string | null;
  errorBlockScope?: 'MAIN' | 'F1' | 'F2' | null;
  focusBlockNonce?: number;
}

type PaletteCategory = 'ALL' | 'MOTION' | 'VARIABLE' | 'LOOP' | 'LOGIC' | 'FUNCTION';

interface PaletteItemDef {
  type: CommandType;
  category: Exclude<PaletteCategory, 'ALL'>;
  alsoCategories?: Exclude<PaletteCategory, 'ALL'>[];
  label: string;
  shortLabel: string;
  hint: string;
  title: string;
  buttonClass: string;
  icon: React.ReactNode;
}

export const BlockWorkspace: React.FC<BlockWorkspaceProps> = React.memo(({
  level,
  mainBlocks,
  f1Blocks,
  f2Blocks,
  setMainBlocks,
  setF1Blocks,
  setF2Blocks,
  activeExecutingBlockId,
  isSimulating,
  onLoadStarterCode,
  autoRunEnabled = false,
  onToggleAutoRun,
  autoRunCountdown = null,
  onRunCode,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onApplyPythonProgram,
  onRunPythonProgram,
  breakpoints,
  onToggleBreakpoint,
  pausedBreakpointBlockId,
  errorBlockId,
  errorBlockScope,
  focusBlockNonce = 0,
}) => {
  const [activeTab, setActiveTab] = useState<'MAIN' | 'F1' | 'F2'>('MAIN');
  const [viewMode, setViewMode] = useState<'BLOCKS' | 'PYTHON'>('BLOCKS');
  const [paletteCategory, setPaletteCategory] = useState<PaletteCategory>('ALL');
  const [copiedPython, setCopiedPython] = useState(false);
  const [pythonDraft, setPythonDraft] = useState('');
  const [isEditingPython, setIsEditingPython] = useState(false);
  const [draggingBlockId, setDraggingBlockId] = useState<string | null>(null);
  const [dragOverBlockId, setDragOverBlockId] = useState<string | null>(null);
  const [justAddedNotice, setJustAddedNotice] = useState<string | null>(null);
  const [activeContainerId, setActiveContainerId] = useState<string | null>(null);
  const [activeContainerBranch, setActiveContainerBranch] = useState<'THEN' | 'ELSE'>('THEN');
  const [insertAfterId, setInsertAfterId] = useState<string | null>(null);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(true);
  const [lastAddedBlockId, setLastAddedBlockId] = useState<string | null>(null);
  const sequenceContainerRef = useRef<HTMLDivElement>(null);
  const pythonEditorRef = useRef<HTMLTextAreaElement>(null);
  const pythonGutterRef = useRef<HTMLDivElement>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showNotice = (msg: string) => {
    setJustAddedNotice(msg);
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => {
      setJustAddedNotice(null);
      noticeTimerRef.current = null;
    }, 2600);
  };

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setActiveContainerId(null);
    setActiveContainerBranch('THEN');
    setInsertAfterId(null);
  }, [level.id, activeTab]);

  useEffect(() => {
    setActiveTab('MAIN');
    setPaletteCategory('ALL');
    setMobilePaletteOpen(true);
    setIsEditingPython(false);
  }, [level.id]);

  // Smoothly keep newly added or currently executing block visible inside sequence container
  useEffect(() => {
    const targetId = activeExecutingBlockId || lastAddedBlockId;
    if (!targetId || !sequenceContainerRef.current) return;
    const el = sequenceContainerRef.current.querySelector(
      `[data-block-id="${targetId}"]`
    ) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ block: 'nearest', behavior: isSimulating ? 'auto' : 'smooth' });
    }
    if (lastAddedBlockId) {
      const t = setTimeout(() => setLastAddedBlockId(null), 350);
      return () => clearTimeout(t);
    }
  }, [activeExecutingBlockId, lastAddedBlockId, isSimulating]);

  // Jump directly to failing block (in BLOCKS mode) or failing line (in PYTHON mode)
  useEffect(() => {
    if (!focusBlockNonce || !errorBlockId) return;
    if (viewMode === 'PYTHON') {
      const targetLine = !isEditingPython ? pythonBlockLineMap[errorBlockId] : undefined;
      if (targetLine && pythonEditorRef.current) {
        const lineHeight = 19.5;
        const targetScroll = Math.max(0, (targetLine - 3) * lineHeight);
        pythonEditorRef.current.scrollTo({ top: targetScroll, behavior: 'smooth' });
        if (pythonGutterRef.current) {
          pythonGutterRef.current.scrollTop = targetScroll;
        }
        return;
      }
    }
    setViewMode('BLOCKS');
    if (errorBlockScope === 'MAIN' || errorBlockScope === 'F1' || errorBlockScope === 'F2') {
      setActiveTab(errorBlockScope);
    }
    const timer = setTimeout(() => {
      const el = sequenceContainerRef.current?.querySelector(
        `[data-block-id="${errorBlockId}"]`
      ) as HTMLElement | null;
      if (el) {
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    }, 60);
    return () => clearTimeout(timer);
  }, [focusBlockNonce, errorBlockId, errorBlockScope]);

  const totalUsedBlocks = countTotalBlocks(mainBlocks, f1Blocks, f2Blocks);
  const [threeStarLimit, twoStarLimit] = getLevelThresholds(level);
  const is3StarEligible = totalUsedBlocks <= threeStarLimit;
  const is2StarEligible = totalUsedBlocks <= twoStarLimit;

  const currentList =
    activeTab === 'MAIN' ? mainBlocks : activeTab === 'F1' ? f1Blocks : f2Blocks;
  const setCurrentList =
    activeTab === 'MAIN'
      ? setMainBlocks
      : activeTab === 'F1'
      ? setF1Blocks
      : setF2Blocks;

  const findBlockById = (list: BlockCommand[], targetId: string): BlockCommand | null => {
    for (const item of list) {
      if (item.id === targetId) return item;
      if (item.children) {
        const found = findBlockById(item.children, targetId);
        if (found) return found;
      }
      if (item.elseChildren) {
        const foundElse = findBlockById(item.elseChildren, targetId);
        if (foundElse) return foundElse;
      }
    }
    return null;
  };

  const activeContainer = useMemo(
    () => (activeContainerId ? findBlockById(currentList, activeContainerId) : null),
    [activeContainerId, currentList]
  );

  const insertTargetBlock = useMemo(
    () => (insertAfterId ? findBlockById(currentList, insertAfterId) : null),
    [insertAfterId, currentList]
  );

  const isContainerType = (type: CommandType) =>
    type === 'REPEAT' ||
    type === 'WHILE_VAR' ||
    type === 'IF_VAR' ||
    type === 'IF_COLOR' ||
    type === 'IF_OBSTACLE';

  const getBlockDepth = (list: BlockCommand[], targetId: string, depth = 0): number => {
    for (const item of list) {
      if (item.id === targetId) return depth;
      if (item.children) {
        const d = getBlockDepth(item.children, targetId, depth + 1);
        if (d !== -1) return d;
      }
      if (item.elseChildren) {
        const dElse = getBlockDepth(item.elseChildren, targetId, depth + 1);
        if (dElse !== -1) return dElse;
      }
    }
    return -1;
  };

  const createBlockCommand = (type: CommandType): BlockCommand => {
    const defaultVarName = Object.keys(level.initialVariables || {})[0] || 'baterai';
    const defaultListName = Object.keys(level.initialLists || {})[0] || 'daftar_rute';
    return {
      id: 'blk-' + Math.random().toString(36).substring(2, 9),
      type,
      repeatCount: type === 'REPEAT' ? 3 : undefined,
      conditionColor: type === 'IF_COLOR' ? 'BLUE' : undefined,
      conditionType:
        type === 'IF_COLOR'
          ? 'IS_BLUE'
          : type === 'IF_OBSTACLE'
          ? 'IS_OBSTACLE_AHEAD'
          : undefined,
      varName:
        type === 'SET_VAR' ||
        type === 'CHANGE_VAR' ||
        type === 'WHILE_VAR' ||
        type === 'IF_VAR'
          ? defaultVarName
          : undefined,
      varValue: type === 'SET_VAR' ? 5 : type === 'WHILE_VAR' || type === 'IF_VAR' ? 0 : undefined,
      varDelta: type === 'CHANGE_VAR' ? -1 : undefined,
      varOperator: type === 'WHILE_VAR' || type === 'IF_VAR' ? '>' : undefined,
      listName: type === 'READ_LIST' ? defaultListName : undefined,
      children:
        type === 'REPEAT' ||
        type === 'WHILE_VAR' ||
        type === 'IF_VAR' ||
        type === 'IF_COLOR' ||
        type === 'IF_OBSTACLE'
          ? []
          : undefined,
    };
  };

  const cloneBlockDeep = (b: BlockCommand): BlockCommand => ({
    ...b,
    id: 'blk-' + Math.random().toString(36).substring(2, 9),
    children: b.children ? b.children.map(cloneBlockDeep) : undefined,
    elseChildren: b.elseChildren ? b.elseChildren.map(cloneBlockDeep) : undefined,
  });

  const mapBlocksRecursive = (
    list: BlockCommand[],
    targetId: string,
    updater: (b: BlockCommand) => BlockCommand
  ): BlockCommand[] =>
    list.map((b) => {
      const updated = b.id === targetId ? updater(b) : b;
      const mappedChildren = updated.children
        ? mapBlocksRecursive(updated.children, targetId, updater)
        : undefined;
      const mappedElse = updated.elseChildren
        ? mapBlocksRecursive(updated.elseChildren, targetId, updater)
        : undefined;
      if (mappedChildren !== updated.children || mappedElse !== updated.elseChildren) {
        return {
          ...updated,
          ...(mappedChildren ? { children: mappedChildren } : {}),
          ...(mappedElse ? { elseChildren: mappedElse } : {}),
        };
      }
      return updated;
    });

  const insertAfterRecursive = (
    list: BlockCommand[],
    afterId: string,
    newBlock: BlockCommand
  ): { list: BlockCommand[]; inserted: boolean } => {
    const idx = list.findIndex((b) => b.id === afterId);
    if (idx !== -1) {
      return {
        list: [...list.slice(0, idx + 1), newBlock, ...list.slice(idx + 1)],
        inserted: true,
      };
    }
    let changed = false;
    const mapped = list.map((b) => {
      if (changed) return b;
      let nextB = b;
      if (b.children) {
        const res = insertAfterRecursive(b.children, afterId, newBlock);
        if (res.inserted) {
          changed = true;
          nextB = { ...nextB, children: res.list };
        }
      }
      if (!changed && b.elseChildren) {
        const resElse = insertAfterRecursive(b.elseChildren, afterId, newBlock);
        if (resElse.inserted) {
          changed = true;
          nextB = { ...nextB, elseChildren: resElse.list };
        }
      }
      return nextB;
    });
    return { list: mapped, inserted: changed };
  };

  const deleteBlockRecursive = (list: BlockCommand[], targetId: string): BlockCommand[] =>
    list
      .filter((b) => b.id !== targetId)
      .map((b) => ({
        ...b,
        ...(b.children ? { children: deleteBlockRecursive(b.children, targetId) } : {}),
        ...(b.elseChildren ? { elseChildren: deleteBlockRecursive(b.elseChildren, targetId) } : {}),
      }));

  const moveSiblingRecursive = (
    list: BlockCommand[],
    targetId: string,
    direction: 'UP' | 'DOWN'
  ): BlockCommand[] => {
    const idx = list.findIndex((b) => b.id === targetId);
    if (idx !== -1) {
      const targetIdx = direction === 'UP' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= list.length) return list;
      const copy = [...list];
      const temp = copy[idx];
      copy[idx] = copy[targetIdx];
      copy[targetIdx] = temp;
      return copy;
    }
    return list.map((b) => ({
      ...b,
      ...(b.children ? { children: moveSiblingRecursive(b.children, targetId, direction) } : {}),
      ...(b.elseChildren
        ? { elseChildren: moveSiblingRecursive(b.elseChildren, targetId, direction) }
        : {}),
    }));
  };

  const reorderSiblingRecursive = (
    list: BlockCommand[],
    draggedId: string,
    targetId: string
  ): BlockCommand[] => {
    if (draggedId === targetId) return list;
    const fromIdx = list.findIndex((b) => b.id === draggedId);
    const toIdx = list.findIndex((b) => b.id === targetId);
    if (fromIdx !== -1 && toIdx !== -1) {
      const copy = [...list];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return copy;
    }
    return list.map((b) => ({
      ...b,
      ...(b.children ? { children: reorderSiblingRecursive(b.children, draggedId, targetId) } : {}),
      ...(b.elseChildren
        ? { elseChildren: reorderSiblingRecursive(b.elseChildren, draggedId, targetId) }
        : {}),
    }));
  };

  // Add command to active slot (inside activeContainer, right after insertAfterId, or at end)
  const handleAddCommand = (type: CommandType) => {
    if (isSimulating) return;
    sounds.playStep();

    const newBlock = createBlockCommand(type);
    const isNestedContainer = isContainerType(type);

    // 1. Inside an active Loop or Conditional branch (supports nested loops & conditionals up to depth 2)
    if (activeContainer) {
      const containerDepth = getBlockDepth(currentList, activeContainer.id);
      if (isNestedContainer && containerDepth >= 2) {
        showNotice('Batas sarang blok tercapai — tekan "Selesai Isi" untuk menaruh di luar.');
        return;
      }
      const targetBranch =
        activeContainerBranch === 'ELSE' && activeContainer.elseChildren !== undefined
          ? 'ELSE'
          : 'THEN';
      setCurrentList((prev) =>
        mapBlocksRecursive(prev, activeContainer.id, (b) =>
          targetBranch === 'ELSE'
            ? { ...b, elseChildren: [...(b.elseChildren || []), newBlock] }
            : { ...b, children: [...(b.children || []), newBlock] }
        )
      );
      setLastAddedBlockId(newBlock.id);
      if (isNestedContainer) {
        setActiveContainerId(newBlock.id);
        setActiveContainerBranch('THEN');
        showNotice('Blok masuk ke sarang! Klik perintah isi bloknya.');
      } else {
        showNotice(
          targetBranch === 'ELSE' ? 'Masuk ke cabang ELSE' : 'Masuk ke dalam Loop/Blok'
        );
      }
      return;
    }

    // 2. Inserting right after a selected block cursor
    if (insertTargetBlock) {
      setCurrentList((prev) => {
        const res = insertAfterRecursive(prev, insertTargetBlock.id, newBlock);
        return res.inserted ? res.list : [...prev, newBlock];
      });
      setLastAddedBlockId(newBlock.id);
      if (isContainerType(type)) {
        setInsertAfterId(null);
        setActiveContainerId(newBlock.id);
        setActiveContainerBranch('THEN');
        showNotice('Blok disisipkan & mode isi aktif!');
      } else {
        setInsertAfterId(newBlock.id);
        showNotice('Balok disisipkan di posisi tanda');
      }
      return;
    }

    // 3. Default append to end
    setCurrentList((prev) => [...prev, newBlock]);
    setLastAddedBlockId(newBlock.id);
    if (isContainerType(type)) {
      setActiveContainerId(newBlock.id);
      setActiveContainerBranch('THEN');
      showNotice('Mode Isi Blok aktif — klik balok isi di palet');
    } else {
      showNotice('Balok ditambahkan');
    }
  };

  const handleAddChildCommand = (
    parentId: string,
    type: CommandType,
    branch: 'THEN' | 'ELSE' = 'THEN'
  ) => {
    if (isSimulating) return;
    sounds.playStep();
    showNotice(branch === 'ELSE' ? 'Masuk ke cabang ELSE' : 'Masuk ke dalam blok');

    const newChild = createBlockCommand(type);
    setCurrentList((prev) =>
      mapBlocksRecursive(prev, parentId, (b) =>
        branch === 'ELSE'
          ? { ...b, elseChildren: [...(b.elseChildren || []), newChild] }
          : { ...b, children: [...(b.children || []), newChild] }
      )
    );
    setLastAddedBlockId(newChild.id);
    if (isContainerType(type)) {
      setInsertAfterId(null);
      setActiveContainerId(newChild.id);
      setActiveContainerBranch('THEN');
    }
  };

  const handleDuplicateBlock = (block: BlockCommand) => {
    if (isSimulating) return;
    sounds.playStep();
    const copy = cloneBlockDeep(block);
    setCurrentList((prev) => {
      const res = insertAfterRecursive(prev, block.id, copy);
      return res.inserted ? res.list : [...prev, copy];
    });
    setLastAddedBlockId(copy.id);
    showNotice('Balok diduplikasi');
  };

  const handleToggleInsertAfter = (id: string) => {
    if (isSimulating) return;
    sounds.playClick();
    setActiveContainerId(null);
    setActiveContainerBranch('THEN');
    setInsertAfterId((prev) => (prev === id ? null : id));
  };

  const handleToggleElseBranch = (id: string, enable: boolean) => {
    if (isSimulating) return;
    sounds.playClick();
    setInsertAfterId(null);
    setCurrentList((prev) =>
      mapBlocksRecursive(prev, id, (b) => ({
        ...b,
        elseChildren: enable ? b.elseChildren || [] : undefined,
      }))
    );
    if (enable) {
      setActiveContainerId(id);
      setActiveContainerBranch('ELSE');
    } else if (activeContainerId === id && activeContainerBranch === 'ELSE') {
      setActiveContainerBranch('THEN');
    }
  };

  const handleDeleteBlock = (id: string) => {
    if (isSimulating) return;
    sounds.playClick();
    if (id === activeContainerId) {
      setActiveContainerId(null);
      setActiveContainerBranch('THEN');
    }
    if (id === insertAfterId) {
      setInsertAfterId(null);
    }
    setCurrentList((prev) => deleteBlockRecursive(prev, id));
  };

  const handleMoveBlock = (id: string, direction: 'UP' | 'DOWN') => {
    if (isSimulating) return;
    sounds.playClick();
    setCurrentList((prev) => moveSiblingRecursive(prev, id, direction));
  };

  const handleAdjustRepeat = (id: string, delta: number) => {
    if (isSimulating) return;
    sounds.playClick();
    setCurrentList((prev) =>
      mapBlocksRecursive(prev, id, (b) => {
        const current = b.repeatCount || 3;
        const next = Math.max(1, Math.min(12, current + delta));
        return { ...b, repeatCount: next };
      })
    );
  };

  const handleAdjustVarValue = (id: string, delta: number) => {
    if (isSimulating) return;
    sounds.playClick();
    setCurrentList((prev) =>
      mapBlocksRecursive(prev, id, (b) => {
        const current = typeof b.varValue === 'number' ? b.varValue : b.type === 'SET_VAR' ? 5 : 0;
        const next = Math.max(0, Math.min(20, current + delta));
        return { ...b, varValue: next };
      })
    );
  };

  const handleAdjustVarDelta = (id: string, delta: number) => {
    if (isSimulating) return;
    sounds.playClick();
    setCurrentList((prev) =>
      mapBlocksRecursive(prev, id, (b) => {
        const current = typeof b.varDelta === 'number' ? b.varDelta : -1;
        let next = Math.max(-10, Math.min(10, current + delta));
        if (next === 0) {
          next = delta > 0 ? 1 : -1;
        }
        return { ...b, varDelta: next };
      })
    );
  };

  const handleCycleVarName = (id: string) => {
    if (isSimulating) return;
    const varNames = Object.keys(level.initialVariables || {});
    if (varNames.length <= 1) return;
    sounds.playClick();
    setCurrentList((prev) =>
      mapBlocksRecursive(prev, id, (b) => {
        const idx = varNames.indexOf(b.varName || varNames[0]);
        const next = varNames[(idx + 1 + varNames.length) % varNames.length];
        return { ...b, varName: next };
      })
    );
  };

  const handleCycleListName = (id: string) => {
    if (isSimulating) return;
    const listNames = Object.keys(level.initialLists || {});
    if (listNames.length <= 1) return;
    sounds.playClick();
    setCurrentList((prev) =>
      mapBlocksRecursive(prev, id, (b) => {
        const idx = listNames.indexOf(b.listName || listNames[0]);
        const next = listNames[(idx + 1 + listNames.length) % listNames.length];
        return { ...b, listName: next };
      })
    );
  };

  const handleCycleVarOperator = (id: string) => {
    if (isSimulating) return;
    sounds.playClick();
    const ops: Array<'>' | '>=' | '==' | '<'> = ['>', '>=', '==', '<'];
    setCurrentList((prev) =>
      mapBlocksRecursive(prev, id, (b) => {
        const idx = ops.indexOf((b.varOperator as '>' | '>=' | '==' | '<') || '>');
        const next = ops[(idx + 1) % ops.length];
        return { ...b, varOperator: next };
      })
    );
  };

  const handleToggleColor = (id: string) => {
    if (isSimulating) return;
    sounds.playClick();
    setCurrentList((prev) =>
      mapBlocksRecursive(prev, id, (b) => {
        const next = b.conditionColor === 'BLUE' ? 'YELLOW' : 'BLUE';
        return {
          ...b,
          conditionColor: next,
          conditionType: next === 'BLUE' ? 'IS_BLUE' : 'IS_YELLOW',
        };
      })
    );
  };

  const handleToggleNegate = (id: string) => {
    if (isSimulating) return;
    sounds.playClick();
    setCurrentList((prev) =>
      mapBlocksRecursive(prev, id, (b) => ({
        ...b,
        negateCondition: !b.negateCondition,
      }))
    );
  };

  const handleCycleLogicGate = (id: string) => {
    if (isSimulating) return;
    sounds.playClick();
    const defaultSecondKind = level.allowedCommands.includes('IF_OBSTACLE')
      ? 'IS_OBSTACLE_AHEAD'
      : 'IS_BLUE';
    setCurrentList((prev) =>
      mapBlocksRecursive(prev, id, (b) => {
        if (!b.logicOperator) {
          return {
            ...b,
            logicOperator: 'AND',
            secondCondition: b.secondCondition || {
              kind: defaultSecondKind,
              negate: false,
            },
          };
        }
        if (b.logicOperator === 'AND') {
          return { ...b, logicOperator: 'OR' };
        }
        return {
          ...b,
          logicOperator: undefined,
          secondCondition: undefined,
        };
      })
    );
  };

  const handleCycleSecondCondKind = (id: string) => {
    if (isSimulating) return;
    sounds.playClick();
    const varNames = Object.keys(level.initialVariables || {});
    const allowedKinds: Array<'IS_OBSTACLE_AHEAD' | 'IS_BLUE' | 'IS_YELLOW' | 'VAR'> = [
      'IS_OBSTACLE_AHEAD',
      'IS_BLUE',
      'IS_YELLOW',
      ...(varNames.length > 0 ? (['VAR'] as const) : []),
    ];
    setCurrentList((prev) =>
      mapBlocksRecursive(prev, id, (b) => {
        const curKind = b.secondCondition?.kind || 'IS_OBSTACLE_AHEAD';
        const idx = allowedKinds.indexOf(curKind);
        const nextKind = allowedKinds[(idx + 1) % allowedKinds.length];
        return {
          ...b,
          secondCondition: {
            kind: nextKind,
            negate: b.secondCondition?.negate ?? false,
            varName: nextKind === 'VAR' ? varNames[0] || 'baterai' : undefined,
            varOperator: nextKind === 'VAR' ? '>' : undefined,
            varValue: nextKind === 'VAR' ? 0 : undefined,
          },
        };
      })
    );
  };

  const handleToggleSecondNegate = (id: string) => {
    if (isSimulating) return;
    sounds.playClick();
    setCurrentList((prev) =>
      mapBlocksRecursive(prev, id, (b) => {
        if (!b.secondCondition) return b;
        return {
          ...b,
          secondCondition: {
            ...b.secondCondition,
            negate: !b.secondCondition.negate,
          },
        };
      })
    );
  };

  const handleCycleSecondVarName = (id: string) => {
    if (isSimulating) return;
    const varNames = Object.keys(level.initialVariables || {});
    if (varNames.length <= 1) return;
    sounds.playClick();
    setCurrentList((prev) =>
      mapBlocksRecursive(prev, id, (b) => {
        if (!b.secondCondition) return b;
        const idx = varNames.indexOf(b.secondCondition.varName || varNames[0]);
        const next = varNames[(idx + 1 + varNames.length) % varNames.length];
        return {
          ...b,
          secondCondition: {
            ...b.secondCondition,
            varName: next,
          },
        };
      })
    );
  };

  const handleCycleSecondVarOperator = (id: string) => {
    if (isSimulating) return;
    sounds.playClick();
    const ops: Array<'>' | '>=' | '==' | '<'> = ['>', '>=', '==', '<'];
    setCurrentList((prev) =>
      mapBlocksRecursive(prev, id, (b) => {
        if (!b.secondCondition) return b;
        const idx = ops.indexOf((b.secondCondition.varOperator as '>' | '>=' | '==' | '<') || '>');
        const next = ops[(idx + 1) % ops.length];
        return {
          ...b,
          secondCondition: {
            ...b.secondCondition,
            varOperator: next,
          },
        };
      })
    );
  };

  const handleAdjustSecondVarValue = (id: string, delta: number) => {
    if (isSimulating) return;
    sounds.playClick();
    setCurrentList((prev) =>
      mapBlocksRecursive(prev, id, (b) => {
        if (!b.secondCondition) return b;
        const cur = typeof b.secondCondition.varValue === 'number' ? b.secondCondition.varValue : 0;
        const next = Math.max(0, Math.min(20, cur + delta));
        return {
          ...b,
          secondCondition: {
            ...b.secondCondition,
            varValue: next,
          },
        };
      })
    );
  };

  const handleDragStartBlock = (id: string) => {
    if (isSimulating) return;
    setDraggingBlockId(id);
    setDragOverBlockId(null);
  };

  const handleDragOverBlock = (e: React.DragEvent, targetId: string) => {
    if (!draggingBlockId || draggingBlockId === targetId || isSimulating) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverBlockId !== targetId) {
      setDragOverBlockId(targetId);
    }
  };

  const handleDropOnBlock = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (isSimulating || !draggingBlockId || draggingBlockId === targetId) {
      setDraggingBlockId(null);
      setDragOverBlockId(null);
      return;
    }
    sounds.playStep();
    setCurrentList((prev) => reorderSiblingRecursive(prev, draggingBlockId, targetId));
    setDraggingBlockId(null);
    setDragOverBlockId(null);
    showNotice('Urutan balok dipindahkan');
  };

  const handleDragEndBlock = () => {
    setDraggingBlockId(null);
    setDragOverBlockId(null);
  };

  const handleClearCurrent = () => {
    if (isSimulating) return;
    sounds.playClick();
    setActiveContainerId(null);
    setInsertAfterId(null);
    setCurrentList([]);
  };

  const pythonInfo = useMemo(
    () =>
      viewMode === 'PYTHON'
        ? blocksToPythonWithLineMap(
            mainBlocks,
            f1Blocks,
            f2Blocks,
            level.initialVariables,
            level.initialLists
          )
        : { code: '', blockLineMap: {} as Record<string, number> },
    [viewMode, mainBlocks, f1Blocks, f2Blocks, level.initialVariables, level.initialLists]
  );
  const pythonCode = pythonInfo.code;
  const pythonBlockLineMap = pythonInfo.blockLineMap;

  useEffect(() => {
    if (viewMode === 'PYTHON' && !isEditingPython) {
      setPythonDraft(pythonCode);
    }
  }, [viewMode, pythonCode, isEditingPython]);

  const pythonParseResult = useMemo(() => {
    if (viewMode !== 'PYTHON') return null;
    return parsePythonToBlocks(pythonDraft);
  }, [viewMode, pythonDraft]);

  const parsedPythonBlockCount = pythonParseResult
    ? countTotalBlocks(
        pythonParseResult.mainBlocks,
        pythonParseResult.f1Blocks,
        pythonParseResult.f2Blocks
      )
    : 0;

  const pythonErrorLines = useMemo(() => {
    const set = new Set<number>();
    if (pythonParseResult && !pythonParseResult.ok) {
      pythonParseResult.errors.forEach((e) => set.add(e.line));
    }
    if (!isEditingPython && errorBlockId && pythonBlockLineMap[errorBlockId]) {
      set.add(pythonBlockLineMap[errorBlockId]);
    }
    return set;
  }, [pythonParseResult, isEditingPython, errorBlockId, pythonBlockLineMap]);

  const runtimeErrorPythonLine =
    !isEditingPython && errorBlockId ? pythonBlockLineMap[errorBlockId] || null : null;

  const pythonLines = useMemo(() => pythonDraft.split('\n'), [pythonDraft]);

  const handlePythonKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (isSimulating) return;
    const el = e.currentTarget;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;

    if (e.key === 'Tab') {
      e.preventDefault();
      setIsEditingPython(true);

      if (e.shiftKey) {
        const lineStart = pythonDraft.lastIndexOf('\n', start - 1) + 1;
        const lineText = pythonDraft.slice(lineStart, end);
        const linesSelected = lineText.split('\n');
        let removedFirst = 0;
        let totalRemoved = 0;
        const updatedLines = linesSelected.map((ln, idx) => {
          const match = ln.match(/^ {1,4}/);
          const cut = match ? match[0].length : 0;
          if (idx === 0) removedFirst = cut;
          totalRemoved += cut;
          return ln.slice(cut);
        });
        const nextVal =
          pythonDraft.slice(0, lineStart) + updatedLines.join('\n') + pythonDraft.slice(end);
        setPythonDraft(nextVal);
        requestAnimationFrame(() => {
          el.setSelectionRange(
            Math.max(lineStart, start - removedFirst),
            Math.max(lineStart, end - totalRemoved)
          );
        });
      } else if (start === end) {
        const nextVal = pythonDraft.slice(0, start) + '    ' + pythonDraft.slice(end);
        setPythonDraft(nextVal);
        requestAnimationFrame(() => {
          el.setSelectionRange(start + 4, start + 4);
        });
      } else {
        const lineStart = pythonDraft.lastIndexOf('\n', start - 1) + 1;
        const block = pythonDraft.slice(lineStart, end);
        const indented = block
          .split('\n')
          .map((ln) => `    ${ln}`)
          .join('\n');
        const nextVal = pythonDraft.slice(0, lineStart) + indented + pythonDraft.slice(end);
        const addedLines = block.split('\n').length;
        setPythonDraft(nextVal);
        requestAnimationFrame(() => {
          el.setSelectionRange(start + 4, end + addedLines * 4);
        });
      }
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      setIsEditingPython(true);
      const lineStart = pythonDraft.lastIndexOf('\n', start - 1) + 1;
      const beforeCursorOnLine = pythonDraft.slice(lineStart, start);
      const indentMatch = beforeCursorOnLine.match(/^ */);
      const baseIndent = indentMatch ? indentMatch[0] : '';
      const trimmed = beforeCursorOnLine.trimEnd();
      const extraIndent = trimmed.endsWith(':') ? '    ' : '';
      const insertion = `\n${baseIndent}${extraIndent}`;
      const nextVal = pythonDraft.slice(0, start) + insertion + pythonDraft.slice(end);
      setPythonDraft(nextVal);
      requestAnimationFrame(() => {
        const pos = start + insertion.length;
        el.setSelectionRange(pos, pos);
      });
    }
  };

  const handleCopyPython = () => {
    const code = viewMode === 'PYTHON' && pythonDraft ? pythonDraft : pythonCode;
    try {
      navigator.clipboard?.writeText(code)?.catch(() => {});
    } catch {}
    sounds.playClick();
    setCopiedPython(true);
    setTimeout(() => setCopiedPython(false), 2000);
  };

  const handleInsertPythonSnippet = (snippet: string) => {
    if (isSimulating) return;
    sounds.playClick();
    setIsEditingPython(true);
    const el = pythonEditorRef.current;
    if (!el) {
      setPythonDraft((prev) => `${prev}${prev.endsWith('\n') || !prev ? '' : '\n'}    ${snippet}`);
      return;
    }
    const start = el.selectionStart ?? pythonDraft.length;
    const end = el.selectionEnd ?? pythonDraft.length;
    const before = pythonDraft.slice(0, start);
    const after = pythonDraft.slice(end);
    const nextVal = `${before}${snippet}${after}`;
    setPythonDraft(nextVal);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + snippet.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleApplyPythonToBlocks = (alsoRun = false) => {
    if (!pythonParseResult || !pythonParseResult.ok || isSimulating) return;
    sounds.playStep();
    const prog = {
      main: pythonParseResult.mainBlocks,
      f1: pythonParseResult.f1Blocks,
      f2: pythonParseResult.f2Blocks,
    };
    if (alsoRun && onRunPythonProgram) {
      setIsEditingPython(false);
      onRunPythonProgram(prog);
      showNotice('Menjalankan program Python!');
      return;
    }
    if (onApplyPythonProgram) {
      onApplyPythonProgram(prog);
    } else {
      setMainBlocks(prog.main);
      setF1Blocks(prog.f1);
      setF2Blocks(prog.f2);
    }
    setIsEditingPython(false);
    showNotice('Kode Python diterapkan ke balok!');
    if (alsoRun && onRunCode) {
      onRunCode();
    }
  };

  const availablePaletteItems = useMemo<PaletteItemDef[]>(() => {
    const items: PaletteItemDef[] = [];
    const has = (t: CommandType) => level.allowedCommands.includes(t);

    if (has('MOVE_FORWARD')) {
      items.push({
        type: 'MOVE_FORWARD',
        category: 'MOTION',
        label: 'Maju 1 Petak',
        shortLabel: 'Maju',
        hint: 'Jalan 1 petak ke depan',
        title: 'Maju 1 Petak ke Depan',
        buttonClass: 'bg-blue-600 hover:bg-blue-500 border-blue-400/35 text-white',
        icon: (
          <span className="w-7 h-7 rounded-lg bg-black/25 border border-white/20 flex items-center justify-center shrink-0">
            <CommandBlockIcon type="MOVE_FORWARD" className="w-4 h-4 text-cyan-200" />
          </span>
        ),
      });
    }
    if (has('TURN_LEFT')) {
      items.push({
        type: 'TURN_LEFT',
        category: 'MOTION',
        label: 'Putar Kiri',
        shortLabel: 'Kiri',
        hint: 'Hadap kiri 90°',
        title: 'Putar Kiri 90 Derajat',
        buttonClass: 'bg-blue-600 hover:bg-blue-500 border-blue-400/35 text-white',
        icon: (
          <span className="w-7 h-7 rounded-lg bg-black/25 border border-white/20 flex items-center justify-center shrink-0">
            <CommandBlockIcon type="TURN_LEFT" className="w-4 h-4 text-cyan-200" />
          </span>
        ),
      });
    }
    if (has('TURN_RIGHT')) {
      items.push({
        type: 'TURN_RIGHT',
        category: 'MOTION',
        label: 'Putar Kanan',
        shortLabel: 'Kanan',
        hint: 'Hadap kanan 90°',
        title: 'Putar Kanan 90 Derajat',
        buttonClass: 'bg-blue-600 hover:bg-blue-500 border-blue-400/35 text-white',
        icon: (
          <span className="w-7 h-7 rounded-lg bg-black/25 border border-white/20 flex items-center justify-center shrink-0">
            <CommandBlockIcon type="TURN_RIGHT" className="w-4 h-4 text-cyan-200" />
          </span>
        ),
      });
    }
    if (has('JUMP')) {
      items.push({
        type: 'JUMP',
        category: 'MOTION',
        label: 'Lompat Tebing',
        shortLabel: 'Lompat',
        hint: 'Naik/turun tebing ±1m',
        title: 'Lompat Naik atau Turun Tebing (±1m)',
        buttonClass: 'bg-indigo-600 hover:bg-indigo-500 border-indigo-400/35 text-white',
        icon: (
          <span className="w-7 h-7 rounded-lg bg-black/25 border border-white/20 flex items-center justify-center shrink-0">
            <CommandBlockIcon type="JUMP" className="w-4 h-4 text-indigo-200" />
          </span>
        ),
      });
    }
    if (has('COLLECT')) {
      items.push({
        type: 'COLLECT',
        category: 'MOTION',
        label: 'Ambil Kristal',
        shortLabel: 'Ambil',
        hint: 'Kumpulkan kristal di ubin',
        title: 'Ambil Kristal Energi di ubin ini',
        buttonClass: 'bg-amber-600 hover:bg-amber-500 border-amber-400/35 text-white',
        icon: (
          <span className="w-7 h-7 rounded-lg bg-black/25 border border-white/20 flex items-center justify-center shrink-0">
            <CommandBlockIcon type="COLLECT" className="w-4 h-4 text-amber-200" />
          </span>
        ),
      });
    }
    if (has('TOGGLE_SWITCH')) {
      items.push({
        type: 'TOGGLE_SWITCH',
        category: 'MOTION',
        label: 'Saklar Laser',
        shortLabel: 'Saklar',
        hint: 'Buka/tutup gerbang laser',
        title: 'Nyalakan/Matikan Saklar Laser',
        buttonClass: 'bg-amber-600 hover:bg-amber-500 border-amber-400/35 text-white',
        icon: (
          <span className="w-7 h-7 rounded-lg bg-black/25 border border-white/20 flex items-center justify-center shrink-0">
            <CommandBlockIcon type="TOGGLE_SWITCH" className="w-4 h-4 text-amber-200" />
          </span>
        ),
      });
    }
    if (has('REPEAT')) {
      items.push({
        type: 'REPEAT',
        category: 'LOOP',
        label: 'Ulangi (Loop)',
        shortLabel: 'Ulangi',
        hint: 'Ulangi isi berulang kali',
        title: 'Ulangi Instruksi Berkali-kali',
        buttonClass: 'bg-purple-600 hover:bg-purple-500 border-purple-400/35 text-white',
        icon: (
          <span className="w-7 h-7 rounded-lg bg-black/25 border border-white/20 flex items-center justify-center shrink-0">
            <CommandBlockIcon type="REPEAT" className="w-4 h-4 text-purple-200" />
          </span>
        ),
      });
    }
    if (has('WHILE_VAR')) {
      items.push({
        type: 'WHILE_VAR',
        category: 'LOOP',
        alsoCategories: ['VARIABLE'],
        label: 'Selama (While)',
        shortLabel: 'Selama',
        hint: 'Ulang selama syarat benar',
        title: 'Perulangan Berdasarkan Kondisi Variabel',
        buttonClass: 'bg-purple-700 hover:bg-purple-600 border-purple-400/35 text-white',
        icon: (
          <span className="w-7 h-7 rounded-lg bg-black/25 border border-white/20 flex items-center justify-center shrink-0">
            <CommandBlockIcon type="WHILE_VAR" className="w-4 h-4 text-purple-200" />
          </span>
        ),
      });
    }
    if (has('READ_LIST')) {
      items.push({
        type: 'READ_LIST',
        category: 'VARIABLE',
        label: 'Baca List Rute',
        shortLabel: 'List',
        hint: 'Jalankan urutan dari List',
        title: 'Baca Daftar Rute dari Array List',
        buttonClass: 'bg-blue-700 hover:bg-blue-600 border-blue-400/35 text-white',
        icon: (
          <span className="w-7 h-7 rounded-lg bg-black/25 border border-white/20 flex items-center justify-center shrink-0">
            <CommandBlockIcon type="READ_LIST" className="w-4 h-4 text-cyan-200" />
          </span>
        ),
      });
    }
    if (has('SET_VAR')) {
      items.push({
        type: 'SET_VAR',
        category: 'VARIABLE',
        label: 'Atur Variabel',
        shortLabel: 'Set Var',
        hint: 'Isi angka awal variabel',
        title: 'Atur Nilai Variabel',
        buttonClass: 'bg-teal-600 hover:bg-teal-500 border-teal-400/35 text-white',
        icon: (
          <span className="w-7 h-7 rounded-lg bg-black/25 border border-white/20 flex items-center justify-center shrink-0">
            <CommandBlockIcon type="SET_VAR" className="w-4 h-4 text-teal-200" />
          </span>
        ),
      });
    }
    if (has('CHANGE_VAR')) {
      items.push({
        type: 'CHANGE_VAR',
        category: 'VARIABLE',
        label: 'Ubah Variabel',
        shortLabel: 'Ubah Var',
        hint: 'Tambah/kurangi nilai angka',
        title: 'Tambah atau Kurangi Nilai Variabel',
        buttonClass: 'bg-teal-600 hover:bg-teal-500 border-teal-400/35 text-white',
        icon: (
          <span className="w-7 h-7 rounded-lg bg-black/25 border border-white/20 flex items-center justify-center shrink-0">
            <CommandBlockIcon type="CHANGE_VAR" className="w-4 h-4 text-teal-200" />
          </span>
        ),
      });
    }
    if (has('IF_VAR')) {
      items.push({
        type: 'IF_VAR',
        category: 'LOGIC',
        alsoCategories: ['VARIABLE'],
        label: 'Jika Nilai',
        shortLabel: 'Jika Var',
        hint: 'Cabang berdasar variabel',
        title: 'Logika Percabangan Nilai Variabel',
        buttonClass: 'bg-orange-600 hover:bg-orange-500 border-orange-400/35 text-white',
        icon: (
          <span className="w-7 h-7 rounded-lg bg-black/25 border border-white/20 flex items-center justify-center shrink-0">
            <CommandBlockIcon type="IF_VAR" className="w-4 h-4 text-amber-200" />
          </span>
        ),
      });
    }
    if (has('IF_COLOR')) {
      items.push({
        type: 'IF_COLOR',
        category: 'LOGIC',
        label: 'Cek Warna',
        shortLabel: 'Warna',
        hint: 'Sensor warna ubin pijakan',
        title: 'Periksa Warna Ubin di Bawah Odibot',
        buttonClass: 'bg-orange-600 hover:bg-orange-500 border-orange-400/35 text-white',
        icon: (
          <span className="w-7 h-7 rounded-lg bg-black/25 border border-white/20 flex items-center justify-center shrink-0">
            <CommandBlockIcon type="IF_COLOR" className="w-4 h-4 text-amber-200" />
          </span>
        ),
      });
    }
    if (has('IF_OBSTACLE')) {
      items.push({
        type: 'IF_OBSTACLE',
        category: 'LOGIC',
        label: 'Jika Halangan',
        shortLabel: 'Halangan',
        hint: 'Cek jurang/tebing di depan',
        title: 'Deteksi Jurang, Tebing, atau Laser di Depan',
        buttonClass: 'bg-orange-700 hover:bg-orange-600 border-orange-400/35 text-white',
        icon: (
          <span className="w-7 h-7 rounded-lg bg-black/25 border border-white/20 flex items-center justify-center shrink-0">
            <CommandBlockIcon type="IF_OBSTACLE" className="w-4 h-4 text-amber-200" />
          </span>
        ),
      });
    }
    if (level.allowF1) {
      items.push({
        type: 'CALL_F1',
        category: 'FUNCTION',
        label: 'Panggil F1()',
        shortLabel: 'F1()',
        hint: 'Jalankan resep tab F1',
        title: 'Panggil Subrutin Fungsi F1',
        buttonClass: 'bg-emerald-600 hover:bg-emerald-500 border-emerald-400/35 text-white',
        icon: (
          <span className="w-7 h-7 rounded-lg bg-black/25 border border-white/20 flex items-center justify-center shrink-0">
            <CommandBlockIcon type="CALL_F1" className="w-4 h-4 text-emerald-200" />
          </span>
        ),
      });
    }
    if (level.allowF2) {
      items.push({
        type: 'CALL_F2',
        category: 'FUNCTION',
        label: 'Panggil F2()',
        shortLabel: 'F2()',
        hint: 'Jalankan resep tab F2',
        title: 'Panggil Subrutin Fungsi F2',
        buttonClass: 'bg-emerald-700 hover:bg-emerald-600 border-emerald-400/35 text-white',
        icon: (
          <span className="w-7 h-7 rounded-lg bg-black/25 border border-white/20 flex items-center justify-center shrink-0">
            <CommandBlockIcon type="CALL_F2" className="w-4 h-4 text-emerald-200" />
          </span>
        ),
      });
    }
    return items;
  }, [level.allowedCommands, level.allowF1, level.allowF2]);

  const showCategoryFilters = availablePaletteItems.length > 8;

  const filteredPaletteItems = useMemo(() => {
    if (!showCategoryFilters || paletteCategory === 'ALL') {
      return availablePaletteItems;
    }
    return availablePaletteItems.filter(
      (item) =>
        item.category === paletteCategory ||
        (item.alsoCategories && item.alsoCategories.includes(paletteCategory))
    );
  }, [availablePaletteItems, paletteCategory, showCategoryFilters]);

  const availableCategories = useMemo(() => {
    const cats: { id: PaletteCategory; label: string }[] = [{ id: 'ALL', label: 'Semua' }];
    const hasCat = (c: Exclude<PaletteCategory, 'ALL'>) =>
      availablePaletteItems.some((i) => i.category === c || i.alsoCategories?.includes(c));
    if (hasCat('MOTION')) cats.push({ id: 'MOTION', label: 'Gerak' });
    if (hasCat('LOOP')) cats.push({ id: 'LOOP', label: 'Loop' });
    if (hasCat('VARIABLE')) cats.push({ id: 'VARIABLE', label: 'Variabel' });
    if (hasCat('LOGIC')) cats.push({ id: 'LOGIC', label: 'Logika' });
    if (hasCat('FUNCTION')) cats.push({ id: 'FUNCTION', label: 'Fungsi' });
    return cats;
  }, [availablePaletteItems]);

  return (
    <div className="game-panel flex flex-col h-full border border-slate-700/80 rounded-xl sm:rounded-2xl overflow-hidden shadow-xl">
      {/* Row 1: Unified Header — Tabs, Run Button (Desktop), Auto-Run, Mode & Actions */}
      <div className="flex items-center justify-between px-2.5 sm:px-3 py-1.5 bg-slate-950/90 border-b border-slate-800/90 gap-2 shrink-0 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => {
              sounds.playClick();
              setActiveTab('MAIN');
            }}
            className={`px-2.5 sm:px-3 py-1.5 min-h-[34px] text-xs font-bold rounded-xl transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'MAIN'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
          >
            <span className="sm:hidden">Utama</span>
            <span className="hidden sm:inline">Program Utama</span>
            {mainBlocks.length > 0 && (
              <span className="font-mono text-[10px] opacity-80 tabular-nums">
                ({mainBlocks.length})
              </span>
            )}
          </button>

          {level.allowF1 && (
            <button
              data-feature-target="f1-tab"
              onClick={() => {
                sounds.playClick();
                setActiveTab('F1');
              }}
              className={`px-2.5 sm:px-3 py-1.5 min-h-[34px] text-xs font-bold rounded-xl transition-all flex items-center gap-1 whitespace-nowrap ${
                activeTab === 'F1'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-emerald-400 hover:text-emerald-300 hover:bg-emerald-950/40'
              }`}
            >
              <CommandBlockIcon type="CALL_F1" className="w-3.5 h-3.5" />
              <span>F1</span>
              {f1Blocks.length > 0 && (
                <span className="font-mono text-[10px] opacity-85 tabular-nums">
                  ({f1Blocks.length})
                </span>
              )}
            </button>
          )}

          {level.allowF2 && (
            <button
              data-feature-target="f2-tab"
              onClick={() => {
                sounds.playClick();
                setActiveTab('F2');
              }}
              className={`px-2.5 sm:px-3 py-1.5 min-h-[34px] text-xs font-bold rounded-xl transition-all flex items-center gap-1 whitespace-nowrap ${
                activeTab === 'F2'
                  ? 'bg-purple-600 text-white shadow-md'
                  : 'text-purple-400 hover:text-purple-300 hover:bg-purple-950/40'
              }`}
            >
              <CommandBlockIcon type="CALL_F2" className="w-3.5 h-3.5" />
              <span>F2</span>
              {f2Blocks.length > 0 && (
                <span className="font-mono text-[10px] opacity-85 tabular-nums">
                  ({f2Blocks.length})
                </span>
              )}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onRunCode && (
            <button
              onClick={onRunCode}
              className={`hidden md:inline-flex items-center gap-1.5 px-3.5 py-1.5 min-h-[34px] rounded-xl text-xs font-bold font-display transition-all active:scale-95 whitespace-nowrap cursor-pointer ${
                isSimulating
                  ? 'odibot-block-bevel bg-amber-600 hover:bg-amber-500 text-white border border-amber-400/50'
                  : 'game-btn-primary bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950'
              }`}
              title={isSimulating ? 'Hentikan Simulasi' : 'Jalankan Program (Space)'}
            >
              {isSimulating ? (
                <>
                  <Square className="w-3 h-3 fill-current" />
                  <span>Hentikan</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 fill-current" />
                  <span>Jalankan</span>
                </>
              )}
            </button>
          )}

          {onToggleAutoRun && (
            <button
              onClick={() => {
                sounds.playClick();
                onToggleAutoRun();
              }}
              className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-bold border flex items-center gap-1 whitespace-nowrap transition-colors ${
                autoRunEnabled
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/60'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
              title="Jalankan otomatis setiap kali selesai menyusun balok"
            >
              <Zap className={`w-3.5 h-3.5 ${autoRunEnabled ? 'text-amber-400 fill-amber-400' : ''}`} />
              <span className="hidden lg:inline">Auto: {autoRunEnabled ? 'Aktif' : 'Mati'}</span>
              <span className="lg:hidden">{autoRunEnabled ? 'Auto' : 'Manual'}</span>
              {autoRunCountdown !== null && autoRunCountdown !== undefined && (
                <span className="font-mono text-[10px]">({autoRunCountdown}s)</span>
              )}
            </button>
          )}

          <div className="flex items-center gap-0.5 p-0.5 bg-slate-900 border border-slate-800 rounded-xl">
            <button
              onClick={() => {
                sounds.playClick();
                setViewMode('BLOCKS');
              }}
              className={`px-2 py-1 min-h-[30px] text-xs font-semibold rounded-lg flex items-center gap-1 transition-all ${
                viewMode === 'BLOCKS'
                  ? 'bg-slate-800 text-cyan-300 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Tampilan Balok Visual Interaktif"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Balok</span>
            </button>
            <button
              onClick={() => {
                sounds.playClick();
                setViewMode('PYTHON');
              }}
              className={`px-2 py-1 min-h-[30px] text-xs font-semibold rounded-lg flex items-center gap-1 transition-all ${
                viewMode === 'PYTHON'
                  ? 'bg-slate-800 text-amber-300 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Lihat Kode Python 3"
            >
              <OdibotModeIcon name="CODE" className="w-3.5 h-3.5" />
              <span>Python</span>
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: Real-Time Star Efficiency Meter + Insertion Target Bar + Quick Clear/Starter */}
      <div className="flex items-center justify-between px-2.5 sm:px-3 py-1.5 bg-slate-950/60 border-b border-slate-800/80 text-xs shrink-0 gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="flex items-center gap-2 tabular-nums shrink-0"
            title={`Acuan Bintang — 3★: maks. ${threeStarLimit} balok · 2★: maks. ${twoStarLimit} balok`}
          >
            <div className="flex items-center gap-1 text-[11px] font-mono font-bold">
              <span
                className={
                  is3StarEligible
                    ? 'text-emerald-300'
                    : is2StarEligible
                    ? 'text-amber-300'
                    : 'text-rose-300'
                }
              >
                {totalUsedBlocks}
              </span>
              <span className="text-slate-500">/</span>
              <span className="text-slate-300">{threeStarLimit} balok</span>
            </div>

            {/* Live Efficiency Bar */}
            <div className="hidden min-[380px]:block w-16 sm:w-24 h-2 rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  is3StarEligible
                    ? 'bg-gradient-to-r from-emerald-400 to-cyan-400'
                    : is2StarEligible
                    ? 'bg-amber-400'
                    : 'bg-rose-500'
                }`}
                style={{
                  width: `${Math.min(100, Math.max(8, Math.round((totalUsedBlocks / Math.max(1, twoStarLimit)) * 100)))}%`,
                }}
              />
            </div>

            <span
              className={`text-[11px] font-bold whitespace-nowrap ${
                is3StarEligible
                  ? 'text-emerald-300'
                  : is2StarEligible
                  ? 'text-amber-300'
                  : 'text-orange-300'
              }`}
            >
              {is3StarEligible ? '3★ Optimal' : is2StarEligible ? '2★ Efisien' : '1★ Selesai'}
            </span>
          </div>

          {justAddedNotice && (
            <span className="text-[11px] text-emerald-300 font-semibold truncate">
              · {justAddedNotice}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {viewMode === 'BLOCKS' && (onUndo || onRedo) && (
            <div className="flex items-center gap-0.5 bg-slate-900 border border-slate-800 rounded-lg p-0.5">
              <button
                onClick={() => {
                  sounds.playClick();
                  onUndo?.();
                }}
                disabled={isSimulating || !canUndo}
                className="min-h-[28px] min-w-[28px] flex items-center justify-center rounded text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-35 transition-colors"
                title="Urungkan langkah terakhir (Ctrl+Z)"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => {
                  sounds.playClick();
                  onRedo?.();
                }}
                disabled={isSimulating || !canRedo}
                className="min-h-[28px] min-w-[28px] flex items-center justify-center rounded text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-35 transition-colors"
                title="Ulangi langkah yang dibatalkan (Ctrl+Y)"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {onLoadStarterCode && (
            <button
              onClick={() => {
                sounds.playClick();
                onLoadStarterCode();
              }}
              disabled={isSimulating}
              className="hidden md:inline-flex items-center gap-1 text-[11px] text-cyan-300 hover:text-cyan-200 bg-cyan-950/80 border border-cyan-800/80 px-2.5 py-1 rounded-lg transition-colors font-semibold disabled:opacity-50 whitespace-nowrap"
              title="Muat contoh susunan balok untuk level ini"
            >
              <HelpCircle className="w-3 h-3" />
              <span>Contoh Solusi</span>
            </button>
          )}

          {viewMode === 'BLOCKS' && currentList.length > 0 && (
            <button
              onClick={handleClearCurrent}
              disabled={isSimulating}
              className="flex items-center gap-1 text-[11px] text-rose-400 hover:text-rose-300 hover:bg-rose-950/40 px-2 py-1 min-h-[30px] rounded-lg transition-colors disabled:opacity-50 font-semibold whitespace-nowrap"
              title="Hapus semua balok di tab ini"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Kosongkan</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Workspace Body */}
      {viewMode === 'PYTHON' ? (
        <div className="flex-1 flex flex-col p-3 sm:p-4 overflow-hidden bg-slate-950 min-h-0">
          <div className="flex flex-wrap items-center justify-between mb-2 gap-2 shrink-0">
            <span className="text-xs text-amber-400 font-bold flex items-center gap-1.5 truncate">
              <OdibotModeIcon name="CODE" className="w-4 h-4 shrink-0" />
              <span className="truncate">Editor Python 3 Interaktif</span>
            </span>

            <div className="flex items-center gap-1.5 flex-wrap shrink-0">
              {isEditingPython && (
                <button
                  onClick={() => {
                    sounds.playClick();
                    setIsEditingPython(false);
                    setPythonDraft(pythonCode);
                  }}
                  className="flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-colors font-medium whitespace-nowrap"
                  title="Kembalikan teks Python mengikuti susunan balok"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}

              <button
                onClick={handleCopyPython}
                className="flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors font-medium whitespace-nowrap"
              >
                {copiedPython ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPython ? 'Tersalin!' : 'Salin'}</span>
              </button>

              <button
                onClick={() => handleApplyPythonToBlocks(false)}
                disabled={isSimulating || !pythonParseResult?.ok}
                className="flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs bg-cyan-950 hover:bg-cyan-900 border border-cyan-600/60 text-cyan-200 rounded-lg transition-colors font-semibold disabled:opacity-40 whitespace-nowrap"
                title="Terjemahkan kode Python di bawah menjadi Balok Visual"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Terapkan ke Balok</span>
              </button>

              {onRunCode && (
                <button
                  onClick={() => handleApplyPythonToBlocks(true)}
                  disabled={isSimulating || !pythonParseResult?.ok}
                  className="flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 rounded-lg transition-colors font-bold disabled:opacity-40 whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Jalankan Python</span>
                </button>
              )}
            </div>
          </div>

          {/* Quick Python Syntax Chips */}
          <div className="flex items-center gap-1.5 mb-2 overflow-x-auto no-scrollbar pb-0.5 shrink-0">
            {[
              'robot.maju()',
              'robot.putar_kiri()',
              'robot.putar_kanan()',
              'robot.lompat()',
              'robot.ambil_kristal()',
              'for i in range(3):',
              'if robot.sensor_ubin() == "BIRU":',
              'if not robot.sensor_depan_terhalang():',
              ...(level.allowF1 ? ['fungsi_f1()'] : []),
            ].map((snippet) => (
              <button
                key={snippet}
                type="button"
                onClick={() => handleInsertPythonSnippet(snippet)}
                disabled={isSimulating}
                className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] font-mono text-cyan-300 whitespace-nowrap shrink-0 disabled:opacity-40"
              >
                + {snippet}
              </button>
            ))}
          </div>

          <div className="flex-1 flex min-h-0 bg-slate-900 border border-slate-800 focus-within:border-cyan-500 rounded-xl overflow-hidden shadow-inner">
            {/* Synchronized Line-Number Gutter */}
            <div
              ref={pythonGutterRef}
              aria-hidden="true"
              className="w-10 py-3.5 bg-slate-950/85 border-r border-slate-800/90 font-mono text-xs leading-relaxed text-right select-none overflow-hidden shrink-0"
            >
              {pythonLines.map((_, idx) => {
                const lineNum = idx + 1;
                const isErr = pythonErrorLines.has(lineNum);
                return (
                  <div
                    key={lineNum}
                    className={`px-2 ${
                      isErr
                        ? 'bg-rose-500/25 text-rose-300 font-bold border-r-2 border-rose-400'
                        : 'text-slate-500'
                    }`}
                  >
                    {lineNum}
                  </div>
                );
              })}
            </div>

            <textarea
              ref={pythonEditorRef}
              value={pythonDraft}
              onChange={(e) => {
                setIsEditingPython(true);
                setPythonDraft(e.target.value);
              }}
              onKeyDown={handlePythonKeyDown}
              onScroll={(e) => {
                if (pythonGutterRef.current) {
                  pythonGutterRef.current.scrollTop = e.currentTarget.scrollTop;
                }
              }}
              spellCheck={false}
              disabled={isSimulating}
              className="flex-1 w-full h-full py-3.5 px-3 bg-transparent focus:outline-none font-mono text-xs text-cyan-200 leading-relaxed resize-none"
              placeholder="Tulis perintah Python di sini, misalnya:&#10;def main():&#10;    robot.maju()&#10;    robot.ambil_kristal()"
            />
          </div>

          {/* Live Validation & Synced Runtime Error Status */}
          <div className="mt-2 shrink-0 space-y-1.5">
            {runtimeErrorPythonLine && (
              <div className="px-2.5 py-1.5 rounded-xl bg-rose-950/75 border border-rose-500/50 text-[11px] text-rose-200 flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span>
                    Eksekusi berhenti pada <strong className="font-mono text-white">Baris {runtimeErrorPythonLine}</strong>.
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setViewMode('BLOCKS');
                  }}
                  className="px-2 py-0.5 rounded bg-rose-500 hover:bg-rose-400 text-white font-bold text-[10px] shrink-0"
                >
                  Lihat di Balok
                </button>
              </div>
            )}

            {pythonParseResult && !pythonParseResult.ok ? (
              <div className="p-2.5 rounded-xl bg-rose-950/70 border border-rose-500/40 text-[11px] text-rose-200 max-h-24 overflow-y-auto space-y-1">
                {pythonParseResult.errors.slice(0, 3).map((err, i) => (
                  <div key={i} className="flex items-start gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                    <span>
                      <strong className="font-mono">Baris {err.line}:</strong> {err.message}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-between text-[11px] text-slate-400 gap-2 flex-wrap">
                <span className="text-emerald-300 font-medium">
                  Sintaks valid ({parsedPythonBlockCount} balok). Gunakan Tab/Shift+Tab &amp; Enter auto-indent!
                </span>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Desktop: Side-by-side (Left Palette 5 cols + Right Sequence 7 cols)
           Mobile: Sequence on top (flex-1) + Compact Zero-Scroll Tap Dock at bottom */
        <div className="flex-1 flex flex-col-reverse sm:grid sm:grid-cols-12 min-h-0 sm:divide-x divide-slate-800/80 overflow-hidden">
          {/* PALETTE DOCK: Always reachable without scrolling between top & bottom */}
          <div className="sm:h-full sm:col-span-5 flex flex-col min-h-0 bg-slate-900/95 border-t sm:border-t-0 border-slate-700/80 overflow-hidden shrink-0 sm:shrink">
            <div className="px-2.5 py-1.5 bg-slate-950/70 border-b border-slate-800/80 flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] font-bold text-cyan-300 flex items-center gap-1.5 font-display truncate">
                <OdibotModeIcon name="SANDBOX" className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>
                  {activeContainer
                    ? 'Pilih Balok Isi Blok'
                    : insertTargetBlock
                    ? 'Pilih Balok Sisipan'
                    : 'Palet Balok Perintah'}
                </span>
              </span>

              <div className="flex items-center gap-2 shrink-0">
                <span className="hidden sm:inline text-[10px] text-slate-400 font-mono">
                  Klik = Tambah ➔
                </span>
                <button
                  onClick={() => {
                    sounds.playClick();
                    setMobilePaletteOpen((o) => !o);
                  }}
                  className="sm:hidden px-2 py-1 rounded-lg bg-slate-800 text-slate-300 text-[10px] font-bold flex items-center gap-1"
                >
                  {mobilePaletteOpen ? (
                    <>
                      <ChevronDown className="w-3 h-3" />
                      <span>Tutup</span>
                    </>
                  ) : (
                    <>
                      <ChevronUp className="w-3 h-3" />
                      <span>Buka Balok</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {mobilePaletteOpen && (
              <>
                {showCategoryFilters && (
                  <div className="px-2 py-1 bg-slate-950/40 border-b border-slate-800/60 flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
                    {availableCategories.map((cat) => (
                      <button
                        key={cat.id}
                        onClick={() => {
                          sounds.playClick();
                          setPaletteCategory(cat.id);
                        }}
                        className={`px-2 py-1 min-h-[28px] rounded-lg text-[10px] font-bold transition-all shrink-0 whitespace-nowrap ${
                          paletteCategory === cat.id
                            ? 'bg-cyan-500 text-slate-950 shadow-sm'
                            : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Compact 2/3-col grid with 1-line student tips on desktop/tablet */}
                <div className="max-h-[34dvh] sm:max-h-none sm:flex-1 p-2 overflow-y-auto grid grid-cols-2 min-[400px]:grid-cols-3 sm:grid-cols-2 gap-1.5 content-start">
                  {filteredPaletteItems.map((item) => (
                    <button
                      key={item.type}
                      onClick={() => handleAddCommand(item.type)}
                      disabled={isSimulating}
                      className={`odibot-block-bevel flex items-center gap-2 min-h-[40px] sm:min-h-[46px] px-2.5 py-1.5 text-[11px] font-bold rounded-xl border transition-all active:scale-95 disabled:opacity-50 text-left cursor-pointer ${item.buttonClass}`}
                      title={item.title}
                    >
                      {item.icon}
                      <div className="min-w-0 flex-1">
                        <div className="truncate sm:hidden">{item.shortLabel}</div>
                        <div className="truncate hidden sm:block leading-tight">{item.label}</div>
                        <div className="hidden sm:block text-[10px] font-normal text-white/75 truncate leading-tight">
                          {item.hint}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* SEQUENCE CANVAS: Susunan Kode Odibot */}
          <div className="flex-1 sm:col-span-7 flex flex-col h-full min-h-0 bg-slate-950/80 overflow-hidden">
            {/* Sequence Title & Active Target Banner */}
            <div className="px-3 py-1.5 bg-slate-900/90 border-b border-slate-800/80 flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] sm:text-xs font-bold text-emerald-300 flex items-center gap-1.5 font-display truncate">
                <ListOrdered className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">
                  {activeTab === 'F1'
                    ? `Isi Fungsi F1() · ${currentList.length} balok`
                    : activeTab === 'F2'
                    ? `Isi Fungsi F2() · ${currentList.length} balok`
                    : `Susunan Kode · ${currentList.length} balok`}
                </span>
              </span>
              {currentList.length > 0 && (
                <span className="text-[10px] text-slate-400 font-mono hidden sm:inline shrink-0">
                  Klik + untuk sisip di baris tertentu
                </span>
              )}
            </div>

            {(activeTab === 'F1' || activeTab === 'F2') && (
              <div className="mx-2.5 mt-2 px-3 py-1.5 rounded-xl bg-emerald-950/50 border border-emerald-500/40 text-[11px] text-emerald-100 leading-snug shrink-0">
                <span className="font-bold text-emerald-300">
                  Resep {activeTab}():
                </span>{' '}
                Susun perintah berulang di sini, lalu panggil dari tab{' '}
                <strong className="text-white">Program Utama</strong> dengan{' '}
                <strong className="text-emerald-300">Panggil {activeTab}()</strong>.
              </div>
            )}

            {/* Active Container Targeting Banner */}
            {activeContainer && (
              <div className="mx-2.5 mt-2 px-3 py-2 rounded-xl bg-indigo-950/90 border border-amber-400/70 flex items-center justify-between gap-2 shadow-sm shrink-0">
                <div className="text-[11px] text-indigo-100 leading-snug min-w-0">
                  <div className="truncate">
                    <span className="font-bold text-amber-300">
                      {activeContainerBranch === 'ELSE' ? '1. Mengisi Cabang ELSE:' : '1. Mengisi Isi Blok:'}
                    </span>{' '}
                    <span className="text-white font-semibold">
                      {activeContainer.type === 'REPEAT'
                        ? `Ulangi (${activeContainer.repeatCount || 3}x)`
                        : activeContainer.type === 'WHILE_VAR'
                        ? `Selama (${activeContainer.varName || 'baterai'} ${activeContainer.varOperator || '>'} ${activeContainer.varValue ?? 0})`
                        : activeContainerBranch === 'ELSE'
                        ? 'Jika Tidak (Else)'
                        : 'Kondisi Jika'}
                    </span>
                  </div>
                  <div className="text-[10px] text-amber-200/90 truncate">
                    Klik balok di palet untuk masuk ke dalam · Klik Selesai jika sudah.
                  </div>
                </div>
                <button
                  onClick={() => {
                    sounds.playClick();
                    setActiveContainerId(null);
                    setActiveContainerBranch('THEN');
                  }}
                  className="px-2.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] rounded-lg shrink-0 shadow transition-colors whitespace-nowrap"
                >
                  ✓ Selesai Isi
                </button>
              </div>
            )}

            {/* Active Insert-After Cursor Banner */}
            {!activeContainer && insertTargetBlock && (
              <div className="mx-2.5 mt-2 px-3 py-1.5 rounded-xl bg-cyan-950/80 border border-cyan-400/70 flex items-center justify-between gap-2 shadow-sm shrink-0">
                <div className="text-[11px] text-cyan-100 leading-snug flex items-center gap-1.5 min-w-0 truncate">
                  <CornerDownRight className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                  <span className="truncate">
                    Balok baru dari palet disisipkan tepat setelah blok yang ditandai.
                  </span>
                </div>
                <button
                  onClick={() => {
                    sounds.playClick();
                    setInsertAfterId(null);
                  }}
                  className="px-2 py-1 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-[11px] rounded-lg shrink-0 flex items-center gap-1 whitespace-nowrap"
                >
                  <X className="w-3 h-3" />
                  <span>Batal</span>
                </button>
              </div>
            )}

            {/* Sequence Blocks Scrollable Area */}
            <div ref={sequenceContainerRef} className="flex-1 p-2 sm:p-2.5 overflow-y-auto space-y-1.5">
              {currentList.length === 0 ? (
                <div
                  className="h-full min-h-[130px] flex flex-col items-center justify-center text-center p-5 border border-cyan-500/25 rounded-2xl text-slate-300 relative overflow-hidden"
                  style={{
                    backgroundImage:
                      'radial-gradient(circle at 50% 45%, rgba(6,182,212,0.12) 0%, rgba(15,23,42,0.55) 75%), radial-gradient(rgba(34,211,238,0.16) 1px, transparent 1px)',
                    backgroundSize: '100% 100%, 18px 18px',
                  }}
                >
                  <p className="text-xs sm:text-sm font-bold text-white mb-1 font-display tracking-tight">
                    Klik Balok di Palet untuk Mulai Menyusun
                  </p>
                  <p className="text-[11px] max-w-xs text-slate-300/90 mb-3.5 leading-relaxed">
                    Semua perintah tersedia langsung di layar untuk merangkai alur logika Odibot.
                  </p>
                  {onLoadStarterCode && (
                    <button
                      onClick={() => {
                        sounds.playClick();
                        onLoadStarterCode();
                      }}
                      className="game-btn-primary px-3.5 py-2 bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950 font-bold font-display rounded-xl text-xs transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Lightbulb className="w-3.5 h-3.5 text-slate-950 fill-current" />
                      <span>Pasang Contoh Solusi</span>
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {currentList.map((block, idx) => (
                    <React.Fragment key={block.id}>
                      <BlockCard
                        block={block}
                        index={idx}
                        total={currentList.length}
                        level={level}
                        depth={0}
                        isActive={block.id === activeExecutingBlockId}
                        isError={block.id === errorBlockId}
                        errorBlockId={errorBlockId}
                        isInsertTarget={block.id === insertAfterId}
                        isSimulating={isSimulating}
                        onDelete={handleDeleteBlock}
                        onDuplicate={handleDuplicateBlock}
                        onToggleInsertAfter={handleToggleInsertAfter}
                        onMove={handleMoveBlock}
                        onAdjustRepeat={handleAdjustRepeat}
                        onAdjustVarValue={handleAdjustVarValue}
                        onAdjustVarDelta={handleAdjustVarDelta}
                        onCycleVarName={handleCycleVarName}
                        onCycleListName={handleCycleListName}
                        onCycleVarOperator={handleCycleVarOperator}
                        onToggleColor={handleToggleColor}
                        onToggleNegate={handleToggleNegate}
                        onCycleLogicGate={handleCycleLogicGate}
                        onCycleSecondCondKind={handleCycleSecondCondKind}
                        onToggleSecondNegate={handleToggleSecondNegate}
                        onCycleSecondVarName={handleCycleSecondVarName}
                        onCycleSecondVarOperator={handleCycleSecondVarOperator}
                        onAdjustSecondVarValue={handleAdjustSecondVarValue}
                        breakpoints={breakpoints}
                        onToggleBreakpoint={onToggleBreakpoint}
                        pausedBreakpointBlockId={pausedBreakpointBlockId}
                        onAddChild={handleAddChildCommand}
                        onToggleElseBranch={handleToggleElseBranch}
                        draggingBlockId={draggingBlockId}
                        dragOverBlockId={dragOverBlockId}
                        onDragStartBlock={handleDragStartBlock}
                        onDragOverBlock={handleDragOverBlock}
                        onDropOnBlock={handleDropOnBlock}
                        onDragEndBlock={handleDragEndBlock}
                        activeExecutingBlockId={activeExecutingBlockId}
                        activeContainerId={activeContainerId}
                        activeContainerBranch={activeContainerBranch}
                        insertAfterId={insertAfterId}
                        onToggleTargetContainer={(id, branch = 'THEN') => {
                          sounds.playClick();
                          setInsertAfterId(null);
                          if (activeContainerId === id && activeContainerBranch === branch) {
                            setActiveContainerId(null);
                            setActiveContainerBranch('THEN');
                          } else {
                            setActiveContainerId(id);
                            setActiveContainerBranch(branch);
                          }
                        }}
                      />

                      {insertAfterId === block.id && (
                        <div className="flex items-center justify-between px-3 py-1.5 rounded-lg border border-dashed border-cyan-400 bg-cyan-950/60 text-[11px] text-cyan-200">
                          <span className="flex items-center gap-1.5 font-semibold">
                            <CornerDownRight className="w-3.5 h-3.5 text-cyan-300" />
                            <span>Sisipkan balok di baris ini (klik balok di palet)</span>
                          </span>
                          <button
                            onClick={() => setInsertAfterId(null)}
                            className="text-cyan-300 hover:text-white font-bold text-[10px]"
                          >
                            Tutup
                          </button>
                        </div>
                      )}
                    </React.Fragment>
                  ))}

                  {activeContainer && (
                    <button
                      onClick={() => {
                        sounds.playClick();
                        setActiveContainerId(null);
                        setActiveContainerBranch('THEN');
                      }}
                      className="w-full py-2 px-3 rounded-xl border border-dashed border-cyan-500/50 bg-cyan-950/30 hover:bg-cyan-950/60 text-cyan-300 text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                    >
                      <span>✓ Selesai Isi Blok — Tambah Balok Berikutnya di Luar</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
});

// Child Block Card component with Scratch-style aesthetics & compact container nesting
interface BlockCardProps {
  block: BlockCommand;
  index: number;
  total: number;
  level: LevelDefinition;
  depth: number;
  isActive: boolean;
  isError?: boolean;
  errorBlockId?: string | null;
  isInsertTarget: boolean;
  isSimulating: boolean;
  onDelete: (id: string) => void;
  onDuplicate: (block: BlockCommand) => void;
  onToggleInsertAfter: (id: string) => void;
  onMove: (id: string, direction: 'UP' | 'DOWN') => void;
  onAdjustRepeat: (id: string, delta: number) => void;
  onAdjustVarValue: (id: string, delta: number) => void;
  onAdjustVarDelta: (id: string, delta: number) => void;
  onCycleVarName: (id: string) => void;
  onCycleListName: (id: string) => void;
  onCycleVarOperator: (id: string) => void;
  onToggleColor: (id: string) => void;
  onToggleNegate: (id: string) => void;
  onCycleLogicGate: (id: string) => void;
  onCycleSecondCondKind: (id: string) => void;
  onToggleSecondNegate: (id: string) => void;
  onCycleSecondVarName: (id: string) => void;
  onCycleSecondVarOperator: (id: string) => void;
  onAdjustSecondVarValue: (id: string, delta: number) => void;
  breakpoints?: Set<string>;
  onToggleBreakpoint?: (id: string) => void;
  pausedBreakpointBlockId?: string | null;
  onAddChild: (parentId: string, type: CommandType, branch?: 'THEN' | 'ELSE') => void;
  onToggleElseBranch: (id: string, enable: boolean) => void;
  draggingBlockId: string | null;
  dragOverBlockId: string | null;
  onDragStartBlock: (id: string) => void;
  onDragOverBlock: (e: React.DragEvent, targetId: string) => void;
  onDropOnBlock: (e: React.DragEvent, targetId: string) => void;
  onDragEndBlock: () => void;
  activeExecutingBlockId?: string;
  activeContainerId: string | null;
  activeContainerBranch: 'THEN' | 'ELSE';
  insertAfterId: string | null;
  onToggleTargetContainer: (id: string, branch?: 'THEN' | 'ELSE') => void;
}

const CHILD_COMMAND_LABELS: { type: CommandType; shortLabel: string; title: string }[] = [
  { type: 'MOVE_FORWARD', shortLabel: '+ Maju', title: 'Tambah Maju' },
  { type: 'TURN_LEFT', shortLabel: '+ Kiri', title: 'Tambah Putar Kiri' },
  { type: 'TURN_RIGHT', shortLabel: '+ Kanan', title: 'Tambah Putar Kanan' },
  { type: 'JUMP', shortLabel: '+ Lompat', title: 'Tambah Lompat' },
  { type: 'COLLECT', shortLabel: '+ Ambil', title: 'Tambah Ambil Kristal' },
  { type: 'TOGGLE_SWITCH', shortLabel: '+ Saklar', title: 'Tambah Tekan Saklar' },
  { type: 'READ_LIST', shortLabel: '+ List', title: 'Tambah Baca List Rute' },
  { type: 'SET_VAR', shortLabel: '+ Set Var', title: 'Tambah Atur Variabel' },
  { type: 'CHANGE_VAR', shortLabel: '+ Ubah Var', title: 'Tambah Ubah Variabel' },
  { type: 'IF_COLOR', shortLabel: '+ Cek Warna', title: 'Tambah Cek Warna' },
  { type: 'IF_OBSTACLE', shortLabel: '+ Halangan', title: 'Tambah Jika Halangan' },
  { type: 'IF_VAR', shortLabel: '+ Jika Nilai', title: 'Tambah Jika Nilai' },
  { type: 'REPEAT', shortLabel: '+ Ulangi', title: 'Tambah Loop Ulangi' },
  { type: 'WHILE_VAR', shortLabel: '+ Selama', title: 'Tambah Loop Selama' },
  { type: 'CALL_F1', shortLabel: '+ F1()', title: 'Tambah Panggil F1()' },
  { type: 'CALL_F2', shortLabel: '+ F2()', title: 'Tambah Panggil F2()' },
];

const BlockCard: React.FC<BlockCardProps> = React.memo(({
  block,
  index,
  total,
  level,
  depth,
  isActive,
  isError = false,
  errorBlockId,
  isInsertTarget,
  isSimulating,
  onDelete,
  onDuplicate,
  onToggleInsertAfter,
  onMove,
  onAdjustRepeat,
  onAdjustVarValue,
  onAdjustVarDelta,
  onCycleVarName,
  onCycleListName,
  onCycleVarOperator,
  onToggleColor,
  onToggleNegate,
  onCycleLogicGate,
  onCycleSecondCondKind,
  onToggleSecondNegate,
  onCycleSecondVarName,
  onCycleSecondVarOperator,
  onAdjustSecondVarValue,
  breakpoints,
  onToggleBreakpoint,
  pausedBreakpointBlockId,
  onAddChild,
  onToggleElseBranch,
  draggingBlockId,
  dragOverBlockId,
  onDragStartBlock,
  onDragOverBlock,
  onDropOnBlock,
  onDragEndBlock,
  activeExecutingBlockId,
  activeContainerId,
  activeContainerBranch,
  insertAfterId,
  onToggleTargetContainer,
}) => {
  const [showQuickThen, setShowQuickThen] = useState(false);
  const [showQuickElse, setShowQuickElse] = useState(false);
  const hasBreakpoint = Boolean(breakpoints?.has(block.id));
  const isPausedAtBreakpoint = pausedBreakpointBlockId === block.id;

  const isLoop = block.type === 'REPEAT';
  const isWhileVar = block.type === 'WHILE_VAR';
  const isIfVar = block.type === 'IF_VAR';
  const isIfColor = block.type === 'IF_COLOR';
  const isIfObstacle = block.type === 'IF_OBSTACLE';
  const isConditional = isIfVar || isIfColor || isIfObstacle;
  const isContainer = isLoop || isWhileVar || isConditional;
  const isTargetedThen = isContainer && activeContainerId === block.id && activeContainerBranch === 'THEN';
  const isTargetedElse = isConditional && activeContainerId === block.id && activeContainerBranch === 'ELSE';
  const isTargeted = isTargetedThen || isTargetedElse;
  const hasElseBranch = isConditional && block.elseChildren !== undefined;

  let bgStyle = 'bg-blue-600 text-white';
  let label = 'Perintah';

  switch (block.type) {
    case 'MOVE_FORWARD':
      label = 'Maju 1 Langkah';
      bgStyle = 'bg-blue-600 border-blue-400/40 text-white';
      break;
    case 'TURN_LEFT':
      label = 'Putar Kiri 90°';
      bgStyle = 'bg-blue-600 border-blue-400/40 text-white';
      break;
    case 'TURN_RIGHT':
      label = 'Putar Kanan 90°';
      bgStyle = 'bg-blue-600 border-blue-400/40 text-white';
      break;
    case 'JUMP':
      label = 'Lompat (Mendaki/Turun)';
      bgStyle = 'bg-indigo-600 border-indigo-400/40 text-white';
      break;
    case 'COLLECT':
      label = 'Ambil Kristal Energi';
      bgStyle = 'bg-amber-600 border-amber-400/40 text-white';
      break;
    case 'TOGGLE_SWITCH':
      label = 'Tekan Saklar Pintu';
      bgStyle = 'bg-amber-600 border-amber-400/40 text-white';
      break;
    case 'REPEAT':
      label = `Ulangi (${block.repeatCount || 3}x)`;
      bgStyle = 'bg-purple-700 border-purple-400/40 text-white';
      break;
    case 'WHILE_VAR':
      label = `Selama (${block.varName || 'baterai'} ${block.varOperator || '>'} ${block.varValue ?? 0})`;
      bgStyle = 'bg-purple-800 border-purple-400/40 text-white';
      break;
    case 'IF_VAR': {
      const baseIfVar = `${block.varName || 'baterai'} ${block.varOperator || '>'} ${block.varValue ?? 0}`;
      if (block.logicOperator && block.secondCondition) {
        const sc = block.secondCondition;
        const scLabel =
          sc.kind === 'IS_BLUE'
            ? 'Ubin Biru'
            : sc.kind === 'IS_YELLOW'
            ? 'Ubin Kuning'
            : sc.kind === 'IS_OBSTACLE_AHEAD'
            ? 'Ada Halangan'
            : `${sc.varName || 'baterai'} ${sc.varOperator || '>'} ${sc.varValue ?? 0}`;
        label = `Jika (${baseIfVar} ${block.logicOperator} ${sc.negate ? `NOT(${scLabel})` : scLabel})`;
      } else {
        label = `Jika (${baseIfVar})`;
      }
      bgStyle = 'bg-orange-600 border-orange-400/40 text-white';
      break;
    }
    case 'READ_LIST':
      label = `Baca Daftar List: [${block.listName || 'daftar_rute'}]`;
      bgStyle = 'bg-blue-700 border-blue-400/40 text-white';
      break;
    case 'SET_VAR':
      label = `Setel Variabel ${block.varName || 'baterai'} = ${block.varValue ?? 5}`;
      bgStyle = 'bg-teal-600 border-teal-400/40 text-white';
      break;
    case 'CHANGE_VAR': {
      const deltaVal = block.varDelta ?? -1;
      const formattedDelta = deltaVal > 0 ? `+${deltaVal}` : `${deltaVal}`;
      label = `Ubah ${block.varName || 'baterai'} (${formattedDelta})`;
      bgStyle = 'bg-teal-600 border-teal-400/40 text-white';
      break;
    }
    case 'IF_COLOR': {
      const colName = block.conditionColor === 'BLUE' ? 'Biru' : 'Kuning';
      const baseColor = block.negateCondition ? `BUKAN Ubin ${colName}` : `Ubin ${colName}`;
      if (block.logicOperator && block.secondCondition) {
        const sc = block.secondCondition;
        const scLabel =
          sc.kind === 'IS_BLUE'
            ? 'Ubin Biru'
            : sc.kind === 'IS_YELLOW'
            ? 'Ubin Kuning'
            : sc.kind === 'IS_OBSTACLE_AHEAD'
            ? 'Ada Halangan'
            : `${sc.varName || 'baterai'} ${sc.varOperator || '>'} ${sc.varValue ?? 0}`;
        label = `Jika (${baseColor} ${block.logicOperator} ${sc.negate ? `NOT(${scLabel})` : scLabel})`;
      } else {
        label = block.negateCondition ? `Jika BUKAN di Ubin ${colName}` : `Jika di Ubin ${colName}`;
      }
      bgStyle = 'bg-orange-600 border-orange-400/40 text-white';
      break;
    }
    case 'IF_OBSTACLE': {
      const baseObs = block.negateCondition ? 'TIDAK Halangan' : 'Ada Halangan';
      if (block.logicOperator && block.secondCondition) {
        const sc = block.secondCondition;
        const scLabel =
          sc.kind === 'IS_BLUE'
            ? 'Ubin Biru'
            : sc.kind === 'IS_YELLOW'
            ? 'Ubin Kuning'
            : sc.kind === 'IS_OBSTACLE_AHEAD'
            ? 'Ada Halangan'
            : `${sc.varName || 'baterai'} ${sc.varOperator || '>'} ${sc.varValue ?? 0}`;
        label = `Jika (${baseObs} ${block.logicOperator} ${sc.negate ? `NOT(${scLabel})` : scLabel})`;
      } else {
        label = block.negateCondition
          ? 'Jika TIDAK Ada Halangan di Depan'
          : 'Jika Ada Halangan di Depan';
      }
      bgStyle = 'bg-orange-600 border-orange-400/40 text-white';
      break;
    }
    case 'CALL_F1':
      label = 'Panggil Fungsi F1()';
      bgStyle = 'bg-emerald-600 border-emerald-400/40 text-white';
      break;
    case 'CALL_F2':
      label = 'Panggil Fungsi F2()';
      bgStyle = 'bg-emerald-700 border-emerald-400/40 text-white';
      break;
  }

  const availableVarNames = Object.keys(level.initialVariables || {});
  const availableListNames = Object.keys(level.initialLists || {});

  const availableChildActions = CHILD_COMMAND_LABELS.filter((item) => {
    const isNestContainer =
      item.type === 'REPEAT' ||
      item.type === 'WHILE_VAR' ||
      item.type === 'IF_COLOR' ||
      item.type === 'IF_OBSTACLE' ||
      item.type === 'IF_VAR';
    if (isNestContainer && depth >= 2) return false;
    if (item.type === 'CALL_F1') return !!level.allowF1;
    if (item.type === 'CALL_F2') return !!level.allowF2;
    return level.allowedCommands.includes(item.type);
  });

  return (
    <div
      data-block-id={block.id}
      draggable={!isSimulating}
      onDragStart={(e) => {
        e.stopPropagation();
        e.dataTransfer.effectAllowed = 'move';
        onDragStartBlock(block.id);
      }}
      onDragOver={(e) => {
        e.stopPropagation();
        onDragOverBlock(e, block.id);
      }}
      onDrop={(e) => {
        e.stopPropagation();
        onDropOnBlock(e, block.id);
      }}
      onDragEnd={(e) => {
        e.stopPropagation();
        onDragEndBlock();
      }}
      className={`odibot-block-bevel relative rounded-xl border px-2.5 py-2 transition-all ${bgStyle} ${
        draggingBlockId === block.id ? 'opacity-50 scale-[0.98]' : ''
      } ${
        dragOverBlockId === block.id && draggingBlockId !== block.id
          ? 'ring-2 ring-emerald-300 translate-y-0.5'
          : ''
      } ${
        isPausedAtBreakpoint
          ? 'ring-4 ring-rose-400 shadow-rose-500/40 z-10'
          : isError && !isSimulating
          ? 'ring-4 ring-rose-500 shadow-lg shadow-rose-500/35 z-10'
          : isActive
          ? 'ring-4 ring-yellow-400 shadow-yellow-500/40 z-10'
          : isTargeted
          ? 'ring-2 ring-amber-300'
          : isInsertTarget
          ? 'ring-2 ring-cyan-300'
          : ''
      }`}
    >
      {/* Top Header of the Block */}
      <div className="flex items-center justify-between gap-1.5 flex-wrap">
        <div className="flex items-center gap-1.5 min-w-0">
          {!isSimulating && (
            <span
              className="text-white/55 hover:text-white cursor-grab active:cursor-grabbing shrink-0"
              title="Seret untuk menukar urutan balok sejajar"
            >
              <GripVertical className="w-3.5 h-3.5" />
            </span>
          )}
          {onToggleBreakpoint && (
            <button
              type="button"
              onClick={() => onToggleBreakpoint(block.id)}
              className={`w-4 h-4 rounded-full flex items-center justify-center transition-all shrink-0 ${
                hasBreakpoint
                  ? 'bg-rose-500 ring-2 ring-rose-200 shadow-sm'
                  : 'bg-black/25 hover:bg-rose-500/60 border border-white/25'
              }`}
              title={hasBreakpoint ? 'Hapus Breakpoint Debug' : 'Pasang Breakpoint (Jeda di blok ini)'}
            >
              {hasBreakpoint && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
            </button>
          )}
          <span className="w-5 h-5 rounded-full bg-black/30 flex items-center justify-center text-[10px] font-mono font-bold tabular-nums shrink-0">
            {index + 1}
          </span>
          <span className="w-5 h-5 rounded-md bg-black/25 border border-white/15 flex items-center justify-center shrink-0">
            <CommandBlockIcon type={block.type} className="w-3.5 h-3.5 text-white" />
          </span>
          <span className="text-xs font-bold truncate drop-shadow-sm">{label}</span>
          {isPausedAtBreakpoint ? (
            <span className="px-1.5 py-0.2 bg-rose-500 text-white rounded text-[9px] font-black uppercase tracking-wider shrink-0">
              Pause BP
            </span>
          ) : isError && !isSimulating ? (
            <span className="px-1.5 py-0.5 bg-rose-500 text-white rounded text-[9px] font-black uppercase tracking-wider shrink-0">
              Periksa Baris
            </span>
          ) : isActive ? (
            <span className="px-1.5 py-0.2 bg-yellow-400 text-slate-950 rounded text-[9px] font-black uppercase tracking-wider shrink-0">
              Aktif
            </span>
          ) : null}
        </div>

        {/* Action Controls: Parameters, Insert After, Duplicate, Move Up/Down, Delete */}
        <div className="flex items-center gap-0.5 shrink-0 flex-wrap">
          {isLoop && (
            <div className="flex items-center gap-0.5 bg-black/25 px-1 py-0.5 rounded-lg mr-0.5">
              <button
                onClick={() => onAdjustRepeat(block.id, -1)}
                disabled={isSimulating || (block.repeatCount || 3) <= 1}
                className="min-h-[30px] min-w-[30px] sm:min-h-0 sm:min-w-0 flex items-center justify-center hover:text-yellow-300 disabled:opacity-40 p-1 sm:p-0.5"
                title="Kurangi kali perulangan"
              >
                <Minus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
              </button>
              <span className="text-xs sm:text-[11px] font-mono font-bold px-1 tabular-nums">
                {block.repeatCount || 3}x
              </span>
              <button
                onClick={() => onAdjustRepeat(block.id, 1)}
                disabled={isSimulating || (block.repeatCount || 3) >= 12}
                className="min-h-[30px] min-w-[30px] sm:min-h-0 sm:min-w-0 flex items-center justify-center hover:text-yellow-300 disabled:opacity-40 p-1 sm:p-0.5"
                title="Tambah kali perulangan"
              >
                <Plus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
              </button>
            </div>
          )}

          {(isWhileVar || isIfVar) && (
            <div className="flex items-center gap-0.5 bg-black/25 px-1 py-0.5 rounded-lg mr-0.5">
              {availableVarNames.length > 1 && (
                <button
                  onClick={() => onCycleVarName(block.id)}
                  disabled={isSimulating}
                  className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-black/30 hover:bg-black/50 rounded text-cyan-200"
                  title="Ganti variabel yang diperiksa"
                >
                  {block.varName || availableVarNames[0]}
                </button>
              )}
              <button
                onClick={() => onCycleVarOperator(block.id)}
                disabled={isSimulating}
                className="px-1.5 py-0.5 text-[11px] font-mono font-bold bg-black/30 hover:bg-black/50 rounded text-amber-300"
                title="Ubah operator perbandingan"
              >
                {block.varOperator || '>'}
              </button>
              <button
                onClick={() => onAdjustVarValue(block.id, -1)}
                disabled={isSimulating || (typeof block.varValue === 'number' ? block.varValue : 0) <= 0}
                className="min-h-[28px] min-w-[28px] sm:min-h-0 sm:min-w-0 flex items-center justify-center hover:text-yellow-300 disabled:opacity-40 p-0.5"
                title="Kurangi nilai pembanding"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="text-[11px] font-mono font-bold px-1 tabular-nums">
                {block.varValue ?? 0}
              </span>
              <button
                onClick={() => onAdjustVarValue(block.id, 1)}
                disabled={isSimulating || (typeof block.varValue === 'number' ? block.varValue : 0) >= 20}
                className="min-h-[28px] min-w-[28px] sm:min-h-0 sm:min-w-0 flex items-center justify-center hover:text-yellow-300 disabled:opacity-40 p-0.5"
                title="Tambah nilai pembanding"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          )}

          {block.type === 'SET_VAR' && (
            <div className="flex items-center gap-0.5 bg-black/25 px-1 py-0.5 rounded-lg mr-0.5">
              {availableVarNames.length > 1 && (
                <button
                  onClick={() => onCycleVarName(block.id)}
                  disabled={isSimulating}
                  className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-black/30 hover:bg-black/50 rounded text-cyan-200"
                  title="Ganti nama variabel"
                >
                  {block.varName || availableVarNames[0]}
                </button>
              )}
              <button
                onClick={() => onAdjustVarValue(block.id, -1)}
                disabled={isSimulating || (typeof block.varValue === 'number' ? block.varValue : 5) <= 0}
                className="min-h-[28px] min-w-[28px] sm:min-h-0 sm:min-w-0 flex items-center justify-center hover:text-yellow-300 disabled:opacity-40 p-0.5"
                title="Kurangi nilai awal variabel"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="text-[11px] font-mono font-bold px-1 tabular-nums">
                ={typeof block.varValue === 'number' ? block.varValue : 5}
              </span>
              <button
                onClick={() => onAdjustVarValue(block.id, 1)}
                disabled={isSimulating || (typeof block.varValue === 'number' ? block.varValue : 5) >= 20}
                className="min-h-[28px] min-w-[28px] sm:min-h-0 sm:min-w-0 flex items-center justify-center hover:text-yellow-300 disabled:opacity-40 p-0.5"
                title="Tambah nilai awal variabel"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          )}

          {block.type === 'CHANGE_VAR' && (
            <div className="flex items-center gap-0.5 bg-black/25 px-1 py-0.5 rounded-lg mr-0.5">
              {availableVarNames.length > 1 && (
                <button
                  onClick={() => onCycleVarName(block.id)}
                  disabled={isSimulating}
                  className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-black/30 hover:bg-black/50 rounded text-cyan-200"
                  title="Ganti variabel yang diubah"
                >
                  {block.varName || availableVarNames[0]}
                </button>
              )}
              <button
                onClick={() => onAdjustVarDelta(block.id, -1)}
                disabled={isSimulating || (typeof block.varDelta === 'number' ? block.varDelta : -1) <= -10}
                className="min-h-[28px] min-w-[28px] sm:min-h-0 sm:min-w-0 flex items-center justify-center hover:text-yellow-300 disabled:opacity-40 p-0.5"
                title="Kurangi nilai perubahan variabel"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="text-[11px] font-mono font-bold px-1 tabular-nums">
                {(block.varDelta ?? -1) > 0 ? `+${block.varDelta}` : block.varDelta ?? -1}
              </span>
              <button
                onClick={() => onAdjustVarDelta(block.id, 1)}
                disabled={isSimulating || (typeof block.varDelta === 'number' ? block.varDelta : -1) >= 10}
                className="min-h-[28px] min-w-[28px] sm:min-h-0 sm:min-w-0 flex items-center justify-center hover:text-yellow-300 disabled:opacity-40 p-0.5"
                title="Tambah nilai perubahan variabel"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          )}

          {block.type === 'READ_LIST' && availableListNames.length > 1 && (
            <button
              onClick={() => onCycleListName(block.id)}
              disabled={isSimulating}
              className="text-[10px] font-mono font-bold px-2 py-1 bg-black/30 hover:bg-black/50 rounded-lg mr-0.5 text-cyan-200 transition-colors"
              title="Pilih daftar list yang dibaca"
            >
              [{block.listName || availableListNames[0]}]
            </button>
          )}

          {isIfColor && (
            <button
              onClick={() => onToggleColor(block.id)}
              disabled={isSimulating}
              className="text-[11px] sm:text-[10px] font-bold px-2 py-1 bg-black/30 rounded-lg mr-0.5 hover:bg-black/50 transition-colors"
            >
              {block.conditionColor === 'BLUE' ? 'Ubin Biru' : 'Ubin Kuning'}
            </button>
          )}

          {(isIfColor || isIfObstacle) && (
            <button
              onClick={() => onToggleNegate(block.id)}
              disabled={isSimulating}
              className={`text-[10px] font-bold px-2 py-1 rounded-lg mr-0.5 transition-colors ${
                block.negateCondition
                  ? 'bg-rose-900/90 text-rose-100 border border-rose-300/60'
                  : 'bg-black/30 text-white/90 hover:bg-black/50'
              }`}
              title="Aktifkan/Matikan logika NOT (Bukan / !=)"
            >
              {block.negateCondition ? 'NOT (!=)' : 'NOT'}
            </button>
          )}

          {isConditional && (
            <>
              <button
                onClick={() => onCycleLogicGate(block.id)}
                disabled={isSimulating}
                className={`text-[10px] font-bold px-2 py-1 rounded-lg mr-0.5 transition-colors ${
                  block.logicOperator
                    ? 'bg-fuchsia-800/90 text-fuchsia-100 border border-fuchsia-300/60'
                    : 'bg-black/30 text-white/90 hover:bg-black/50'
                }`}
                title="Gabungkan dua syarat dengan gerbang logika AND / OR"
              >
                {block.logicOperator || '+ AND/OR'}
              </button>
              {block.logicOperator && block.secondCondition && (
                <>
                  <button
                    onClick={() => onCycleSecondCondKind(block.id)}
                    disabled={isSimulating}
                    className="text-[10px] font-bold px-2 py-1 bg-black/35 hover:bg-black/55 rounded-lg mr-0.5 text-cyan-200 transition-colors"
                    title="Ganti kondisi kedua pada gerbang AND/OR"
                  >
                    {block.secondCondition.kind === 'IS_BLUE'
                      ? 'Ubin Biru'
                      : block.secondCondition.kind === 'IS_YELLOW'
                      ? 'Ubin Kuning'
                      : block.secondCondition.kind === 'IS_OBSTACLE_AHEAD'
                      ? 'Halangan'
                      : 'Variabel'}
                  </button>
                  {block.secondCondition.kind === 'VAR' && (
                    <div className="flex items-center gap-0.5 bg-black/30 px-1 py-0.5 rounded-lg mr-0.5">
                      {availableVarNames.length > 1 && (
                        <button
                          onClick={() => onCycleSecondVarName(block.id)}
                          disabled={isSimulating}
                          className="px-1 py-0.5 text-[10px] font-mono font-bold bg-black/30 hover:bg-black/50 rounded text-cyan-200"
                          title="Ganti variabel kondisi kedua"
                        >
                          {block.secondCondition.varName || availableVarNames[0]}
                        </button>
                      )}
                      <button
                        onClick={() => onCycleSecondVarOperator(block.id)}
                        disabled={isSimulating}
                        className="px-1 py-0.5 text-[10px] font-mono font-bold bg-black/30 hover:bg-black/50 rounded text-amber-300"
                        title="Ubah operator kondisi kedua"
                      >
                        {block.secondCondition.varOperator || '>'}
                      </button>
                      <button
                        onClick={() => onAdjustSecondVarValue(block.id, -1)}
                        disabled={
                          isSimulating ||
                          (typeof block.secondCondition.varValue === 'number'
                            ? block.secondCondition.varValue
                            : 0) <= 0
                        }
                        className="p-0.5 hover:text-yellow-300 disabled:opacity-40"
                        title="Kurangi nilai kondisi kedua"
                      >
                        <Minus className="w-2.5 h-2.5" />
                      </button>
                      <span className="text-[10px] font-mono font-bold px-0.5 tabular-nums">
                        {block.secondCondition.varValue ?? 0}
                      </span>
                      <button
                        onClick={() => onAdjustSecondVarValue(block.id, 1)}
                        disabled={
                          isSimulating ||
                          (typeof block.secondCondition.varValue === 'number'
                            ? block.secondCondition.varValue
                            : 0) >= 20
                        }
                        className="p-0.5 hover:text-yellow-300 disabled:opacity-40"
                        title="Tambah nilai kondisi kedua"
                      >
                        <Plus className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  )}
                  <button
                    onClick={() => onToggleSecondNegate(block.id)}
                    disabled={isSimulating}
                    className={`text-[10px] font-bold px-1.5 py-1 rounded-lg mr-0.5 transition-colors ${
                      block.secondCondition.negate
                        ? 'bg-rose-900/90 text-rose-100 border border-rose-300/60'
                        : 'bg-black/30 text-white/80 hover:bg-black/50'
                    }`}
                    title="Negasi (NOT) untuk kondisi kedua"
                  >
                    {block.secondCondition.negate ? 'NOT2' : '!2'}
                  </button>
                </>
              )}
            </>
          )}

          {isConditional && !hasElseBranch && (
            <button
              onClick={() => onToggleElseBranch(block.id, true)}
              disabled={isSimulating}
              className="text-[10px] font-bold px-2 py-1 bg-amber-300 text-slate-950 hover:bg-amber-200 rounded-lg mr-0.5 transition-colors"
              title="Tambahkan cabang Jika Tidak (Else)"
            >
              + Else
            </button>
          )}

          <button
            onClick={() => onToggleInsertAfter(block.id)}
            disabled={isSimulating}
            className={`min-h-[30px] min-w-[30px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-1 rounded-lg transition-colors disabled:opacity-30 ${
              isInsertTarget
                ? 'bg-cyan-400 text-slate-950'
                : 'hover:bg-black/25'
            }`}
            title="Sisipkan balok baru tepat setelah baris ini"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => onDuplicate(block)}
            disabled={isSimulating}
            className="min-h-[30px] min-w-[30px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-1 hover:bg-black/25 rounded-lg disabled:opacity-30"
            title="Duplikat balok ini"
          >
            <Copy className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
          </button>

          <button
            onClick={() => onMove(block.id, 'UP')}
            disabled={isSimulating || index === 0}
            className="min-h-[30px] min-w-[30px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-1 hover:bg-black/25 rounded-lg disabled:opacity-30"
            title="Geser ke Atas"
          >
            <ChevronUp className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
          <button
            onClick={() => onMove(block.id, 'DOWN')}
            disabled={isSimulating || index === total - 1}
            className="min-h-[30px] min-w-[30px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-1 hover:bg-black/25 rounded-lg disabled:opacity-30"
            title="Geser ke Bawah"
          >
            <ChevronDown className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
          <button
            onClick={() => onDelete(block.id)}
            disabled={isSimulating}
            className="min-h-[30px] min-w-[30px] sm:min-h-0 sm:min-w-0 flex items-center justify-center p-1 hover:bg-rose-600 rounded-lg transition-colors disabled:opacity-30"
            title="Hapus Balok"
          >
            <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
        </div>
      </div>

      {/* Compact Nested Body for Containers (Repeat / While / If THEN branch) */}
      {isContainer && (
        <div className="mt-2 ml-2 space-y-1.5 bg-black/25 border border-white/20 p-2 rounded-lg">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-semibold text-white/95">
              {isConditional ? 'JIKA Benar (Then):' : 'Di dalam loop:'}
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => onToggleTargetContainer(block.id, 'THEN')}
                disabled={isSimulating}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                  isTargetedThen
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                {isTargetedThen ? '✓ Sedang Diisi dari Palet' : '+ Isi dari Palet'}
              </button>
              <button
                onClick={() => {
                  sounds.playClick();
                  setShowQuickThen((s) => !s);
                }}
                disabled={isSimulating}
                className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-black/25 hover:bg-black/40 text-white/90"
                title="Tampilkan tombol tambah cepat di dalam blok ini"
              >
                {showQuickThen ? 'Tutup +Cepat' : '+ Cepat'}
              </button>
            </div>
          </div>

          {showQuickThen && (
            <div className="flex items-center gap-1 flex-wrap pt-0.5">
              {availableChildActions.map((act) => (
                <button
                  key={act.type}
                  onClick={() => onAddChild(block.id, act.type, 'THEN')}
                  disabled={isSimulating}
                  className="inline-flex items-center gap-1 px-2 py-1 bg-white/20 hover:bg-white/35 border border-white/25 active:scale-95 rounded text-[10px] font-bold transition-colors disabled:opacity-40"
                  title={act.title}
                >
                  <CommandBlockIcon type={act.type} className="w-3 h-3 shrink-0" />
                  <span>{act.shortLabel}</span>
                </button>
              ))}
            </div>
          )}

          {block.children && block.children.length > 0 ? (
            <div className="space-y-1.5">
              {block.children.map((child, cIdx) => (
                <React.Fragment key={child.id}>
                  <BlockCard
                    block={child}
                    index={cIdx}
                    total={block.children?.length || 0}
                    level={level}
                    depth={depth + 1}
                    isActive={child.id === activeExecutingBlockId}
                    isError={child.id === errorBlockId}
                    errorBlockId={errorBlockId}
                    isInsertTarget={child.id === insertAfterId}
                    isSimulating={isSimulating}
                    onDelete={onDelete}
                    onDuplicate={onDuplicate}
                    onToggleInsertAfter={onToggleInsertAfter}
                    onMove={onMove}
                    onAdjustRepeat={onAdjustRepeat}
                    onAdjustVarValue={onAdjustVarValue}
                    onAdjustVarDelta={onAdjustVarDelta}
                    onCycleVarName={onCycleVarName}
                    onCycleListName={onCycleListName}
                    onCycleVarOperator={onCycleVarOperator}
                    onToggleColor={onToggleColor}
                    onToggleNegate={onToggleNegate}
                    onCycleLogicGate={onCycleLogicGate}
                    onCycleSecondCondKind={onCycleSecondCondKind}
                    onToggleSecondNegate={onToggleSecondNegate}
                    onCycleSecondVarName={onCycleSecondVarName}
                    onCycleSecondVarOperator={onCycleSecondVarOperator}
                    onAdjustSecondVarValue={onAdjustSecondVarValue}
                    breakpoints={breakpoints}
                    onToggleBreakpoint={onToggleBreakpoint}
                    pausedBreakpointBlockId={pausedBreakpointBlockId}
                    onAddChild={onAddChild}
                    onToggleElseBranch={onToggleElseBranch}
                    draggingBlockId={draggingBlockId}
                    dragOverBlockId={dragOverBlockId}
                    onDragStartBlock={onDragStartBlock}
                    onDragOverBlock={onDragOverBlock}
                    onDropOnBlock={onDropOnBlock}
                    onDragEndBlock={onDragEndBlock}
                    activeExecutingBlockId={activeExecutingBlockId}
                    activeContainerId={activeContainerId}
                    activeContainerBranch={activeContainerBranch}
                    insertAfterId={insertAfterId}
                    onToggleTargetContainer={onToggleTargetContainer}
                  />
                  {insertAfterId === child.id && (
                    <div className="flex items-center justify-between px-2.5 py-1 rounded border border-dashed border-cyan-400 bg-cyan-950/70 text-[10px] text-cyan-200">
                      <span>Sisipkan balok di sini (klik balok di palet)</span>
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>
          ) : (
            <div className="text-[11px] text-amber-200 font-medium py-1 px-2 rounded bg-amber-500/15 border border-amber-400/30">
              {isConditional ? 'Cabang Jika kosong' : 'Loop masih kosong'} — klik <strong>+ Isi dari Palet</strong> lalu pilih perintah di palet.
            </div>
          )}
        </div>
      )}

      {/* Compact Nested ELSE Branch for Conditionals (If-Else) */}
      {hasElseBranch && (
        <div className="mt-2 ml-2 space-y-1.5 bg-slate-950/50 border border-amber-300/50 p-2 rounded-lg">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-bold text-amber-200">JIKA TIDAK (Else):</span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => onToggleTargetContainer(block.id, 'ELSE')}
                disabled={isSimulating}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                  isTargetedElse
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                {isTargetedElse ? '✓ Isi Else Aktif' : '+ Isi Else dari Palet'}
              </button>
              <button
                onClick={() => {
                  sounds.playClick();
                  setShowQuickElse((s) => !s);
                }}
                disabled={isSimulating}
                className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-black/30 hover:bg-black/50 text-amber-100"
              >
                {showQuickElse ? 'Tutup +Cepat' : '+ Cepat'}
              </button>
              <button
                onClick={() => onToggleElseBranch(block.id, false)}
                disabled={isSimulating}
                className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-rose-500/25 hover:bg-rose-500/45 text-rose-200 transition-colors"
                title="Hapus cabang Else"
              >
                Hapus Else
              </button>
            </div>
          </div>

          {showQuickElse && (
            <div className="flex items-center gap-1 flex-wrap pt-0.5">
              {availableChildActions.map((act) => (
                <button
                  key={`else-${act.type}`}
                  onClick={() => onAddChild(block.id, act.type, 'ELSE')}
                  disabled={isSimulating}
                  className="inline-flex items-center gap-1 px-2 py-1 bg-amber-400/20 hover:bg-amber-400/35 border border-amber-300/30 active:scale-95 rounded text-[10px] font-bold text-amber-100 transition-colors disabled:opacity-40"
                  title={`${act.title} ke cabang Else`}
                >
                  <CommandBlockIcon type={act.type} className="w-3 h-3 shrink-0" />
                  <span>{act.shortLabel}</span>
                </button>
              ))}
            </div>
          )}

          {block.elseChildren && block.elseChildren.length > 0 ? (
            <div className="space-y-1.5">
              {block.elseChildren.map((child, cIdx) => (
                <React.Fragment key={child.id}>
                  <BlockCard
                    block={child}
                    index={cIdx}
                    total={block.elseChildren?.length || 0}
                    level={level}
                    depth={depth + 1}
                    isActive={child.id === activeExecutingBlockId}
                    isError={child.id === errorBlockId}
                    errorBlockId={errorBlockId}
                    isInsertTarget={child.id === insertAfterId}
                    isSimulating={isSimulating}
                    onDelete={onDelete}
                    onDuplicate={onDuplicate}
                    onToggleInsertAfter={onToggleInsertAfter}
                    onMove={onMove}
                    onAdjustRepeat={onAdjustRepeat}
                    onAdjustVarValue={onAdjustVarValue}
                    onAdjustVarDelta={onAdjustVarDelta}
                    onCycleVarName={onCycleVarName}
                    onCycleListName={onCycleListName}
                    onCycleVarOperator={onCycleVarOperator}
                    onToggleColor={onToggleColor}
                    onToggleNegate={onToggleNegate}
                    onCycleLogicGate={onCycleLogicGate}
                    onCycleSecondCondKind={onCycleSecondCondKind}
                    onToggleSecondNegate={onToggleSecondNegate}
                    onCycleSecondVarName={onCycleSecondVarName}
                    onCycleSecondVarOperator={onCycleSecondVarOperator}
                    onAdjustSecondVarValue={onAdjustSecondVarValue}
                    breakpoints={breakpoints}
                    onToggleBreakpoint={onToggleBreakpoint}
                    pausedBreakpointBlockId={pausedBreakpointBlockId}
                    onAddChild={onAddChild}
                    onToggleElseBranch={onToggleElseBranch}
                    draggingBlockId={draggingBlockId}
                    dragOverBlockId={dragOverBlockId}
                    onDragStartBlock={onDragStartBlock}
                    onDragOverBlock={onDragOverBlock}
                    onDropOnBlock={onDropOnBlock}
                    onDragEndBlock={onDragEndBlock}
                    activeExecutingBlockId={activeExecutingBlockId}
                    activeContainerId={activeContainerId}
                    activeContainerBranch={activeContainerBranch}
                    insertAfterId={insertAfterId}
                    onToggleTargetContainer={onToggleTargetContainer}
                  />
                  {insertAfterId === child.id && (
                    <div className="flex items-center justify-between px-2.5 py-1 rounded border border-dashed border-cyan-400 bg-cyan-950/70 text-[10px] text-cyan-200">
                      <span>Sisipkan balok di sini (klik balok di palet)</span>
                    </div>
                  )}
                </React.Fragment>
              ))}
            </div>
          ) : (
            <div className="text-[11px] text-amber-200 font-medium py-1 px-2 rounded bg-amber-500/15 border border-amber-400/30">
              Cabang Else kosong — isi perintah alternatif saat kondisi bernilai Salah!
            </div>
          )}
        </div>
      )}
    </div>
  );
});
