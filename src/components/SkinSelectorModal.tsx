import React, { useEffect, useMemo, useState } from 'react';
import {
  EquippedShopItems,
  RobotSkinId,
  ShopItemCategory,
  ShopItemId,
} from '../types/game';
import { ROBOT_SKINS, RobotSkinOption } from '../data/skins';
import {
  ROBOT_SHOP_ITEMS,
  SHOP_CATEGORY_LABELS,
  getAvailableStars,
  getShopItemById,
} from '../data/shopItems';
import { OdibotMascot, OdibotMood } from './OdibotMascot';
import { Odibot3DPreview } from './Odibot3DPreview';
import { sounds } from '../utils/audio';
import { UiLanguage } from '../utils/settings';
import {
  X,
  Check,
  Lock,
  Sparkles,
  Star,
  ShoppingBag,
  Crown,
  Rocket,
  Heart,
  Smile,
  AlertCircle,
  Moon,
  Trophy,
  HelpCircle,
  Bot,
  RotateCcw,
  Box,
} from 'lucide-react';

export { ROBOT_SKINS };
export type { RobotSkinOption };

interface SkinSelectorModalProps {
  currentSkin: RobotSkinId;
  totalStars: number;
  spentStars?: number;
  unlockedShopItems?: ShopItemId[];
  equippedItems?: EquippedShopItems;
  uiLanguage?: UiLanguage;
  onSelectSkin: (skinId: RobotSkinId) => void;
  onPurchaseShopItem: (itemId: ShopItemId) => void;
  onToggleEquipShopItem: (itemId: ShopItemId) => void;
  onClose: () => void;
}

type GarageTab = 'SKINS' | 'SHOP';
type CategoryFilter = 'ALL' | ShopItemCategory;

