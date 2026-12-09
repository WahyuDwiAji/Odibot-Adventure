import React, { useMemo } from 'react';
import { EquippedShopItems, LevelDefinition, RobotSkinId } from '../types/game';
import { ZONES } from '../data/levels';
import { OdibotMascot } from './OdibotMascot';
import { sounds } from '../utils/audio';
import { UiLanguage } from '../utils/settings';
import { getUiText } from '../utils/i18n';
import { BonusObjectiveDefinition, getBonusObjectiveText } from '../utils/bonusObjectives';
import {
  CURRICULUM_FASE_META,
  EDUCATION_STAGE_META,
  getLevelCurriculumInfo,
} from '../data/curriculumCpAtp';
import { ArrowRight, Radio, Sparkles, Star, Gem, X, Target, GraduationCap } from 'lucide-react';

interface MissionBriefingModalProps {
  level: LevelDefinition;
  skinId: RobotSkinId;
  equippedItems?: EquippedShopItems;
  uiLanguage?: UiLanguage;
  bonusObjective?: BonusObjectiveDefinition | null;
  onStartMission: () => void;
}

export const MissionBriefingModal: React.FC<MissionBriefingModalProps> = ({
  level,
  skinId,
  equippedItems,
  uiLanguage = 'id',
  bonusObjective = null,
  onStartMission,
}) => {
  const isEn = uiLanguage === 'en';
  const uiText = useMemo(() => getUiText(uiLanguage), [uiLanguage]);
  const bonusText = useMemo(
    () => (bonusObjective ? getBonusObjectiveText(bonusObjective, uiLanguage) : null),
    [bonusObjective, uiLanguage]
  );

  const zone = useMemo(
    () => ZONES.find((z) => z.id === level.zoneId),
    [level.zoneId]
  );
  const currInfo = useMemo(() => getLevelCurriculumInfo(level.id), [level.id]);
  const stageMeta = EDUCATION_STAGE_META[currInfo.stage];
  const faseMeta = CURRICULUM_FASE_META[currInfo.fase];

  const mechanicHighlights = useMemo(() => {
    const features: string[] = [];
    let hasCrystal = false;
    let hasPortal = false;
    let hasSwitch = false;
    let hasCharger = false;
    let hasCrate = false;
    let hasSurprise = false;
    let hasColor = false;

    for (const row of level.tiles) {
      for (const tile of row) {
        if (tile.hasCrystal) hasCrystal = true;
        if (tile.type === 'PORTAL') hasPortal = true;
        if (tile.type === 'SWITCH') hasSwitch = true;
        if (tile.type === 'CHARGER') hasCharger = true;
        if (tile.hasCrate) hasCrate = true;
        if (tile.surprise) hasSurprise = true;
        if (tile.type === 'COLOR_BLUE' || tile.type === 'COLOR_YELLOW') hasColor = true;
      }
    }

    if (hasCrystal) {
      features.push(
        isEn
          ? 'Collect every Energy Crystal before reaching the Golden Terminal'
          : 'Ambil seluruh Kristal Energi sebelum masuk Terminal Emas'
      );
    }
    if (hasPortal) {
      features.push(
        isEn
          ? 'Use Quantum Portals to teleport quickly between platforms'
          : 'Gunakan Portal Kuantum untuk berpindah cepat antar platform'
      );
    }
    if (hasSwitch) {
      features.push(
        isEn
          ? 'Trigger Green Switches to deactivate blocking laser gates'
          : 'Aktifkan Saklar Hijau untuk membuka gerbang laser penghalang'
      );
    }
    if (hasCharger) {
      features.push(
        isEn
          ? 'Step on Charger Pads to recharge Odibot battery energy'
          : 'Injak Pad Pengisi Daya agar baterai Odibot terisi kembali'
      );
    }
    if (hasCrate) {
      features.push(
        isEn
          ? 'Push Logistics Crates to bridge gaps or press switches'
          : 'Dorong Peti Logistik untuk membuka jalan atau menjembatani jalur'
      );
    }
    if (hasColor) {
      features.push(
        isEn
          ? 'Use Blue & Yellow floor sensors for automatic logic branching'
          : 'Manfaatkan Sensor Warna ubin biru & kuning untuk bercabang otomatis'
      );
    }
    if (hasSurprise) {
      features.push(
        isEn
          ? 'Expedition arena hides dynamic anomaly surprises on select tiles'
          : 'Arena ekspedisi luas menyimpan anomali kejutan di ubin tertentu'
      );
    }
    if (features.length === 0) {
      features.push(
        isEn
          ? 'Chain logic blocks efficiently toward the Golden Terminal'
          : 'Rangkai blok logika menuju Terminal Emas secara efisien'
      );
    }
    return features.slice(0, 3);
  }, [level.tiles, isEn]);

  const crystalCount = useMemo(
    () =>
      level.tiles.reduce(
        (acc, row) => acc + row.filter((t) => t.hasCrystal).length,
        0
      ),
    [level.tiles]
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/88 backdrop-blur-sm animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="briefing-title"
    >
      <div className="game-panel relative w-full max-w-xl border border-cyan-500/45 rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 slide-in-from-bottom-3 duration-200">
        {/* Top Ambient Accent Bar */}
        <div
          className="h-1.5 w-full"
          style={{
            background: zone?.color
              ? `linear-gradient(90deg, ${zone.color}, #22D3EE)`
              : 'linear-gradient(90deg, #22D3EE, #3B82F6)',
          }}
        />

        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-800/80 gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300 min-w-0">
            <Radio className="w-4 h-4 text-cyan-400 shrink-0" />
            <span className="truncate">
              {uiText.briefingHeader} · {zone ? zone.title.split(':')[0] : level.zoneName}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              sounds.playClick();
              onStartMission();
            }}
            aria-label={isEn ? 'Close mission briefing' : 'Tutup briefing misi'}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
            <div className="shrink-0 p-3 rounded-2xl bg-slate-950/75 border border-cyan-500/25">
              <OdibotMascot
                size="md"
                skinId={skinId}
                equippedItems={equippedItems}
                mood="happy"
                animated={true}
              />
            </div>

            <div className="min-w-0 flex-1 text-center sm:text-left">
              <div className="text-xs font-mono text-slate-400 tabular-nums">
                Level {level.levelNumber} · Arena {level.gridWidth}×{level.gridHeight} ·{' '}
                {isEn
                  ? `Target ${level.maxBlocksFor3Stars} blocks (3★)`
                  : `Target ${level.maxBlocksFor3Stars} balok (3★)`}
              </div>
              <h2
                id="briefing-title"
                className="text-xl sm:text-2xl font-bold font-display text-white mt-0.5 leading-tight"
              >
                {level.title}
              </h2>
              <p className="text-xs sm:text-sm text-cyan-200/90 font-medium mt-0.5">
                {level.subtitle}
              </p>
            </div>
          </div>

          {/* Story Transmission */}
          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/90 text-xs sm:text-sm text-slate-200 leading-relaxed">
            {level.storyIntro}
          </div>

          {/* Curriculum Stage & CP/ATP Alignment */}
          <div className="px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800/90 text-xs flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-1.5 font-semibold">
              <GraduationCap className="w-3.5 h-3.5 shrink-0" style={{ color: stageMeta.accentHex }} />
              <span style={{ color: stageMeta.accentHex }}>
                Jenjang {stageMeta.shortLabel} ({currInfo.jenjangLabel})
              </span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-cyan-300 font-mono">{faseMeta.label} · {currInfo.atpCode}</span>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <span className="text-slate-300">{currInfo.elemen}</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-snug">
              {currInfo.tujuanPembelajaran}
            </p>
          </div>

          {/* Mission Objectives & Mechanics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>{isEn ? 'Mission Mechanics' : 'Mekanika Misi'}</span>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-300 leading-snug">
                {mechanicHighlights.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="text-cyan-400 font-bold">·</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 flex flex-col justify-between space-y-2">
              <div className="text-xs font-bold text-cyan-300">
                {isEn ? 'Primary Targets' : 'Target Utama'}
              </div>
              <div className="space-y-1.5 text-xs text-slate-200 tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-300">
                    <Gem className="w-3.5 h-3.5 text-amber-400" />
                    <span>{isEn ? 'Energy Crystals' : 'Kristal Energi'}</span>
                  </span>
                  <span className="font-mono font-bold text-amber-300">
                    {crystalCount} {isEn ? 'pcs' : 'buah'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-slate-300">
                    <Star className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{isEn ? '3-Star Limit' : 'Batas 3 Bintang'}</span>
                  </span>
                  <span className="font-mono font-bold text-cyan-300">
                    ≤ {level.maxBlocksFor3Stars} {uiText.blocksCountUnit}
                  </span>
                </div>
                {bonusText && (
                  <div className="pt-1.5 border-t border-slate-800/70 flex items-start gap-1.5 text-[11px] text-emerald-300">
                    <Target className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      <strong>Bonus:</strong> {bonusText.title}
                    </span>
                  </div>
                )}
              </div>
              {level.realWorldCS && (
                <div className="pt-2 border-t border-slate-800/80 text-[11px] text-slate-400 leading-snug">
                  {level.realWorldCS}
                </div>
              )}
            </div>
          </div>

          <div className="pt-1 flex justify-end">
            <button
              type="button"
              onClick={() => {
                sounds.playClick();
                onStartMission();
              }}
              className="game-btn-primary w-full sm:w-auto min-h-[44px] px-6 py-2.5 bg-gradient-to-r from-cyan-400 to-blue-500 hover:from-cyan-300 hover:to-blue-400 text-slate-950 font-bold font-display text-sm rounded-xl transition-all active:scale-95 flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <span>{uiText.briefingAckBtn}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
