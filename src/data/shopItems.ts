import { EquippedShopItems, ShopItemCategory, ShopItemId, UserProgress } from '../types/game';

export interface RobotShopItem {
  id: ShopItemId;
  category: ShopItemCategory;
  starCost: number;
  nameId: string;
  nameEn: string;
  descId: string;
  descEn: string;
  accentColor: string;
  secondaryColor: string;
  rarity: 'RARE' | 'EPIC' | 'LEGEND';
}

export const SHOP_ITEM_IDS: readonly ShopItemId[] = [
  'HEAD_PROPELLER_CAP',
  'HEAD_NEKO_TECH',
  'HEAD_WIZARD_HAT',
  'HEAD_CROWN_GOLD',
  'HEAD_MECHA_HORNS',
  'HEAD_HALO_QUANTUM',
  'TRAIL_RAINBOW',
  'TRAIL_HEART_BUBBLES',
  'TRAIL_PLASMA',
  'TRAIL_HYPER_WINGS',
  'AURA_GALAXY',
  'PET_MINI_CAT',
  'PET_STARBOT',
  'SHIELD_PRISM',
] as const;

export const SHOP_CATEGORY_LABELS: Record<
  ShopItemCategory,
  { id: string; en: string; slotKey: keyof EquippedShopItems }
> = {
  HEADGEAR: {
    id: 'Aksesori Kepala',
    en: 'Headgear',
    slotKey: 'headgear',
  },
  JETPACK_TRAIL: {
    id: 'Sayap & Jejak',
    en: 'Wings & Trails',
    slotKey: 'trail',
  },
  COMPANION: {
    id: 'Pendamping & Aura',
    en: 'Pets & Auras',
    slotKey: 'companion',
  },
};

export const ROBOT_SHOP_ITEMS: RobotShopItem[] = [
  {
    id: 'HEAD_PROPELLER_CAP',
    category: 'HEADGEAR',
    starCost: 3,
    nameId: 'Topi Baling-Baling Ceria',
    nameEn: 'Sunny Propeller Cap',
    descId: 'Topi warna-warni menggemaskan lengkap dengan baling-baling mini yang berputar kencang saat melaju!',
    descEn: 'Cheerful rainbow toy beanie topped with a spinning golden propeller blade!',
    accentColor: '#FACC15',
    secondaryColor: '#38BDF8',
    rarity: 'RARE',
  },
  {
    id: 'HEAD_NEKO_TECH',
    category: 'HEADGEAR',
    starCost: 4,
    nameId: 'Telinga Holo-Neko',
    nameEn: 'Holo-Neko Cyber Ears',
    descId: 'Sepasang telinga kucing holografik neon merah muda yang lucu dan menyala selaras dengan helm Odibot.',
    descEn: 'Neon holographic cyber cat ears with glowing pink LED panels on Odibot helmet.',
    accentColor: '#F472B6',
    secondaryColor: '#22D3EE',
    rarity: 'RARE',
  },
  {
    id: 'HEAD_WIZARD_HAT',
    category: 'HEADGEAR',
    starCost: 5,
    nameId: 'Topi Penyihir Bintang',
    nameEn: 'Starry Wizard Hat',
    descId: 'Topi penyihir mungil biru nila berhias pita emas dan bintang berkilau untuk ahli logika sejati.',
    descEn: 'Cute indigo wizard hat trimmed with golden ribbon and a twinkling star tip.',
    accentColor: '#6366F1',
    secondaryColor: '#FDE047',
    rarity: 'EPIC',
  },
  {
    id: 'HEAD_CROWN_GOLD',
    category: 'HEADGEAR',
    starCost: 6,
    nameId: 'Mahkota Bintang Emas',
    nameEn: 'Golden Star Crown',
    descId: 'Mahkota juara berlapis emas hangat dengan permata sian di puncak kepala.',
    descEn: 'Cosmic gold champion crown topped with a sparkling cyan gem.',
    accentColor: '#FBBF24',
    secondaryColor: '#38BDF8',
    rarity: 'EPIC',
  },
  {
    id: 'HEAD_MECHA_HORNS',
    category: 'HEADGEAR',
    starCost: 8,
    nameId: 'Tanduk Mecha Apex',
    nameEn: 'Apex Mecha V-Horns',
    descId: 'Tanduk cyber merah menyala ala robot pahlawan super dengan permata inti biru.',
    descEn: 'Heroic crimson mecha V-crest horns with glowing golden edge accents.',
    accentColor: '#EF4444',
    secondaryColor: '#FBBF24',
    rarity: 'EPIC',
  },
  {
    id: 'HEAD_HALO_QUANTUM',
    category: 'HEADGEAR',
    starCost: 12,
    nameId: 'Halo Kuantum Orbit',
    nameEn: 'Quantum Orbit Halo',
    descId: 'Cincin cahaya kuantum yang melayang lembut di atas kepala dengan nodus bintang berputar.',
    descEn: 'Floating quantum energy halo orbiting steadily above Odibot with luminous nodes.',
    accentColor: '#A855F7',
    secondaryColor: '#38BDF8',
    rarity: 'LEGEND',
  },
  {
    id: 'TRAIL_RAINBOW',
    category: 'JETPACK_TRAIL',
    starCost: 3,
    nameId: 'Jejak Bintang Pelangi',
    nameEn: 'Rainbow Star Trail',
    descId: 'Setiap langkah dan lompatan Odibot meninggalkan pita pelangi penuh warna di arena.',
    descEn: 'Every step and leap leaves a vibrant rainbow energy ribbon across tiles.',
    accentColor: '#F472B6',
    secondaryColor: '#34D399',
    rarity: 'RARE',
  },
  {
    id: 'TRAIL_HEART_BUBBLES',
    category: 'JETPACK_TRAIL',
    starCost: 4,
    nameId: 'Jejak Gelembung Hati',
    nameEn: 'Sweet Bubble Trail',
    descId: 'Gelembung pastel merah muda dan percikan hati imut melayang ceria di belakang langkah Odibot.',
    descEn: 'Pastel pink bubbles and cute sparkles float cheerily behind Odibot footsteps.',
    accentColor: '#FB7185',
    secondaryColor: '#F9A8D4',
    rarity: 'RARE',
  },
  {
    id: 'TRAIL_PLASMA',
    category: 'JETPACK_TRAIL',
    starCost: 6,
    nameId: 'Api Plasma Sian',
    nameEn: 'Cyan Plasma Thruster',
    descId: 'Jetpack kembar menyemburkan api plasma biru super terang dan percikan kilat saat melaju.',
    descEn: 'Twin jetpack nozzles unleash supercharged blue plasma flames and electric sparks.',
    accentColor: '#38BDF8',
    secondaryColor: '#E0F2FE',
    rarity: 'EPIC',
  },
  {
    id: 'TRAIL_HYPER_WINGS',
    category: 'JETPACK_TRAIL',
    starCost: 10,
    nameId: 'Sayap Roket Hiper',
    nameEn: 'Hyper Aero Wings',
    descId: 'Sepasang sayap mekanik bertenaga jet membentang dari punggung Odibot untuk aksi keren!',
    descEn: 'Articulated mecha thruster wings mounted cleanly to Odibot backplate.',
    accentColor: '#22D3EE',
    secondaryColor: '#F59E0B',
    rarity: 'LEGEND',
  },
  {
    id: 'AURA_GALAXY',
    category: 'COMPANION',
    starCost: 7,
    nameId: 'Aura Cincin Galaksi',
    nameEn: 'Galaxy Orbit Aura',
    descId: 'Cincin nebula kosmik bercahaya mengitari Odibot dengan partikel bintang mini.',
    descEn: 'Luminous cosmic nebula rings rotating smoothly around Odibot in the arena.',
    accentColor: '#818CF8',
    secondaryColor: '#22D3EE',
    rarity: 'EPIC',
  },
  {
    id: 'PET_MINI_CAT',
    category: 'COMPANION',
    starCost: 9,
    nameId: 'Kucing Mini Holo-Mochi',
    nameEn: 'Mochi Mini Robo-Kitty',
    descId: 'Anak kucing robot pastel super imut dengan wajah :3 melayang menemani di sisi Odibot!',
    descEn: 'A tiny pastel robo-kitten with an adorable :3 face floating beside Odibot!',
    accentColor: '#F472B6',
    secondaryColor: '#DDD6FE',
    rarity: 'EPIC',
  },
  {
    id: 'PET_STARBOT',
    category: 'COMPANION',
    starCost: 11,
    nameId: 'Mini-Drone Starbot',
    nameEn: 'Starbot Mini-Drone',
    descId: 'Drone pembantu mini bermata ceria ikut melayang di sebelah bahu Odibot sepanjang misi!',
    descEn: 'An adorable hovering mini-drone companion flies beside Odibot on every mission!',
    accentColor: '#FDE047',
    secondaryColor: '#38BDF8',
    rarity: 'LEGEND',
  },
  {
    id: 'SHIELD_PRISM',
    category: 'COMPANION',
    starCost: 15,
    nameId: 'Perisai Kristal Prisma',
    nameEn: 'Prism Crystal Shield',
    descId: 'Pelindung hologram berlian segi delapan bercahaya melindungi Odibot dengan gaya legendaris.',
    descEn: 'Rotating faceted holographic prism energy barrier surrounding Odibot.',
    accentColor: '#2DD4BF',
    secondaryColor: '#A855F7',
    rarity: 'LEGEND',
  },
];