export const SkinSelectorModal: React.FC<SkinSelectorModalProps> = ({
  currentSkin,
  totalStars,
  spentStars = 0,
  unlockedShopItems = [],
  equippedItems = {},
  uiLanguage = 'id',
  onSelectSkin,
  onPurchaseShopItem,
  onToggleEquipShopItem,
  onClose,
}) => {
  const isEn = uiLanguage === 'en';
  const availableStars = getAvailableStars(totalStars, spentStars);

  const [activeTab, setActiveTab] = useState<GarageTab>('SKINS');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
  const [previewSkinId, setPreviewSkinId] = useState<RobotSkinId>(currentSkin);
  const [previewShopItemId, setPreviewShopItemId] = useState<ShopItemId | null>(null);
  const [stageMood, setStageMood] = useState<OdibotMood>('happy');
  const [justPurchasedId, setJustPurchasedId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<'3D' | '2D'>('3D');
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    if (!justPurchasedId) return;
    const timer = window.setTimeout(() => setJustPurchasedId(null), 1600);
    return () => window.clearTimeout(timer);
  }, [justPurchasedId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const previewSkin = useMemo(
    () => ROBOT_SKINS.find((s) => s.id === previewSkinId) || ROBOT_SKINS[0],
    [previewSkinId]
  );

  const activeEquippedSkin = useMemo(
    () => ROBOT_SKINS.find((s) => s.id === currentSkin) || ROBOT_SKINS[0],
    [currentSkin]
  );

  const isPreviewSkinUnlocked = totalStars >= previewSkin.requiredStars;
  const isPreviewSkinEquipped = currentSkin === previewSkin.id;

  const previewShopItem = useMemo(
    () => (previewShopItemId ? getShopItemById(previewShopItemId) : undefined),
    [previewShopItemId]
  );

  // Merge currently equipped loadout with the item being tried on the left stage
  const spotlightEquipped: EquippedShopItems = useMemo(() => {
    const base: EquippedShopItems = { ...equippedItems };
    if (previewShopItem) {
      const slotKey = SHOP_CATEGORY_LABELS[previewShopItem.category].slotKey;
      base[slotKey] = previewShopItem.id;
    }
    return base;
  }, [equippedItems, previewShopItem]);

  const filteredShopItems = useMemo(
    () =>
      categoryFilter === 'ALL'
        ? ROBOT_SHOP_ITEMS
        : ROBOT_SHOP_ITEMS.filter((it) => it.category === categoryFilter),
    [categoryFilter]
  );

  const ownedShopCount = unlockedShopItems.length;
  const unlockedSkinCount = ROBOT_SKINS.filter((s) => totalStars >= s.requiredStars).length;

  const categoryIcon = (cat: ShopItemCategory) => {
    if (cat === 'HEADGEAR') return <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />;
    if (cat === 'JETPACK_TRAIL') return <Rocket className="w-3.5 h-3.5 text-sky-300 shrink-0" />;
    return <Heart className="w-3.5 h-3.5 text-pink-300 shrink-0" />;
  };

  const rarityText = (rarity: 'RARE' | 'EPIC' | 'LEGEND') => {
    if (rarity === 'LEGEND') return { text: isEn ? 'Legend' : 'Legenda', cls: 'text-amber-300' };
    if (rarity === 'EPIC') return { text: isEn ? 'Epic' : 'Epik', cls: 'text-fuchsia-300' };
    return { text: isEn ? 'Cute Rare' : 'Lucu Langka', cls: 'text-cyan-300' };
  };

  const handlePoseTest = (mood: OdibotMood) => {
    setStageMood(mood);
    if (mood === 'idle') sounds.playRobotGreet();
    else if (mood === 'happy' || mood === 'celebrating') sounds.playRobotCheer();
    else if (mood === 'excited') sounds.playAllStarsComplete();
    else if (mood === 'shocked') sounds.playRobotOops();
    else if (mood === 'moving' || mood === 'jumping') sounds.playJump();
    else if (mood === 'thinking') sounds.playThink();
    else sounds.playClick();
  };

  const handleBuyItem = (itemId: ShopItemId) => {
    sounds.playAllStarsComplete();
    setPreviewShopItemId(itemId);
    setStageMood('celebrating');
    setJustPurchasedId(itemId);
    onPurchaseShopItem(itemId);
  };

  const handleEquipOrToggleItem = (itemId: ShopItemId) => {
    sounds.playRobotCheer();
    setPreviewShopItemId(itemId);
    setStageMood('excited');
    onToggleEquipShopItem(itemId);
  };

  const handleSelectSkinCard = (skin: RobotSkinOption) => {
    const isUnlocked = totalStars >= skin.requiredStars;
    setPreviewSkinId(skin.id);
    setPreviewShopItemId(null);
    if (isUnlocked) {
      sounds.playRobotGreet();
      setStageMood('happy');
      onSelectSkin(skin.id);
    } else {
      sounds.playClick();
      setStageMood('happy');
    }
  };

  const poseButtons: { id: OdibotMood; label: string; icon: React.ReactNode }[] = [
    { id: 'happy', label: isEn ? 'Happy' : 'Senang', icon: <Smile className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'excited', label: isEn ? 'Excited' : 'Semangat', icon: <Sparkles className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'shocked', label: isEn ? 'Shocked' : 'Kaget', icon: <AlertCircle className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'sleepy', label: isEn ? 'Sleepy' : 'Ngantuk', icon: <Moon className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'idle', label: isEn ? 'Normal' : 'Normal', icon: <Bot className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'moving', label: isEn ? 'Fly' : 'Terbang', icon: <Rocket className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'celebrating', label: isEn ? 'Cheer' : 'Rayakan', icon: <Trophy className="w-3.5 h-3.5 shrink-0" /> },
    { id: 'thinking', label: isEn ? 'Curious' : 'Bingung', icon: <HelpCircle className="w-3.5 h-3.5 shrink-0" /> },
  ];

  const renderPrimaryInspectionAction = () => {
    if (activeTab === 'SHOP' && previewShopItem) {
      const isOwned = unlockedShopItems.includes(previewShopItem.id);
      const slotKey = SHOP_CATEGORY_LABELS[previewShopItem.category].slotKey;
      const isEquipped = equippedItems[slotKey] === previewShopItem.id;
      const canAfford = availableStars >= previewShopItem.starCost;
      const rInfo = rarityText(previewShopItem.rarity);

      return (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-xs font-semibold">
            <span className="text-sky-300">
              {isEn
                ? SHOP_CATEGORY_LABELS[previewShopItem.category].en
                : SHOP_CATEGORY_LABELS[previewShopItem.category].id}
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className={rInfo.cls}>{rInfo.text}</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-amber-300 font-bold tabular-nums">
              {previewShopItem.starCost} ⭐
            </span>
          </div>

          <div className="text-center">
            <h3 className="text-base sm:text-lg font-extrabold font-display text-white leading-tight">
              {isEn ? previewShopItem.nameEn : previewShopItem.nameId}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed mt-1 line-clamp-2">
              {isEn ? previewShopItem.descEn : previewShopItem.descId}
            </p>
          </div>

          <div className="flex items-center justify-center gap-2 pt-0.5">
            {isOwned ? (
              <button
                type="button"
                onClick={() => handleEquipOrToggleItem(previewShopItem.id)}
                className={`min-h-[44px] flex-1 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold font-display transition-all active:scale-95 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
                  isEquipped
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50 hover:bg-emerald-500/30'
                    : 'game-btn-primary bg-gradient-to-r from-cyan-400 to-sky-400 hover:from-cyan-300 hover:to-sky-300 text-slate-950'
                }`}
              >
                {isEquipped ? (
                  <>
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{isEn ? 'Equipped (Remove)' : 'Terpasang (Lepas)'}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>{isEn ? 'Equip Item' : 'Pasang Aksesori'}</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                disabled={!canAfford}
                onClick={() => {
                  if (!canAfford) return;
                  handleBuyItem(previewShopItem.id);
                }}
                className={`min-h-[44px] flex-1 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold font-display transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
                  canAfford
                    ? 'game-btn-primary bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 hover:from-amber-300 hover:to-yellow-200 text-slate-950 cursor-pointer active:scale-95'
                    : 'bg-slate-800/90 text-slate-400 border border-slate-700 cursor-not-allowed'
                }`}
              >
                {canAfford ? (
                  <>
                    <Star className="w-4 h-4 fill-slate-950 shrink-0" />
                    <span>
                      {isEn
                        ? `Exchange for ${previewShopItem.starCost}★`
                        : `Tukar ${previewShopItem.starCost} Bintang`}
                    </span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>
                      {isEn
                        ? `Need ${previewShopItem.starCost - availableStars}★ more`
                        : `Kurang ${previewShopItem.starCost - availableStars} Bintang`}
                    </span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                setPreviewShopItemId(null);
              }}
              aria-label={isEn ? 'Reset item preview' : 'Reset pratinjau item'}
              title={isEn ? 'Reset item preview' : 'Tampilkan setelan aktif'}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 cursor-pointer shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-xs font-semibold">
          <span className="text-sky-300">{previewSkin.personalityTag}</span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span className="text-slate-300">{previewSkin.theme}</span>
        </div>

        <div className="text-center">
          <h3 className="text-base sm:text-lg font-extrabold font-display text-white leading-tight">
            {previewSkin.name}
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed mt-1 line-clamp-2">
            {previewSkin.description}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          {isPreviewSkinUnlocked ? (
            <button
              type="button"
              onClick={() => {
                sounds.playRobotCheer();
                setStageMood('celebrating');
                onSelectSkin(previewSkin.id);
              }}
              className={`min-h-[44px] flex-1 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold font-display transition-all active:scale-95 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
                isPreviewSkinEquipped
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50'
                  : 'game-btn-primary bg-gradient-to-r from-cyan-400 to-sky-400 hover:from-cyan-300 hover:to-sky-300 text-slate-950'
              }`}
            >
              {isPreviewSkinEquipped ? (
                <>
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{isEn ? 'Active Character' : 'Karakter Aktif'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>{isEn ? 'Use This Form' : 'Pakai Karakter Ini'}</span>
                </>
              )}
            </button>
          ) : (
            <div className="min-h-[44px] flex-1 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-400/35 text-amber-200 text-xs font-bold flex items-center justify-center gap-2 text-center">
              <Lock className="w-4 h-4 shrink-0 text-amber-300" />
              <span>
                {isEn
                  ? `Earn ${previewSkin.requiredStars}★ total to unlock`
                  : `Kumpulkan ${previewSkin.requiredStars}★ total untuk membuka`}
              </span>
            </div>
          )}

          {/* Color Palette Swatches */}
          <div className="flex items-center gap-1 px-2.5 min-h-[44px] rounded-xl bg-slate-900/90 border border-slate-800 shrink-0">
            <span
              className="w-3.5 h-3.5 rounded-full border border-white/30"
              style={{ backgroundColor: previewSkin.shellLightColor }}
              title={isEn ? 'Highlight' : 'Kilau'}
            />
            <span
              className="w-3.5 h-3.5 rounded-full border border-white/30"
              style={{ backgroundColor: previewSkin.primaryColor }}
              title={isEn ? 'Main Body' : 'Bodi Utama'}
            />
            <span
              className="w-3.5 h-3.5 rounded-full border border-white/30"
              style={{ backgroundColor: previewSkin.secondaryColor }}
              title={isEn ? 'Trim' : 'Aksen Bodi'}
            />
            <span
              className="w-3.5 h-3.5 rounded-full border border-white/30"
              style={{ backgroundColor: previewSkin.accentColor }}
              title={isEn ? 'Glow' : 'Cahaya'}
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Butik Kostum Odibot"
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/90 backdrop-blur-md animate-in fade-in duration-150"
    >
      <div className="game-panel relative w-full max-w-5xl max-h-[94dvh] border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden flex flex-col bg-slate-950">
        {/* Top Studio Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-800/90 bg-gradient-to-r from-slate-950 via-slate-900/95 to-slate-950 gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base sm:text-xl font-extrabold font-display text-white truncate tracking-tight">
              {isEn ? 'Odibot Cute Boutique & Star Shop' : 'Butik Kostum Imut & Toko Bintang Odibot'}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-300 mt-0.5">
              <span className="text-amber-300 font-bold tabular-nums flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-amber-300 text-amber-300 shrink-0" />
                {isEn
                  ? `Swap Balance: ${availableStars} Stars`
                  : `Saldo Tukar: ${availableStars} Bintang`}
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="tabular-nums text-slate-400">
                {isEn
                  ? `Total Collected: ${totalStars} Stars`
                  : `Total Terkumpul: ${totalStars} Bintang`}
              </span>
              <span className="hidden sm:inline text-slate-600" aria-hidden="true">·</span>
              <span className="hidden sm:inline tabular-nums text-cyan-300 font-semibold">
                {isEn
                  ? `${unlockedSkinCount}/${ROBOT_SKINS.length} Forms · ${ownedShopCount}/${ROBOT_SHOP_ITEMS.length} Items`
                  : `${unlockedSkinCount}/${ROBOT_SKINS.length} Karakter · ${ownedShopCount}/${ROBOT_SHOP_ITEMS.length} Item`}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onClose();
            }}
            aria-label={isEn ? 'Close costume boutique' : 'Tutup butik kostum'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/80 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main 2-Column Split Dressing Studio */}
        <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT STAGE: Interactive Toybox Turntable & Active Loadout */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-800/90 bg-slate-950/90 p-4 sm:p-5 flex flex-col justify-between gap-4 lg:overflow-y-auto">
            {/* Turntable Display */}
            <div
              className="relative rounded-2xl border border-sky-400/25 p-4 flex flex-col items-center justify-center overflow-hidden"
              style={{
                background: `radial-gradient(circle at 50% 36%, ${previewSkin.glowColor.replace(
                  /0\.\d+\)/,
                  '0.28)'
                )}, linear-gradient(180deg, rgba(14, 116, 144, 0.22) 0%, rgba(12, 24, 54, 0.94) 72%, rgba(9, 15, 34, 0.98) 100%)`,
              }}
            >
              {/* Soft celebratory flash when buying an item */}
              {justPurchasedId && (
                <div className="mb-2 text-xs font-extrabold font-display text-amber-300 flex items-center gap-1.5 animate-bounce">
                  <Sparkles className="w-4 h-4 text-amber-300" />
                  <span>
                    {isEn ? 'Yay! New gear unlocked!' : 'Hore! Item baru berhasil ditukar!'}
                  </span>
                </div>
              )}

              {/* 3D / 2D Interactive View Switch */}
              <div className="w-full flex items-center justify-between gap-2 mb-1">
                <span className="text-[10px] font-mono text-sky-200/80">
                  {previewMode === '3D' && !webglUnavailable
                    ? isEn
                      ? 'Drag to rotate 360°'
                      : 'Geser untuk putar 360°'
                    : isEn
                    ? '2D Illustration'
                    : 'Ilustrasi 2D'}
                </span>
                {!webglUnavailable && (
                  <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-950/90 border border-slate-700/80">
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setPreviewMode('3D');
                      }}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                        previewMode === '3D'
                          ? 'bg-cyan-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Box className="w-3 h-3" />
                      <span>3D</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playClick();
                        setPreviewMode('2D');
                      }}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                        previewMode === '2D'
                          ? 'bg-cyan-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      2D
                    </button>
                  </div>
                )}
              </div>

              {/* Mascot + Pedestal */}
              {previewMode === '3D' && !webglUnavailable ? (
                <div className="w-full h-48 sm:h-52 relative">
                  <Odibot3DPreview
                    skinId={previewSkin.id}
                    equippedItems={spotlightEquipped}
                    mood={stageMood}
                    onWebglUnavailable={() => setWebglUnavailable(true)}
                  />
                </div>
              ) : (
                <div className="relative flex flex-col items-center pt-1 pb-2">
                  <OdibotMascot
                    size="xl"
                    skinId={previewSkin.id}
                    equippedItems={spotlightEquipped}
                    mood={stageMood}
                    animated={true}
                    className="relative z-10 drop-shadow-2xl"
                  />
                  {/* 3D Toybox Turntable Disc */}
                  <div
                    className="-mt-2 w-44 sm:w-48 h-7 rounded-[100%] border-2 transition-all duration-300"
                    style={{
                      borderColor: previewSkin.accentColor,
                      background: `radial-gradient(ellipse at center, ${previewSkin.glowColor.replace(
                        /0\.\d+\)/,
                        '0.48)'
                      )}, rgba(12, 24, 54, 0.9) 74%)`,
                      boxShadow: `0 6px 26px ${previewSkin.glowColor}`,
                    }}
                    aria-hidden="true"
                  />
                </div>
              )}

              {/* 8-Expression & Pose Tester Grid */}
              <div className="w-full mt-3 pt-3 border-t border-slate-700/70">
                <div className="text-[11px] font-semibold text-sky-200/85 text-center mb-2">
                  {isEn ? 'Test 3D Expressions & Poses' : 'Uji 8 Ekspresi & Pose 3D Odibot'}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {poseButtons.map((pose) => {
                    const isActive = stageMood === pose.id;
                    return (
                      <button
                        key={pose.id}
                        type="button"
                        onClick={() => handlePoseTest(pose.id)}
                        className={`min-h-[38px] px-1.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'bg-cyan-400/25 text-cyan-100 border border-cyan-300/70 shadow-sm'
                            : 'bg-slate-900/90 text-slate-300 border border-slate-700/80 hover:border-sky-400/60 hover:text-white'
                        }`}
                      >
                        {pose.icon}
                        <span>{pose.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Primary Character / Selected Item Details + Action */}
            <div className="rounded-2xl bg-slate-900/75 border border-slate-800/90 p-3.5 sm:p-4">
              {renderPrimaryInspectionAction()}
            </div>

            {/* 4-Slot Active Loadout Dock */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 px-0.5">
                <span>{isEn ? 'Current Loadout' : 'Setelan Terpasang Saat Ini'}</span>
                <span className="text-slate-500">
                  {isEn ? '4 Slots' : '4 Slot'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {/* Slot 1: Active Robot Form */}
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setActiveTab('SKINS');
                    setPreviewSkinId(activeEquippedSkin.id);
                    setPreviewShopItemId(null);
                  }}
                  className="p-2.5 rounded-xl bg-slate-900/85 hover:bg-slate-800/90 border border-slate-800 hover:border-cyan-400/50 text-left transition-colors min-w-0 cursor-pointer"
                >
                  <div className="text-[10px] font-semibold text-cyan-300 flex items-center gap-1">
                    <Bot className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{isEn ? 'Character Form' : 'Bentuk Karakter'}</span>
                  </div>
                  <div className="text-xs font-bold text-white truncate mt-0.5">
                    {activeEquippedSkin.name}
                  </div>
                </button>

                {/* Slots 2-4: Headgear, Trail, Companion */}
                {(['HEADGEAR', 'JETPACK_TRAIL', 'COMPANION'] as ShopItemCategory[]).map((cat) => {
                  const meta = SHOP_CATEGORY_LABELS[cat];
                  const eqId = equippedItems[meta.slotKey];
                  const eqItem = getShopItemById(eqId);

                  return (
                    <div
                      key={cat}
                      className="p-2.5 rounded-xl bg-slate-900/85 border border-slate-800 flex items-center justify-between gap-1.5 min-w-0"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setActiveTab('SHOP');
                          setCategoryFilter(cat);
                          if (eqItem) setPreviewShopItemId(eqItem.id);
                        }}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="text-[10px] font-semibold text-slate-400 flex items-center gap-1 truncate">
                          {categoryIcon(cat)}
                          <span className="truncate">{isEn ? meta.en : meta.id}</span>
                        </div>
                        <div className="text-xs font-bold text-white truncate mt-0.5">
                          {eqItem
                            ? isEn
                              ? eqItem.nameEn
                              : eqItem.nameId
                            : isEn
                            ? 'Empty'
                            : 'Kosong'}
                        </div>
                      </button>

                      {eqItem && (
                        <button
                          type="button"
                          onClick={() => {
                            sounds.playClick();
                            onToggleEquipShopItem(eqItem.id);
                          }}
                          className="min-h-[30px] px-2 rounded-lg text-[10px] font-bold text-slate-300 hover:text-rose-200 bg-slate-800 hover:bg-rose-500/20 border border-slate-700 hover:border-rose-400/40 shrink-0 cursor-pointer"
                          title={isEn ? 'Remove item' : 'Lepas aksesori'}
                        >
                          {isEn ? 'Off' : 'Lepas'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT CATALOG: Tab Switcher + Illustrated Toybox Grid */}
          <div className="lg:col-span-7 flex flex-col min-h-0 bg-slate-900/40">
            {/* Sticky Catalog Controls */}
            <div className="px-4 sm:px-5 py-3 border-b border-slate-800/80 bg-slate-950/75 space-y-2.5 shrink-0">
              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-slate-900 border border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setActiveTab('SKINS');
                    setPreviewShopItemId(null);
                  }}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-extrabold font-display flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                    activeTab === 'SKINS'
                      ? 'bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-400 text-slate-950 shadow-md'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`}
                >
                  <Bot className="w-4 h-4 shrink-0" />
                  <span>
                    {isEn
                      ? `Odibot Forms (${ROBOT_SKINS.length})`
                      : `Karakter Odibot (${ROBOT_SKINS.length})`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    sounds.playClick();
                    setActiveTab('SHOP');
                  }}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-extrabold font-display flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
                    activeTab === 'SHOP'
                      ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 shadow-md'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  <span>
                    {isEn
                      ? `Star Shop (${ROBOT_SHOP_ITEMS.length})`
                      : `Toko Bintang (${ROBOT_SHOP_ITEMS.length})`}
                  </span>
                </button>
              </div>

              {activeTab === 'SHOP' ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'ALL', label: isEn ? 'All Items' : 'Semua' },
                        { id: 'HEADGEAR', label: isEn ? 'Headgear' : 'Kepala' },
                        { id: 'JETPACK_TRAIL', label: isEn ? 'Wings & Trails' : 'Sayap & Jejak' },
                        { id: 'COMPANION', label: isEn ? 'Pets & Auras' : 'Pendamping' },
                      ] as { id: CategoryFilter; label: string }[]
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          sounds.playClick();
                          setCategoryFilter(cat.id);
                        }}
                        className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          categoryFilter === cat.id
                            ? 'bg-amber-400/20 text-amber-200 border border-amber-400/50'
                            : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-400">
                    {isEn
                      ? `Showing on ${previewSkin.name}`
                      : `Dicoba pada ${previewSkin.name}`}
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span>
                    {isEn
                      ? 'Pick your sleek 3D hover-pod robot form! Unlock more with mission stars.'
                      : 'Pilih bentuk robot hover 3D modern favoritmu! Buka bentuk baru dengan bintang misi.'}
                  </span>
                </div>
              )}
            </div>

            {/* Scrollable Catalog Cards */}
            <div className="flex-1 lg:overflow-y-auto p-4 sm:p-5">
              {activeTab === 'SKINS' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {ROBOT_SKINS.map((skin) => {
                    const isUnlocked = totalStars >= skin.requiredStars;
                    const isSelected = currentSkin === skin.id;
                    const isPreviewed = previewSkin.id === skin.id;

                    return (
                      <div
                        key={skin.id}
                        onClick={() => handleSelectSkinCard(skin)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelectSkinCard(skin);
                          }
                        }}
                        style={{
                          background: isSelected
                            ? `linear-gradient(135deg, ${skin.glowColor.replace(
                                /0\.\d+\)/,
                                '0.22)'
                              )}, rgba(15, 23, 42, 0.95))`
                            : isPreviewed
                            ? `linear-gradient(135deg, ${skin.glowColor.replace(
                                /0\.\d+\)/,
                                '0.14)'
                              )}, rgba(15, 23, 42, 0.92))`
                            : undefined,
                        }}
                        className={`p-3.5 rounded-2xl border text-left transition-all flex items-center gap-3.5 cursor-pointer relative overflow-hidden ${
                          isSelected
                            ? 'border-cyan-400 ring-2 ring-cyan-400/25 shadow-lg'
                            : isPreviewed
                            ? 'border-amber-400/70 bg-slate-900/90'
                            : isUnlocked
                            ? 'bg-slate-900/85 border-slate-700/80 hover:border-slate-500 hover:bg-slate-800/75'
                            : 'bg-slate-950/80 border-slate-800/90 opacity-85 hover:opacity-100'
                        }`}
                      >
                        <OdibotMascot
                          size="md"
                          skinId={skin.id}
                          equippedItems={equippedItems}
                          mood={isSelected || isPreviewed ? 'happy' : 'idle'}
                          animated={isUnlocked || isPreviewed}
                          className="shrink-0"
                        />

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="font-extrabold font-display text-sm text-white truncate">
                              {skin.name}
                            </h4>
                            {isSelected ? (
                              <Check className="w-4 h-4 text-cyan-300 shrink-0" />
                            ) : !isUnlocked ? (
                              <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                            ) : null}
                          </div>

                          <div
                            className="text-[11px] font-bold truncate mt-0.5"
                            style={{ color: skin.primaryColor }}
                          >
                            {skin.shapeLabel.replace(/^Bentuk:\s*/i, '')}
                          </div>

                          <div className="text-[11px] text-slate-300 mt-1 flex items-center gap-1.5 truncate">
                            <span className={isUnlocked ? 'text-emerald-300 font-semibold' : 'text-amber-300 font-semibold'}>
                              {isSelected
                                ? isEn
                                  ? 'Active'
                                  : 'Dipakai'
                                : isUnlocked
                                ? isEn
                                  ? 'Unlocked'
                                  : 'Terbuka'
                                : isEn
                                ? `${skin.requiredStars}★ Needed`
                                : `Butuh ${skin.requiredStars}★`}
                            </span>
                            <span className="text-slate-600" aria-hidden="true">·</span>
                            <span className="truncate text-slate-400">{skin.personalityTag}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {filteredShopItems.map((item) => {
                    const isOwned = unlockedShopItems.includes(item.id);
                    const slotKey = SHOP_CATEGORY_LABELS[item.category].slotKey;
                    const isEquipped = equippedItems[slotKey] === item.id;
                    const isPreviewed = previewShopItemId === item.id;
                    const canAfford = availableStars >= item.starCost;
                    const rInfo = rarityText(item.rarity);

                    const itemPreviewLoadout: EquippedShopItems = {
                      [slotKey]: item.id,
                    };

                    return (
                      <div
                        key={item.id}
                        onClick={() => {
                          sounds.playClick();
                          setPreviewShopItemId(item.id);
                          setStageMood('happy');
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            sounds.playClick();
                            setPreviewShopItemId(item.id);
                          }
                        }}
                        style={{
                          background: isEquipped
                            ? `linear-gradient(135deg, rgba(16, 185, 129, 0.16), rgba(15, 23, 42, 0.94))`
                            : isPreviewed
                            ? `linear-gradient(135deg, rgba(34, 211, 238, 0.14), rgba(15, 23, 42, 0.94))`
                            : undefined,
                        }}
                        className={`p-3.5 rounded-2xl border text-left transition-all flex items-center gap-3 cursor-pointer ${
                          isEquipped
                            ? 'border-emerald-400 ring-2 ring-emerald-400/20 shadow-lg'
                            : isPreviewed
                            ? 'border-cyan-400/80'
                            : isOwned
                            ? 'bg-slate-900/90 border-slate-700/80 hover:border-slate-500'
                            : 'bg-slate-950/80 border-slate-800/90 hover:border-amber-400/50'
                        }`}
                      >
                        <OdibotMascot
                          size="md"
                          skinId={previewSkin.id}
                          equippedItems={itemPreviewLoadout}
                          mood={isEquipped || isPreviewed ? 'happy' : 'idle'}
                          animated={isEquipped || isPreviewed}
                          className="shrink-0"
                        />

                        <div className="flex-1 min-w-0">
                          <h4 className="font-extrabold font-display text-sm text-white truncate">
                            {isEn ? item.nameEn : item.nameId}
                          </h4>

                          <div className="flex items-center gap-1.5 text-[11px] font-semibold mt-0.5">
                            <span className={rInfo.cls}>{rInfo.text}</span>
                            <span className="text-slate-600" aria-hidden="true">·</span>
                            <span className="text-amber-300 font-bold tabular-nums">
                              {item.starCost} ⭐
                            </span>
                          </div>

                          <p className="text-[11px] text-slate-400 line-clamp-1 mt-1">
                            {isEn ? item.descEn : item.descId}
                          </p>

                          <div className="mt-2.5 flex items-center justify-end">
                            {isOwned ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleEquipOrToggleItem(item.id);
                                }}
                                className={`min-h-[38px] w-full px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 ${
                                  isEquipped
                                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50 hover:bg-emerald-500/30'
                                    : 'bg-cyan-500/20 hover:bg-cyan-400 text-cyan-200 hover:text-slate-950 border border-cyan-400/45'
                                }`}
                              >
                                {isEquipped ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 shrink-0" />
                                    <span>{isEn ? 'Equipped' : 'Terpasang'}</span>
                                  </>
                                ) : (
                                  <span>{isEn ? 'Equip Now' : 'Pasang'}</span>
                                )}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={!canAfford}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!canAfford) {
                                    setPreviewShopItemId(item.id);
                                    sounds.playClick();
                                    return;
                                  }
                                  handleBuyItem(item.id);
                                }}
                                className={`min-h-[38px] w-full px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex items-center justify-center gap-1.5 ${
                                  canAfford
                                    ? 'bg-gradient-to-r from-amber-400 to-yellow-300 hover:from-amber-300 hover:to-yellow-200 text-slate-950 cursor-pointer active:scale-95 shadow-sm'
                                    : 'bg-slate-800/90 text-slate-400 border border-slate-700 cursor-not-allowed'
                                }`}
                              >
                                {canAfford ? (
                                  <>
                                    <Star className="w-3.5 h-3.5 fill-slate-950 shrink-0" />
                                    <span>
                                      {isEn ? `Buy · ${item.starCost}★` : `Tukar · ${item.starCost}⭐`}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Lock className="w-3.5 h-3.5 shrink-0" />
                                    <span>
                                      {isEn
                                        ? `Need ${item.starCost - availableStars}★`
                                        : `Kurang ${item.starCost - availableStars}⭐`}
                                    </span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
