import React, { useEffect, useRef, useState } from 'react';
import { RADIANCE_STACK_B_CONFIG } from '../../core/constants/gachaRules.js';
import { translateItemName } from '../i18n/itemTranslator.js';
import { useLanguage } from '../i18n/LanguageContext.jsx';
import InfoTooltip from './InfoTooltip.jsx';

/**
 * 1. 캐릭터 탭 전용: 별빛포착 카운터
 */
export function CapturingRadianceCard({ charState }) {
    const { t } = useLanguage();
    const {
        stackB,
        isGuaranteed,
        radianceTriggerRate,
        nextFeaturedRate,
        confirmedRadianceCount,
    } = charState;

    const stackSteps = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

    const getStepTooltip = (step) => {
        const rate = RADIANCE_STACK_B_CONFIG.rates[step] ?? 0;
        const pct = (rate * 100).toFixed(0);
        return step === 9
            ? t('radianceStep9Tooltip')
            : t('radianceStepTooltip', { step, pct });
    };

    const stackSubTooltip = isGuaranteed
        ? t('radianceStackGuaranteedTooltip')
        : stackB >= 9
            ? t('radianceStackMaxTooltip')
            : t('radianceStackRateTooltip', {
                rate: (radianceTriggerRate * 100).toFixed(1),
            });

    const rateSubTooltip = isGuaranteed
        ? t('radianceNextGuaranteedTooltip')
        : t('radianceNextBonusTooltip', {
            bonus: ((nextFeaturedRate - 0.5) * 100).toFixed(1),
        });

    return (
        <div className="rounded-2xl border border-[#2f354d] bg-[#1e2233] p-4 shadow-lg sm:p-5">
            <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                    <h3 className="break-keep text-base font-bold text-white sm:text-lg">
                        {t('radianceTitle')}
                    </h3>
                    <InfoTooltip text={t('radianceRuleTooltip')} align="left" />
                </div>
                <span className="shrink-0 whitespace-nowrap rounded-xl border border-amber-400/35 bg-amber-400/10 px-3 py-1.5 text-xs font-bold text-amber-300 sm:px-3.5 sm:py-2 sm:text-sm">
                    {t('radianceTriggerCount', { count: confirmedRadianceCount })}
                </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#151824] p-3.5">
                    <div className="flex items-center gap-1.5">
                        <p className="text-sm font-semibold text-white">{t('radianceCurrentStack')}</p>
                        <InfoTooltip text={stackSubTooltip} align="left" />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-amber-300">
                        {stackB} <span className="text-sm font-normal text-slate-400">/ 9</span>
                    </p>
                </div>

                <div className="rounded-xl bg-[#151824] p-3.5">
                    <div className="flex items-center gap-1.5">
                        <p className="break-keep text-sm font-semibold text-white">
                            {t('radianceNextFeatured')}
                        </p>
                        <InfoTooltip text={rateSubTooltip} align="right" />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-emerald-300">
                        {(nextFeaturedRate * 100).toFixed(1)}%
                    </p>
                </div>
            </div>

            <div className="mt-4">
                <div className="grid grid-cols-10 gap-1 sm:gap-1.5">
                    {stackSteps.map((step) => {
                        const isActive = step <= stackB;
                        const isCurrent = step === Math.min(9, stackB);
                        const tooltipText = getStepTooltip(step);

                        return (
                            <div
                                key={step}
                                tabIndex={0}
                                title={tooltipText}
                                className={`group relative flex h-8 cursor-help items-center justify-center rounded-md text-xs font-bold outline-none transition ${
                                    isCurrent
                                        ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-200'
                                        : isActive
                                            ? 'bg-amber-500/40 text-amber-100'
                                            : 'bg-[#151824] text-slate-400 hover:bg-[#23283d] hover:text-white focus:bg-[#23283d] focus:text-white'
                                }`}
                            >
                                {step}
                                <span
                                    className={`pointer-events-none absolute -top-9 z-30 hidden whitespace-nowrap rounded-md border border-[#3a425e] bg-[#10131d] px-2 py-1 text-[11px] font-semibold text-amber-200 shadow-lg group-hover:block group-focus:block ${
                                        step <= 1
                                            ? 'left-0'
                                            : step >= 8
                                                ? 'right-0'
                                                : 'left-1/2 -translate-x-1/2'
                                    }`}
                                >
                                    {tooltipText}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

/**
 * 2. 무기 탭 전용: 신의궤도 카운트 카드
 */
export function WeaponCalibrationCard({ weaponState, weaponLossOffset }) {
    const { t } = useLanguage();
    const { standardLosses, targetWins } = weaponState;
    const orbitCount = weaponLossOffset ?? weaponState.orbitCount ?? 0;

    return (
        <div className="rounded-2xl border border-[#2f354d] bg-[#1e2233] p-4 shadow-lg sm:p-5">
            <div className="flex items-center gap-2">
                <h3 className="break-keep text-base font-bold text-white sm:text-lg">
                    {t('orbitTitle')}
                </h3>
                <InfoTooltip text={t('orbitGuideTooltip')} align="left" />
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2.5 text-center sm:gap-3">
                <div className="rounded-xl bg-[#151824] p-3 sm:p-3.5">
                    <p className="break-keep text-xs font-semibold text-white sm:text-sm">
                        {t('orbitTargetWins')}
                    </p>
                    <p className="mt-2 text-xl font-extrabold text-emerald-300 sm:text-2xl">
                        {targetWins}
                        {t('countUnit')}
                    </p>
                </div>

                <div className="rounded-xl bg-[#151824] p-3 sm:p-3.5">
                    <div className="flex items-center justify-center gap-1">
                        <p className="break-keep text-xs font-semibold text-white sm:text-sm">
                            {t('orbitLoss')}
                        </p>
                        <InfoTooltip
                            text={t('orbitLossTooltip', { count: standardLosses })}
                            align="center"
                        />
                    </div>
                    <p className="mt-2 text-xl font-extrabold text-rose-300 sm:text-2xl">
                        {standardLosses}
                        {t('countUnit')}
                    </p>
                </div>

                <div className="rounded-xl bg-[#151824] p-3 sm:p-3.5">
                    <div className="flex items-center justify-center gap-1">
                        <p className="break-keep text-xs font-semibold text-white sm:text-sm">
                            {t('orbitPath')}
                        </p>
                        <InfoTooltip text={t('orbitPathTooltip')} align="right" />
                    </div>
                    <p className="mt-2 text-xl font-extrabold text-amber-300 sm:text-2xl">
                        {orbitCount}
                        {t('countUnit')}
                    </p>
                </div>
            </div>
        </div>
    );
}

/**
 * 3. 누적승률 카드
 */
export function MeanReversionCard({
                                      category,
                                      reversionData,
                                      pureHalfPityStats,
                                  }) {
    const { t } = useLanguage();
    const {
        hasData,
        totalAttempts,
        wins,
        losses,
        empiricalWinRate,
        expectedWins,
        expectedWinRate,
        isLucky,
        percentile,
        luckBarPercent,
    } = reversionData;

    const isChar = category === 'character';
    const rankText = isLucky
        ? t('topPercentile', { pct: percentile.toFixed(1) })
        : t('bottomPercentile', { pct: percentile.toFixed(1) });

    const summaryTooltip = !hasData
        ? isChar
            ? t('winRateCharEmptyTooltip')
            : t('winRateWepEmptyTooltip')
        : isChar
            ? t('winRateCharSummaryTooltip', {
                expWins: expectedWins.toFixed(1),
                expRate: (expectedWinRate * 100).toFixed(1),
                wins,
                rankText,
            })
            : t('winRateWepSummaryTooltip', {
                attempts: totalAttempts,
                expWins: expectedWins.toFixed(1),
                wins,
                rankText,
            });

    const rows = isChar
        ? [
            {
                label: t('rowHalfWithRadiance'),
                valuePercent: hasData ? empiricalWinRate * 100 : 0,
                displayText: `${(hasData ? empiricalWinRate * 100 : 0).toFixed(1)}%`,
                textColor: 'text-white',
                color: empiricalWinRate >= expectedWinRate ? 'bg-emerald-400' : 'bg-rose-400',
                tooltip: hasData
                    ? t('recordWinsLosses', { attempts: totalAttempts, wins, losses })
                    : t('noRecord'),
            },
            {
                label: t('rowHalfWithoutRadiance'),
                valuePercent:
                    pureHalfPityStats && pureHalfPityStats.attempts > 0
                        ? (pureHalfPityStats.wins / pureHalfPityStats.attempts) * 100
                        : 0,
                displayText: `${(
                    pureHalfPityStats && pureHalfPityStats.attempts > 0
                        ? (pureHalfPityStats.wins / pureHalfPityStats.attempts) * 100
                        : 0
                ).toFixed(1)}%`,
                textColor: 'text-white',
                color: 'bg-sky-400',
                tooltip:
                    pureHalfPityStats && pureHalfPityStats.attempts > 0
                        ? t('recordPureHalf', {
                            radCount: pureHalfPityStats.radianceCount,
                            attempts: pureHalfPityStats.attempts,
                            wins: pureHalfPityStats.wins,
                            losses: pureHalfPityStats.losses,
                        })
                        : t('noPureHalfRecord'),
            },
            {
                label: t('rowHalfLuckPercentile'),
                valuePercent: hasData ? luckBarPercent : 50,
                displayText: hasData ? rankText : '-',
                textColor: !hasData
                    ? 'text-slate-400'
                    : isLucky
                        ? 'text-emerald-300'
                        : 'text-rose-300',
                color: isLucky ? 'bg-emerald-400' : 'bg-rose-400',
                tooltip: hasData
                    ? t('recordPbDetail', { expWins: expectedWins.toFixed(1), wins })
                    : t('noRecord'),
            },
        ]
        : [
            {
                label: t('rowWepHalfWinRate'),
                valuePercent: hasData ? empiricalWinRate * 100 : 0,
                displayText: `${(hasData ? empiricalWinRate * 100 : 0).toFixed(1)}%`,
                textColor: 'text-white',
                color: empiricalWinRate >= expectedWinRate ? 'bg-emerald-400' : 'bg-rose-400',
                tooltip: hasData
                    ? t('recordWepDetail', { attempts: totalAttempts, wins, losses })
                    : t('noRecord'),
            },
            {
                label: t('rowWepLuckPercentile'),
                valuePercent: hasData ? luckBarPercent : 50,
                displayText: hasData ? rankText : '-',
                textColor: !hasData
                    ? 'text-slate-400'
                    : isLucky
                        ? 'text-emerald-300'
                        : 'text-rose-300',
                color: isLucky ? 'bg-emerald-400' : 'bg-rose-400',
                tooltip: hasData
                    ? t('recordWepLuckDetail', {
                        attempts: totalAttempts,
                        expWins: expectedWins.toFixed(1),
                        wins,
                    })
                    : t('noRecord'),
            },
        ];

    return (
        <div className="rounded-2xl border border-[#2f354d] bg-[#1e2233] p-4 shadow-lg sm:p-5">
            <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white sm:text-lg">{t('winRateTitle')}</h3>
                <InfoTooltip text={summaryTooltip} align="left" />
            </div>

            <div className="mt-4 space-y-4">
                {rows.map((row, idx) => (
                    <div key={idx}>
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                                <span className="break-keep text-sm font-semibold text-white">{row.label}</span>
                                <InfoTooltip text={row.tooltip} align="left" />
                            </div>
                            <span className={`shrink-0 font-mono text-sm font-extrabold ${row.textColor}`}>
                                {row.displayText}
                            </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#151824]">
                            <div
                                className={`h-full rounded-full transition-all duration-300 ${row.color}`}
                                style={{ width: `${Math.min(100, Math.max(0, row.valuePercent))}%` }}
                            />
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

/**
 * 4. 5성 획득 기록 (캐릭터 수동 보정 모드 분리 + 모바일 뷰포트 대응 포함)
 */
export function Star5HistoryList({
                                     taggedStar5Items = [],
                                     category,
                                     onSelectStar5Item,
                                     cardNotice,
                                     hasManualCalibration = false,
                                     calibrationError = '',
                                     onClearCalibrationError,
                                     onApplyCharacterCalibration,
                                     onResetCharacterCalibration,
                                 }) {
    const { lang, t } = useLanguage();
    const [isCalibrating, setIsCalibrating] = useState(false);
    const [selectedCalibrateKey, setSelectedCalibrateKey] = useState(null);
    const calibrationPanelRef = useRef(null);

    useEffect(() => {
        if (category !== 'character') {
            setIsCalibrating(false);
            setSelectedCalibrateKey(null);
        }
    }, [category]);

    const displayItems = [...taggedStar5Items].reverse();
    const selectedCalibrateItem =
        isCalibrating && selectedCalibrateKey
            ? displayItems.find((entry) => entry.itemKey === selectedCalibrateKey) || null
            : null;

    const outcomeCounts = taggedStar5Items.reduce(
        (acc, item) => {
            if (item.pullOutcome === '별포') acc.radiance += 1;
            else if (item.pullOutcome === '궤도') acc.orbit += 1;
            else if (item.pullOutcome === '반천') acc.halfWin += 1;
            else if (item.pullOutcome === '확천') acc.guaranteed += 1;
            else if (item.pullOutcome === '픽뚫' || item.pullOutcome === '픽뚫·궤도') acc.loss += 1;
            return acc;
        },
        { radiance: 0, orbit: 0, halfWin: 0, guaranteed: 0, loss: 0 }
    );

    const historyGuideTooltip =
        category === 'character'
            ? t('historyCharGuide', outcomeCounts)
            : category === 'weapon'
                ? t('historyWepGuide', outcomeCounts)
                : t('historyStdGuide');

    const getPityTextColor = (pity) => {
        const softStart = category === 'weapon' ? 63 : 74;
        if (pity <= 40) return 'text-emerald-400';
        if (pity < softStart) return 'text-sky-300';
        return 'text-rose-400';
    };

    const getOutcomeBadge = (outcome) => {
        switch (outcome) {
            case '픽뚫·궤도':
                return {
                    label: t('badgeLossOrbit'),
                    cls: 'bg-gradient-to-r from-rose-500/20 to-amber-500/20 text-rose-200 border-rose-400/40',
                };
            case '픽뚫':
                return {
                    label: t('badgeLoss'),
                    cls: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
                };
            case '궤도':
                return {
                    label: t('badgeOrbit'),
                    cls: 'bg-amber-400/20 text-amber-300 border-amber-400/40',
                };
            case '확천':
                return {
                    label: t('badgeGuaranteed'),
                    cls: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
                };
            case '별포':
                return {
                    label: t('badgeRadiance'),
                    cls: 'bg-amber-400/20 text-amber-300 border-amber-400/40',
                };
            case '반천':
            default:
                return {
                    label: t('badgeHalfWin'),
                    cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
                };
        }
    };

    const handleToggleCalibrateMode = () => {
        if (onClearCalibrationError) onClearCalibrationError();
        setIsCalibrating((prev) => {
            if (prev) setSelectedCalibrateKey(null);
            return !prev;
        });
    };

    const handleSelectCardInCalibrateMode = (itemKey) => {
        if (onClearCalibrationError) onClearCalibrationError();
        setSelectedCalibrateKey(itemKey);

        requestAnimationFrame(() => {
            const panelEl = calibrationPanelRef.current;
            if (!panelEl) return;
            const rect = panelEl.getBoundingClientRect();
            if (rect.top < 76) {
                panelEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        });
    };

    const handleOutcomeOptionClick = (targetOutcome) => {
        if (!selectedCalibrateItem || !onApplyCharacterCalibration) return;
        const localizedName = translateItemName(selectedCalibrateItem.name, lang);
        onApplyCharacterCalibration({ ...selectedCalibrateItem, name: localizedName }, targetOutcome);
    };

    return (
        <div className="rounded-2xl border border-[#2f354d] bg-[#1e2233] p-4 shadow-lg sm:p-5">
            {/* 상단 헤더 */}
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-white sm:text-lg">
                        {t('historyTitle', { count: displayItems.length })}
                    </h3>
                    <InfoTooltip text={historyGuideTooltip} align="left" />
                </div>

                {category === 'character' && (
                    <div className="flex items-center gap-2">
                        <span className="shrink-0 whitespace-nowrap rounded-lg border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 text-xs font-bold text-amber-300">
                            {t('radianceTriggerCount', { count: outcomeCounts.radiance })}
                        </span>

                        {displayItems.length > 0 && (
                            <button
                                type="button"
                                onClick={handleToggleCalibrateMode}
                                className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                                    isCalibrating
                                        ? 'border-sky-400 bg-sky-500/20 text-sky-200 shadow-sm shadow-sky-500/20'
                                        : hasManualCalibration
                                            ? 'border-amber-400/50 bg-[#252a3f] text-amber-200 hover:border-amber-300 hover:bg-[#2f354f]'
                                            : 'border-[#3a425e] bg-[#252a3f] text-slate-200 hover:border-sky-400/60 hover:bg-[#2c334d] hover:text-white'
                                }`}
                            >
                                {isCalibrating ? t('calibrationDoneBtn') : t('calibrationOpenBtn')}
                            </button>
                        )}
                    </div>
                )}

                {category === 'weapon' && (
                    <span className="shrink-0 whitespace-nowrap rounded-lg border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 text-xs font-bold text-amber-300">
                        {t('orbitBadgeCount', { count: outcomeCounts.orbit })}
                    </span>
                )}
            </div>

            {/* 잘림 방지용 통합 상태 알림 배너 (모바일/데스크톱 공통) */}
            {cardNotice && (
                <div
                    className={`mb-3.5 break-keep rounded-xl border px-3.5 py-2.5 text-xs font-medium leading-relaxed sm:text-sm ${
                        cardNotice.type === 'warning'
                            ? 'border-amber-400/60 bg-amber-500/10 text-amber-200'
                            : 'border-emerald-400/60 bg-emerald-500/10 text-emerald-200'
                    }`}
                >
                    {cardNotice.type === 'warning' ? '⚠️ ' : '✓ '}
                    {cardNotice.text}
                </div>
            )}

            {/* 캐릭터 수동 보정 인터랙티브 바 */}
            {category === 'character' && isCalibrating && displayItems.length > 0 && (
                <div
                    ref={calibrationPanelRef}
                    className="mb-4 scroll-mt-24 rounded-xl border border-sky-400/40 bg-[#151a2b] p-3.5 shadow-inner sm:p-4"
                >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        {!selectedCalibrateItem ? (
                            <p className="break-keep text-xs font-medium text-sky-200 sm:text-sm">
                                {t('calibrationSelectHint')}
                            </p>
                        ) : (
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-bold text-white sm:text-sm">
                                    [{translateItemName(selectedCalibrateItem.name, lang)} ·{' '}
                                    {selectedCalibrateItem.time?.split(' ')[0]}]
                                </span>
                                <span className="rounded-md border border-[#3a425e] bg-[#1e2438] px-2 py-0.5 text-[11px] font-semibold text-slate-300">
                                    {t('calibrationCurrentLabel', {
                                        outcome: getOutcomeBadge(selectedCalibrateItem.pullOutcome).label,
                                    })}
                                </span>
                            </div>
                        )}

                        {hasManualCalibration && onResetCharacterCalibration && (
                            <button
                                type="button"
                                onClick={() => {
                                    if (onClearCalibrationError) onClearCalibrationError();
                                    onResetCharacterCalibration();
                                }}
                                className="shrink-0 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
                            >
                                {t('calibrationResetBtn')}
                            </button>
                        )}
                    </div>

                    {selectedCalibrateItem && (
                        <div className="mt-3 border-t border-[#283049] pt-3">
                            {selectedCalibrateItem.canCalibrate ? (
                                <>
                                    <p className="break-keep text-xs font-semibold text-slate-200">
                                        {t('calibrationPrompt')}
                                    </p>
                                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                        {/* 1. 반천 */}
                                        <button
                                            type="button"
                                            onClick={() => handleOutcomeOptionClick('반천')}
                                            className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                                                selectedCalibrateItem.pullOutcome === '반천'
                                                    ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50'
                                                    : 'border-[#3a425e] bg-[#1e2438] text-slate-200 hover:border-emerald-400/60 hover:text-emerald-200'
                                            }`}
                                        >
                                            {t('calibrationOptionHalf')}
                                        </button>

                                        {/* 2. 확천 (기록상 가장 오래된 첫 5성 픽업 캐릭터 한정) */}
                                        {selectedCalibrateItem.isFirstCharStar5 &&
                                            selectedCalibrateItem.isFeatured && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleOutcomeOptionClick('확천')}
                                                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                                                        selectedCalibrateItem.pullOutcome === '확천'
                                                            ? 'border-indigo-400 bg-indigo-500/25 text-indigo-200 ring-1 ring-indigo-400/50'
                                                            : 'border-[#3a425e] bg-[#1e2438] text-slate-200 hover:border-indigo-400/60 hover:text-indigo-200'
                                                    }`}
                                                >
                                                    {t('calibrationOptionGuaranteed')}
                                                </button>
                                            )}

                                        {/* 3. 별포 (5.0 버전 이후 픽업 캐릭터) */}
                                        {selectedCalibrateItem.isFeatured &&
                                            selectedCalibrateItem.isAfter50 && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleOutcomeOptionClick('별포')}
                                                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                                                        selectedCalibrateItem.pullOutcome === '별포'
                                                            ? 'border-amber-400 bg-amber-400/25 text-amber-200 ring-1 ring-amber-400/50'
                                                            : 'border-[#3a425e] bg-[#1e2438] text-slate-200 hover:border-amber-400/60 hover:text-amber-200'
                                                    }`}
                                                >
                                                    {t('calibrationOptionRadiance')}
                                                </button>
                                            )}
                                    </div>
                                </>
                            ) : (
                                <p className="break-keep text-xs text-amber-300/90">
                                    ⚠️ {selectedCalibrateItem.blockReason}
                                </p>
                            )}
                        </div>
                    )}

                    {calibrationError && (
                        <div className="mt-3 break-keep rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs leading-relaxed text-rose-200">
                            ⚠️ {calibrationError}
                        </div>
                    )}
                </div>
            )}

            {displayItems.length === 0 ? (
                <div className="rounded-xl bg-[#151824] py-12 text-center text-sm text-slate-400">
                    {t('historyEmpty')}
                </div>
            ) : (
                <div className="max-h-[40rem] overflow-y-auto pr-1">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5 lg:grid-cols-4">
                        {displayItems.map((item, idx) => {
                            const isWeaponTab = category === 'weapon';
                            const isCharCalibrating = category === 'character' && isCalibrating;
                            const isWeaponEditable = isWeaponTab && item.canToggleOrbit;
                            const isHighlighted =
                                item.pullOutcome === '별포' ||
                                item.pullOutcome === '궤도' ||
                                Boolean(item.isBoundaryGuaranteed);
                            const isSelectedInCalibrate =
                                isCharCalibrating && selectedCalibrateKey === item.itemKey;
                            const isNoticed = cardNotice?.itemKey === item.itemKey;
                            const shortDate = item.time ? item.time.split(' ')[0] : '';
                            const badge = item.pullOutcome ? getOutcomeBadge(item.pullOutcome) : null;
                            const localizedName = translateItemName(item.name, lang);

                            let cardSurfaceClass = 'border-[#2c334b] bg-[#151824]';
                            if (isSelectedInCalibrate) {
                                cardSurfaceClass =
                                    'border-sky-400 bg-[#1c2947] ring-2 ring-sky-400/60';
                            } else if (isNoticed) {
                                cardSurfaceClass =
                                    cardNotice.type === 'warning'
                                        ? 'border-amber-400 bg-[#222436] ring-2 ring-amber-400/40'
                                        : 'border-emerald-400 bg-[#1a262c] ring-2 ring-emerald-400/40';
                            } else if (isCharCalibrating) {
                                cardSurfaceClass = item.canCalibrate
                                    ? 'border-sky-400/40 bg-[#1b2238] hover:border-sky-300 hover:bg-[#222b47]'
                                    : 'border-[#242a3d] bg-[#121520] opacity-60';
                            } else if (isHighlighted) {
                                cardSurfaceClass = 'border-amber-400/50 bg-[#1a1d2e]';
                            }

                            const interactionClass = isCharCalibrating
                                ? item.canCalibrate
                                    ? 'cursor-pointer ring-1 ring-amber-400/20 hover:border-amber-300/80 hover:bg-[#1e2338]'
                                    : 'cursor-pointer'
                                : isWeaponTab
                                    ? isWeaponEditable
                                        ? 'cursor-pointer ring-1 ring-amber-400/20 hover:border-amber-300/80 hover:bg-[#1e2338]'
                                        : 'cursor-pointer'
                                    : '';

                            return (
                                <div
                                    key={item.itemKey || idx}
                                    onClick={(e) => {
                                        if (isCharCalibrating) {
                                            handleSelectCardInCalibrateMode(item.itemKey);
                                            return;
                                        }
                                        if (isWeaponTab && onSelectStar5Item) {
                                            onSelectStar5Item({ ...item, name: localizedName }, e.currentTarget);
                                        }
                                    }}
                                    title={
                                        (isWeaponTab || isCharCalibrating ? item.blockReason : null) ||
                                        item.time ||
                                        undefined
                                    }
                                    className={`relative flex flex-col justify-between rounded-xl border px-3 py-2.5 transition ${cardSurfaceClass} ${interactionClass}`}
                                >
                                    <div className="flex items-center justify-between gap-1.5">
                                        <span className="truncate text-xs font-bold text-white sm:text-sm">
                                            {localizedName}
                                        </span>
                                        <span
                                            className={`shrink-0 font-mono text-xs font-extrabold sm:text-sm ${getPityTextColor(
                                                item.pity
                                            )}`}
                                        >
                                            {item.pity}
                                        </span>
                                    </div>

                                    <div className="mt-2 flex items-center justify-between gap-1">
                                        <span className="truncate text-[11px] text-slate-400">
                                            <span className="sm:hidden">{shortDate}</span>
                                            <span className="hidden sm:inline">{item.time}</span>
                                        </span>
                                        {category !== 'standard' && badge && (
                                            <span
                                                className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold ${badge.cls}`}
                                            >
                                                {badge.label}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}