export function isValidShopItemId(value: unknown): value is ShopItemId {
  return typeof value === 'string' && (SHOP_ITEM_IDS as readonly string[]).includes(value);
}

export function getShopItemById(id?: ShopItemId | string): RobotShopItem | undefined {
  if (!id) return undefined;
  return ROBOT_SHOP_ITEMS.find((item) => item.id === id);
}

export function getTotalStarsFromProgress(progress: UserProgress): number {
  const missionStars = Object.values(progress.completedLevels || {}).reduce(
    (acc, lvl) => acc + Math.max(0, Math.min(3, lvl?.stars || 0)),
    0
  );
  const questBonusStars = Math.max(0, Math.min(150, progress.stats?.bonusStars || 0));
  return missionStars + questBonusStars;
}

export function getAvailableStars(totalStars: number, spentStars = 0): number {
  const safeTotal = Math.max(0, Math.round(totalStars || 0));
  const safeSpent = Math.max(0, Math.round(spentStars || 0));
  return Math.max(0, safeTotal - safeSpent);
}

export function sanitizeEquippedItems(raw?: unknown): EquippedShopItems {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const out: EquippedShopItems = {};

  const headgear = getShopItemById(typeof obj.headgear === 'string' ? obj.headgear : undefined);
  if (headgear && headgear.category === 'HEADGEAR') out.headgear = headgear.id;

  const trail = getShopItemById(typeof obj.trail === 'string' ? obj.trail : undefined);
  if (trail && trail.category === 'JETPACK_TRAIL') out.trail = trail.id;

  const companion = getShopItemById(typeof obj.companion === 'string' ? obj.companion : undefined);
  if (companion && companion.category === 'COMPANION') out.companion = companion.id;

  return out;
}
