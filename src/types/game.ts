export type Direction = 'NORTH' | 'EAST' | 'SOUTH' | 'WEST';

export type TileType = 
  | 'EMPTY' 
  | 'PATH' 
  | 'ELEVATED' 
  | 'GOAL' 
  | 'SWITCH' 
  | 'HAZARD' 
  | 'COLOR_BLUE' 
  | 'COLOR_YELLOW'
  | 'PORTAL'
  | 'CHARGER';

export type SurpriseEventKind =
  | 'BRIDGE_SPAWN'
  | 'DISABLE_LASERS'
  | 'ENERGY_SURGE'
  | 'SHORTCUT_PORTAL';

export interface TileSurprise {
  id: string;
  kind: SurpriseEventKind;
  title: string;
  message: string;
  triggered?: boolean;
  hidden?: boolean;
  targetCoords?: { x: number; y: number }[];
  portalDest?: { x: number; y: number };
  energyBonus?: number;
}

export interface TileData {
  type: TileType;
  height: number; // 0 = base, 1 = elevated, 2 = high
  hasCrystal?: boolean;
  hasCrate?: boolean; // Pushable crate on top of tile; can fill EMPTY gap or press SWITCH
  isSwitchActive?: boolean;
  isHazardActive?: boolean;
  isChargerUsed?: boolean;
  portalPairId?: number; // 1 or 2 for portal pairs
  portalTarget?: { x: number; y: number }; // Target portal coordinates
  switchTargetCoords?: { x: number; y: number }[]; // Coordinates affected by this switch
  surprise?: TileSurprise;
}

export type CommandType =
  | 'MOVE_FORWARD'
  | 'TURN_LEFT'
  | 'TURN_RIGHT'
  | 'JUMP'
  | 'COLLECT'
  | 'TOGGLE_SWITCH'
  | 'REPEAT'
  | 'WHILE_VAR'
  | 'SET_VAR'
  | 'CHANGE_VAR'
  | 'IF_VAR'
  | 'READ_LIST'
  | 'IF_COLOR'
  | 'IF_OBSTACLE'
  | 'CALL_F1'
  | 'CALL_F2';

export interface CompoundCondition {
  kind: 'IS_BLUE' | 'IS_YELLOW' | 'IS_OBSTACLE_AHEAD' | 'VAR';
  negate?: boolean;
  varName?: string;
  varOperator?: '>' | '<' | '==' | '>=';
  varValue?: number;
}

export interface BlockCommand {
  id: string;
  type: CommandType;
  repeatCount?: number; // 2, 3, 4, 5, 6
  conditionColor?: 'BLUE' | 'YELLOW';
  conditionType?: 'IS_BLUE' | 'IS_YELLOW' | 'IS_OBSTACLE_AHEAD';
  varName?: string; // e.g. 'baterai', 'kunci', 'langkah'
  varValue?: number | string; // e.g. 5, 1
  varDelta?: number; // e.g. +1, -1
  varOperator?: '>' | '<' | '==' | '>='; // e.g. 'baterai > 0'
  listName?: string; // e.g. 'daftar_rute', 'kunci_pintu'
  negateCondition?: boolean; // Optional NOT gate on IF_COLOR / IF_OBSTACLE
  logicOperator?: 'AND' | 'OR'; // Optional compound logic gate on IF_COLOR / IF_OBSTACLE / IF_VAR
  secondCondition?: CompoundCondition; // Second condition evaluated with logicOperator
  children?: BlockCommand[]; // Nested inside repeat, while, if
  elseChildren?: BlockCommand[]; // Else branch inside if-else blocks
}

export interface SandboxSavedMap {
  id: string;
  name: string;
  gridSize: number;
  startPos: { x: number; y: number };
  startDir: Direction;
  tiles: TileData[][];
  maxBlocksFor3Stars: number;
  updatedAt: string;
}

export interface ClassAssignmentPackage {
  id: string;
  className: string;
  teacherName: string;
  schoolName?: string;
  fase: 'FASE_C' | 'FASE_D' | 'FASE_E';
  title: string;
  levelIds: string[];
  createdAt: string;
}

export interface LiveClassroomRoom {
  roomCode: string;
  teacherUid: string;
  teacherName: string;
  className: string;
  schoolName: string;
  title: string;
  fase: 'FASE_C' | 'FASE_D' | 'FASE_E';
  levelIds: string[];
  status: 'ACTIVE' | 'CLOSED';
  createdAt?: string;
  updatedAt?: string;
}

export interface LiveClassroomStudent {
  studentUid: string;
  roomCode: string;
  teacherUid: string;
  studentName: string;
  completedCount: number;
  totalAssigned: number;
  totalStars: number;
  quizScoreAvg: number;
  currentLevelId: string;
  completedLevelIds: string[];
  updatedAt?: string;
}

export interface CommunityLevelFlatTile {
  x: number;
  y: number;
  type: TileType;
  height: number;
  hasCrystal?: boolean;
  hasCrate?: boolean;
  portalPairId?: number;
  portalTarget?: { x: number; y: number };
  switchTargetCoords?: { x: number; y: number }[];
}

export interface CommunityLevelRecord {
  id: string;
  authorUid: string;
  authorName: string;
  title: string;
  difficulty: 'MUDAH' | 'SEDANG' | 'SULIT';
  fase: 'FASE_C' | 'FASE_D' | 'FASE_E';
  gridSize: number;
  startPos: { x: number; y: number };
  startDir: Direction;
  maxBlocksFor3Stars: number;
  tilesFlat: CommunityLevelFlatTile[];
  likesCount: number;
  playsCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export type EducationStage = 'SD' | 'SMP' | 'SMA';
export type DifficultyLevel = 'MUDAH' | 'SEDANG' | 'SULIT' | 'MASTER';
export type RobotSkinId =
  | 'CYAN'
  | 'NEON_VOLT'
  | 'CYBER_PINK'
  | 'EMERALD'
  | 'GOLDEN'
  | 'NEKO_MOCHI'
  | 'DINO_CUB'
  | 'COSMIC_BUNNY';
export type RobotShapeVariant =
  | 'AERO_POD'
  | 'PULSE_AUDIO'
  | 'HOLODRONE_JET'
  | 'ORBITAL_SAT'
  | 'QUANTUM_PRIME'
  | 'NEKO_BOT'
  | 'DINO_MECHA'
  | 'GALAXY_BUNNY';

export type ShopItemCategory = 'HEADGEAR' | 'JETPACK_TRAIL' | 'COMPANION';

export type ShopItemId =
  | 'HEAD_NEKO_TECH'
  | 'HEAD_PROPELLER_CAP'
  | 'HEAD_WIZARD_HAT'
  | 'HEAD_CROWN_GOLD'
  | 'HEAD_MECHA_HORNS'
  | 'HEAD_HALO_QUANTUM'
  | 'TRAIL_RAINBOW'
  | 'TRAIL_HEART_BUBBLES'
  | 'TRAIL_PLASMA'
  | 'TRAIL_HYPER_WINGS'
  | 'AURA_GALAXY'
  | 'PET_MINI_CAT'
  | 'PET_STARBOT'
  | 'SHIELD_PRISM';

export interface EquippedShopItems {
  headgear?: ShopItemId;
  trail?: ShopItemId;
  companion?: ShopItemId;
}

export interface LevelDefinition {
  id: string;
  zoneId: string;
  zoneName: string;
  levelNumber: number;
  difficulty?: DifficultyLevel;
  title: string;
  subtitle: string;
  storyIntro: string;
  conceptTitle: string;
  conceptExplanation: string;
  realWorldCS?: string; // Real-world Computer Science application (e.g. NASA Mars Rover, Game Engines)
  hint: string;
  gridWidth: number;
  gridHeight: number;
  tiles: TileData[][];
  startPos: { x: number; y: number };
  startDir: Direction;
  maxBlocksFor3Stars: number;
  allowedCommands: CommandType[];
  allowF1?: boolean;
  allowF2?: boolean;
  initialVariables?: Record<string, number>;
  initialLists?: Record<string, string[]>;
  starterBlocks?: {
    main: BlockCommand[];
    f1?: BlockCommand[];
    f2?: BlockCommand[];
  };
  isDebuggingChallenge?: boolean;
  buggySolution?: {
    main: BlockCommand[];
    f1?: BlockCommand[];
    f2?: BlockCommand[];
  };
  debugExplanation?: string;
}

export interface ZoneDefinition {
  id: string;
  title: string;
  description: string;
  color: string;
  iconName: string;
  levelIds: string[];
}

export interface ExecutionStep {
  blockId: string;
  scope: 'MAIN' | 'F1' | 'F2';
  action: CommandType;
  robotState: {
    x: number;
    y: number;
    height: number;
    dir: Direction;
  };
  tileStateChanges?: {
    x: number;
    y: number;
    type?: TileType;
    height?: number;
    hasCrystal?: boolean;
    hasCrate?: boolean;
    isSwitchActive?: boolean;
    isHazardActive?: boolean;
    isChargerUsed?: boolean;
    portalPairId?: number;
    portalTarget?: { x: number; y: number };
    surpriseTriggered?: boolean;
  }[];
  surpriseTriggered?: {
    id: string;
    kind: SurpriseEventKind;
    title: string;
    message: string;
    x: number;
    y: number;
    affectedCoords?: { x: number; y: number }[];
  };
  tilesSnapshot?: TileData[][];
  crystalsCollected: number;
  variablesSnapshot?: Record<string, number>;
  listsSnapshot?: Record<string, string[]>;
  status: 'SUCCESS' | 'BLOCKED' | 'FALLEN' | 'ZAPPED' | 'NOTHING_TO_COLLECT' | 'OUT_OF_ENERGY';
  message?: string;
  traceLog?: string; // Terminal execution line
}

export interface QuizScoreRecord {
  score: number;
  total: number;
  bestPercent: number;
  completedAt: string;
}

export interface UserProgress {
  completedLevels: Record<string, { stars: number; bestBlockCount: number }>;
  completedBonusLevels?: Record<string, boolean>;
  currentLevelId: string;
  unlockedZones: string[];
  userProfile?: {
    uid?: string;
    email: string;
    displayName: string;
    avatarUrl?: string;
    lastSynced?: string;
  };
  customSkin?: RobotSkinId;
  spentStars?: number;
  unlockedShopItems?: ShopItemId[];
  equippedItems?: EquippedShopItems;
  unlockedBadges?: Record<string, string>; // badgeId -> ISO timestamp unlocked
  quizScores?: Record<string, QuizScoreRecord>; // quizId -> best quiz result
  joinedRoomCode?: string;
  stats?: {
    fastDebugSolves?: number;
    totalPerfectRuns?: number;
    fastestMissionMs?: number;
    fastestLevelTitle?: string;
    bonusXp?: number;
    bonusStars?: number;
    bonusObjectivesCleared?: number;
    winStreak?: number;
    bestWinStreak?: number;
    firstTrySolves?: number;
  };
}

export type LeaderboardSortMode = 'BADGES' | 'SPEED';

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  skinId: RobotSkinId;
  badgeCount: number;
  fastestMissionMs: number;
  fastestLevelTitle: string;
  completedMissions: number;
  totalStars: number;
  updatedAt?: string;
}

export type LiveQuizStatus = 'LOBBY' | 'QUESTION' | 'REVEAL' | 'PODIUM';

export interface LiveQuizQuestionItem {
  id: string;
  prompt: string;
  codeSnippet?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LiveQuizLeaderboardEntry {
  uid: string;
  displayName: string;
  skinId: RobotSkinId;
  score: number;
  streak: number;
  correctCount: number;
}

export interface LiveQuizSession {
  pin: string;
  hostUid: string;
  hostName: string;
  title: string;
  quizPackId: string;
  status: LiveQuizStatus;
  currentQuestionIndex: number;
  timeLimitSec: number;
  questions: LiveQuizQuestionItem[];
  answerCounts: number[];
  leaderboardTop: LiveQuizLeaderboardEntry[];
  createdAt?: string;
  updatedAt?: string;
  updatedAtMs?: number;
}

export interface LiveQuizParticipant {
  uid: string;
  pin: string;
  hostUid: string;
  displayName: string;
  skinId: RobotSkinId;
  score: number;
  streak: number;
  correctCount: number;
  lastAnsweredIndex: number;
  lastAnswerChoice: number;
  lastPointsEarned: number;
  joinedAt?: string;
  updatedAt?: string;
}

