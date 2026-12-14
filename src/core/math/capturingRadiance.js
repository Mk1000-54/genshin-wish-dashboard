import {
    RADIANCE_RELEASE_TIMESTAMP,
    RADIANCE_STACK_B_CONFIG,
    getWeaponBannerPhaseId,
} from '../constants/gachaRules.js';
import { getSinglePull5StarRate, getNext10Pulls5StarRate } from './pmfCalculator.js';

function normalizeCharacterOverrides(overridesOrLegacyIds = [], star5Items = []) {
    const raw = Array.isArray(overridesOrLegacyIds)
        ? {
            firstGuaranteedKey: null,
            manualRadianceIds: overridesOrLegacyIds,
            manualNormalIds: [],
        }
        : (overridesOrLegacyIds || {});

    const rawFirstKey = raw.firstGuaranteedKey ? String(raw.firstGuaranteedKey) : null;
    const firstCard = star5Items[0] || null;
    const effectiveFirstGuaranteedKey =
        firstCard && firstCard.itemKey === rawFirstKey && firstCard.isFeatured
            ? rawFirstKey
            : null;

    const manualRadianceIds = Array.from(
        new Set((raw.manualRadianceIds || []).map(String))
    ).filter((id) => id !== effectiveFirstGuaranteedKey);

    const radianceSet = new Set(manualRadianceIds);
    const manualNormalIds = Array.from(
        new Set((raw.manualNormalIds || []).map(String))
    ).filter((id) => id !== effectiveFirstGuaranteedKey && !radianceSet.has(id));

    return {
        effectiveFirstGuaranteedKey,
        manualRadianceIds,
        manualNormalIds,
    };
}

function buildFailureDiagnosis(failures = [], star5Items = []) {
    if (!failures.length) {
        return { code: 'CONTRADICTION', itemKey: null, itemName: '', stackBefore: null };
    }

    // 가장 뒤쪽(늦은 시점)까지 진행했다가 실패한 케이스가 사용자 의도와 가장 직접적인 충돌 원인
    const deepest = [...failures].sort((a, b) => b.stepIndex - a.stepIndex)[0];
    const targetItem = star5Items[deepest.stepIndex] || {};

    return {
        code: deepest.code,
        itemKey: targetItem.itemKey || null,
        itemName: targetItem.name || '',
        stackBefore: deepest.stackBefore ?? null,
    };
}

function simulateCharacterTimeline(star5Items, initialS0, normalizedOverrides) {
    const {
        effectiveFirstGuaranteedKey,
        manualRadianceIds,
        manualNormalIds,
    } = normalizedOverrides;

    const manualRadianceSet = new Set(manualRadianceIds);
    const manualNormalSet = new Set(manualNormalIds);

    let stackB = initialS0;
    let isGuaranteed = false;
    let halfPityWins = 0;
    let halfPityLosses = 0;
    let confirmedRadianceCount = 0;
    let guaranteedWinsCount = 0;

    const halfPityProbs = [];
    const appliedManualRadianceIds = [];
    const appliedManualNormalIds = [];
    const taggedStar5List = [];

    for (let idx = 0; idx < star5Items.length; idx++) {
        const item = star5Items[idx];
        const { itemKey, isAfter50 } = item;
        const isFirstCard = idx === 0;
        const stackBefore = stackB;

        if (isFirstCard && effectiveFirstGuaranteedKey === itemKey && item.isFeatured) {
            isGuaranteed = true;
        }

        if (isGuaranteed) {
            if (manualRadianceSet.has(itemKey) || manualNormalSet.has(itemKey)) {
                return {
                    valid: false,
                    stepIndex: idx,
                    code: 'GUARANTEED_LOCKED',
                    stackBefore,
                };
            }

            const isBoundaryGuaranteed =
                isFirstCard && effectiveFirstGuaranteedKey === itemKey;
            isGuaranteed = false;
            guaranteedWinsCount += 1;

            taggedStar5List.push({
                ...item,
                itemKey,
                isFirstCharStar5: isFirstCard,
                isBoundaryGuaranteed,
                pullOutcome: '확천',
                isAfter50,
                stackBefore,
                stackAfter: stackB,
                canToggleRadiance: false,
                canCalibrate: isFirstCard && Boolean(item.isFeatured),
                isForcedRadiance: false,
                blockReason: isFirstCard
                    ? ''
                    : '이전 픽뚫로 인한 확정천장(확천) 기록은 변경할 수 없습니다.',
            });
            continue;
        }

        const trialRadianceRate = isAfter50 ? (RADIANCE_STACK_B_CONFIG.rates[stackBefore] ?? 0) : 0;
        const trialWinProb = !isAfter50
            ? 0.5
            : stackBefore >= 9
                ? 1.0
                : 0.5 + 0.5 * trialRadianceRate;
        halfPityProbs.push(trialWinProb);

        if (item.isFeatured) {
            halfPityWins += 1;

            if (!isAfter50) {
                if (manualRadianceSet.has(itemKey)) {
                    return {
                        valid: false,
                        stepIndex: idx,
                        code: 'PRE_50_VERSION',
                        stackBefore,
                    };
                }
                if (manualNormalSet.has(itemKey)) {
                    appliedManualNormalIds.push(itemKey);
                }

                taggedStar5List.push({
                    ...item,
                    itemKey,
                    isFirstCharStar5: isFirstCard,
                    isBoundaryGuaranteed: false,
                    pullOutcome: '반천',
                    isAfter50: false,
                    stackBefore,
                    stackAfter: stackB,
                    canToggleRadiance: false,
                    canCalibrate: isFirstCard,
                    isForcedRadiance: false,
                    blockReason: '5.0 버전(2024-08-28) 이전 기록에는 별빛포착 시스템이 적용되지 않습니다.',
                });
                continue;
            }

            // 9스택 이상: 규칙상 100% 확정 별빛포착 발동 -> 3스택 초기화
            if (stackBefore >= 9) {
                if (manualNormalSet.has(itemKey)) {
                    return {
                        valid: false,
                        stepIndex: idx,
                        code: 'FORCED_RADIANCE_9',
                        stackBefore,
                    };
                }

                confirmedRadianceCount += 1;
                stackB = RADIANCE_STACK_B_CONFIG.resetOnRadiance;

                taggedStar5List.push({
                    ...item,
                    itemKey,
                    isFirstCharStar5: isFirstCard,
                    isBoundaryGuaranteed: false,
                    pullOutcome: '별포',
                    isAfter50: true,
                    stackBefore,
                    stackAfter: stackB,
                    canToggleRadiance: false,
                    canCalibrate: true,
                    isForcedRadiance: true,
                    blockReason: '당시 9스택 이상이므로 공식에 의해 100% 확정 발동된 별빛포착 기록입니다.',
                });
                continue;
            }

            // 수동 별빛포착 기준점(Anchor) 검증: 최소 6스택 이상이어야 성립
            if (manualRadianceSet.has(itemKey)) {
                if (stackBefore < 6) {
                    return {
                        valid: false,
                        stepIndex: idx,
                        code: 'LOW_STACK_FOR_RADIANCE',
                        stackBefore,
                    };
                }

                appliedManualRadianceIds.push(itemKey);
                confirmedRadianceCount += 1;
                stackB = RADIANCE_STACK_B_CONFIG.resetOnRadiance;

                taggedStar5List.push({
                    ...item,
                    itemKey,
                    isFirstCharStar5: isFirstCard,
                    isBoundaryGuaranteed: false,
                    pullOutcome: '별포',
                    isAfter50: true,
                    stackBefore,
                    stackAfter: stackB,
                    canToggleRadiance: stackBefore >= 6 && stackBefore <= 8,
                    canCalibrate: true,
                    isForcedRadiance: false,
                    blockReason: '',
                });
                continue;
            }

            if (manualNormalSet.has(itemKey)) {
                appliedManualNormalIds.push(itemKey);
            }

            const inNaturalToggleRange = stackBefore >= 6 && stackBefore <= 8;
            stackB = Math.max(
                RADIANCE_STACK_B_CONFIG.minStack,
                stackB + RADIANCE_STACK_B_CONFIG.onWinDelta
            );

            taggedStar5List.push({
                ...item,
                itemKey,
                isFirstCharStar5: isFirstCard,
                isBoundaryGuaranteed: false,
                pullOutcome: '반천',
                isAfter50: true,
                stackBefore,
                stackAfter: stackB,
                canToggleRadiance: inNaturalToggleRange,
                canCalibrate: true,
                isForcedRadiance: false,
                blockReason: inNaturalToggleRange
                    ? ''
                    : `당시 계산 스택이 ${stackBefore}스택입니다. 상단 [수동 보정] 버튼으로 과거 별빛포착이나 첫 5성 확천 여부를 보정할 수 있습니다.`,
            });
            continue;
        }

        // 상시 5성 획득 (픽뚫)
        if (manualRadianceSet.has(itemKey) || manualNormalSet.has(itemKey)) {
            return {
                valid: false,
                stepIndex: idx,
                code: 'LOSS_LOCKED',
                stackBefore,
            };
        }

        halfPityLosses += 1;
        isGuaranteed = true;
        if (isAfter50) {
            stackB = Math.min(
                RADIANCE_STACK_B_CONFIG.maxStack,
                stackB + RADIANCE_STACK_B_CONFIG.onLossDelta
            );
        }

        taggedStar5List.push({
            ...item,
            itemKey,
            isFirstCharStar5: isFirstCard,
            isBoundaryGuaranteed: false,
            pullOutcome: '픽뚫',
            isAfter50,
            stackBefore,
            stackAfter: stackB,
            canToggleRadiance: false,
            canCalibrate: false,
            isForcedRadiance: false,
            blockReason: '픽뚫(상시 5성) 기록은 변경할 수 없습니다.',
        });
    }

    return {
        valid: true,
        initialS0,
        stackB,
        isGuaranteed,
        halfPityWins,
        halfPityLosses,
        halfPityProbs,
        confirmedRadianceCount,
        guaranteedWinsCount,
        taggedStar5List,
        appliedManualRadianceIds,
        appliedManualNormalIds,
    };
}

/**
 * 캐릭터 이벤트 기원:
 * - 초기 스택 S0(0~9) 전수 검증(CSP)으로 기준점(별포) 역산 및 규칙 모순 감지
 * - 첫 5성 경계(반천/확천) 보정 지원
 */
export function analyzeCharacterProbabilityState(
    allCharacterWishes = [],
    overridesOrLegacyIds = []
) {
    const rawStar5List = allCharacterWishes.filter((w) => w.rarity === 5);

    let currentPity5 = 0;
    for (let i = allCharacterWishes.length - 1; i >= 0; i--) {
        if (allCharacterWishes[i].rarity === 5) break;
        currentPity5++;
    }

    const preparedStar5 = rawStar5List.map((item, idx) => {
        const itemKey = String(item.uid || item.id || `${item.time}_${item.name}_${idx}`);
        const pullTime = new Date(item.time).getTime();
        const isAfter50 = !Number.isNaN(pullTime) && pullTime >= RADIANCE_RELEASE_TIMESTAMP;
        return {
            ...item,
            itemKey,
            isAfter50,
        };
    });

    const normalizedOverrides = normalizeCharacterOverrides(overridesOrLegacyIds, preparedStar5);

    const validSolutions = [];
    const failures = [];

    for (let s0 = RADIANCE_STACK_B_CONFIG.minStack; s0 <= RADIANCE_STACK_B_CONFIG.maxStack; s0++) {
        const sim = simulateCharacterTimeline(preparedStar5, s0, normalizedOverrides);
        if (sim.valid) {
            validSolutions.push(sim);
        } else {
            failures.push(sim);
        }
    }

    const isValid = validSolutions.length > 0;
    let chosenSolution;

    if (isValid) {
        // 기본 시작 스택(3)이 유효하면 우선 채택, 아니면 모순을 만족하는 최소 초기 스택 채택
        chosenSolution =
            validSolutions.find((sol) => sol.initialS0 === RADIANCE_STACK_B_CONFIG.initialStack) ||
            validSolutions[0];
    } else {
        // 모순이 발생한 경우 기존 기본 시뮬레이션 결과를 반환하되 isValid: false 및 원인 진단 첨부
        chosenSolution = simulateCharacterTimeline(
            preparedStar5,
            RADIANCE_STACK_B_CONFIG.initialStack,
            {
                effectiveFirstGuaranteedKey: null,
                manualRadianceIds: [],
                manualNormalIds: [],
            }
        );
    }

    const nextPull5StarRate = getSinglePull5StarRate('character', currentPity5);
    const next10Pulls5StarRate = getNext10Pulls5StarRate('character', currentPity5);

    const radianceTriggerRate = chosenSolution.isGuaranteed
        ? 0
        : (RADIANCE_STACK_B_CONFIG.rates[chosenSolution.stackB] ?? 0);

    const nextFeaturedRate = chosenSolution.isGuaranteed
        ? 1.0
        : chosenSolution.stackB >= 9
            ? 1.0
            : 0.5 + 0.5 * radianceTriggerRate;

    const pureHalfPityWins = Math.max(
        0,
        chosenSolution.halfPityWins - chosenSolution.confirmedRadianceCount
    );
    const pureHalfPityAttempts = pureHalfPityWins + chosenSolution.halfPityLosses;

    return {
        isValid,
        failureDiagnosis: isValid ? null : buildFailureDiagnosis(failures, preparedStar5),
        inferredInitialStack: chosenSolution.initialS0,
        validInitialStacks: validSolutions.map((sol) => sol.initialS0),
        currentPity5,
        stackB: chosenSolution.stackB,
        isGuaranteed: chosenSolution.isGuaranteed,
        nextPull5StarRate,
        next10Pulls5StarRate,
        radianceTriggerRate,
        nextFeaturedRate,
        halfPityWins: chosenSolution.halfPityWins,
        halfPityLosses: chosenSolution.halfPityLosses,
        totalHalfPityAttempts: chosenSolution.halfPityWins + chosenSolution.halfPityLosses,
        halfPityProbs: chosenSolution.halfPityProbs,
        confirmedRadianceCount: chosenSolution.confirmedRadianceCount,
        guaranteedWinsCount: chosenSolution.guaranteedWinsCount,
        pureHalfPityWins,
        pureHalfPityAttempts,
        taggedStar5List: chosenSolution.taggedStar5List,
        conflictItems: [],
        validManualIds: chosenSolution.appliedManualRadianceIds,
        validManualNormalIds: chosenSolution.appliedManualNormalIds,
        effectiveFirstGuaranteedKey: normalizedOverrides.effectiveFirstGuaranteedKey,
    };
}

/**
 * 추가 데이터(URL 재연동 / 과거 엑셀) 병합 시 기존 수동 보정 상태를 최대한 보존하고,
 * 새로 합쳐진 과거 기록과 논리적으로 충돌하는 항목만 자동 정리
 */
export function reconcileCharacterManualOverrides(allCharacterWishes = [], overrides = {}) {
    const baseCheck = analyzeCharacterProbabilityState(allCharacterWishes, overrides);
    if (baseCheck.isValid) {
        return {
            firstCharGuaranteedItemKey: baseCheck.effectiveFirstGuaranteedKey,
            manualRadianceIds: baseCheck.validManualIds,
            manualNormalIds: baseCheck.validManualNormalIds,
        };
    }

    // 1단계: 과거 기록이 앞에 추가되어 첫 5성 경계 보정이 무효화되었는지 재확인
    const withoutFirstGuar = {
        firstGuaranteedKey: null,
        manualRadianceIds: overrides.manualRadianceIds || [],
        manualNormalIds: overrides.manualNormalIds || [],
    };
    const checkWithoutFirst = analyzeCharacterProbabilityState(
        allCharacterWishes,
        withoutFirstGuar
    );
    if (checkWithoutFirst.isValid) {
        return {
            firstCharGuaranteedItemKey: null,
            manualRadianceIds: checkWithoutFirst.validManualIds,
            manualNormalIds: checkWithoutFirst.validManualNormalIds,
        };
    }

    // 2단계: 최신 기록부터 우선 유지하면서 모순을 유발하는 개별 보정 ID만 제거
    const star5Order = new Map();
    allCharacterWishes
        .filter((w) => w.rarity === 5)
        .forEach((item, idx) => {
            const key = String(item.uid || item.id || `${item.time}_${item.name}_${idx}`);
            star5Order.set(key, idx);
        });

    const sortNewestFirst = (ids = []) =>
        [...ids].sort((a, b) => (star5Order.get(b) ?? -1) - (star5Order.get(a) ?? -1));

    const keptRadiance = [];
    for (const id of sortNewestFirst(overrides.manualRadianceIds)) {
        const trial = analyzeCharacterProbabilityState(allCharacterWishes, {
            firstGuaranteedKey: null,
            manualRadianceIds: [...keptRadiance, id],
            manualNormalIds: [],
        });
        if (trial.isValid) {
            keptRadiance.push(id);
        }
    }

    const keptNormal = [];
    for (const id of sortNewestFirst(overrides.manualNormalIds)) {
        const trial = analyzeCharacterProbabilityState(allCharacterWishes, {
            firstGuaranteedKey: null,
            manualRadianceIds: keptRadiance,
            manualNormalIds: [...keptNormal, id],
        });
        if (trial.isValid) {
            keptNormal.push(id);
        }
    }

    const finalState = analyzeCharacterProbabilityState(allCharacterWishes, {
        firstGuaranteedKey: null,
        manualRadianceIds: keptRadiance,
        manualNormalIds: keptNormal,
    });

    return {
        firstCharGuaranteedItemKey: null,
        manualRadianceIds: finalState.validManualIds,
        manualNormalIds: finalState.validManualNormalIds,
    };
}

/**
 * 무기 이벤트 기원 상태 분석
 */
export function analyzeWeaponProbabilityState(
    allWeaponWishes = [],
    manualOrbitIds = [],
    fallbackOffset = 0
) {
    const manualOrbitSet = new Set((manualOrbitIds || []).map(String));
    const star5List = allWeaponWishes.filter((w) => w.rarity === 5);

    let currentPity5 = 0;
    for (let i = allWeaponWishes.length - 1; i >= 0; i--) {
        if (allWeaponWishes[i].rarity === 5) break;
        currentPity5++;
    }

    const nextPull5StarRate = getSinglePull5StarRate('weapon', currentPity5);
    const next10Pulls5StarRate = getNext10Pulls5StarRate('weapon', currentPity5);

    let fatePointActive = false;
    let fatePointPhaseId = '';
    let featuredPoolGuaranteed = false;

    let rawFeaturedWeapons = 0;
    let standardLosses = 0;
    let orbitCount = 0;
    let guaranteedCount = 0;
    let halfPityTargetWins = 0;
    let halfPityAttempts = 0;

    const attemptProbs = [];
    const validManualOrbitIds = [];

    const taggedStar5List = star5List.map((item, idx) => {
        const itemKey = String(item.uid || item.id || `${item.time}_${item.name}_${idx}`);
        const phaseId = getWeaponBannerPhaseId(item.time);

        if (fatePointActive && fatePointPhaseId && phaseId && fatePointPhaseId !== phaseId) {
            fatePointActive = false;
            fatePointPhaseId = '';
        }

        if (fatePointActive) {
            fatePointActive = false;
            fatePointPhaseId = '';
            featuredPoolGuaranteed = false;
            guaranteedCount += 1;
            if (item.isFeatured) rawFeaturedWeapons += 1;

            return {
                ...item,
                itemKey,
                phaseId,
                pullOutcome: '확천',
                canToggleOrbit: false,
                blockReason: '같은 배너의 이전 궤도 스택으로 지정 무기가 확정된 기록은 수정할 수 없습니다.',
            };
        }

        if (featuredPoolGuaranteed) {
            if (item.isStandard) {
                standardLosses += 1;
                halfPityAttempts += 1;
                attemptProbs.push(0.375);
                fatePointActive = true;
                fatePointPhaseId = phaseId;
                featuredPoolGuaranteed = true;

                return {
                    ...item,
                    itemKey,
                    phaseId,
                    pullOutcome: '픽뚫·궤도',
                    canToggleOrbit: false,
                    blockReason: '상시 픽뚫 기록은 자동으로 픽뚫·궤도로 분류되며 수동 전환할 수 없습니다.',
                };
            }

            rawFeaturedWeapons += 1;
            const canToggle = Boolean(item.isFeatured);
            const isManualOrbit = canToggle && manualOrbitSet.has(itemKey);

            featuredPoolGuaranteed = false;

            if (isManualOrbit) {
                validManualOrbitIds.push(itemKey);
                orbitCount += 1;
                halfPityAttempts += 1;
                attemptProbs.push(0.5);
                fatePointActive = true;
                fatePointPhaseId = phaseId;

                return {
                    ...item,
                    itemKey,
                    phaseId,
                    pullOutcome: '궤도',
                    canToggleOrbit: true,
                    fromCarriedGuarantee: true,
                    blockReason: '',
                };
            }

            halfPityTargetWins += 1;
            halfPityAttempts += 1;
            attemptProbs.push(0.5);

            return {
                ...item,
                itemKey,
                phaseId,
                pullOutcome: '반천',
                canToggleOrbit: canToggle,
                fromCarriedGuarantee: true,
                blockReason: canToggle
                    ? ''
                    : '원하는 픽업 무기가 아닌 경우에만 궤도로 전환할 수 있습니다.',
            };
        }

        if (item.isStandard) {
            standardLosses += 1;
            halfPityAttempts += 1;
            attemptProbs.push(0.375);
            fatePointActive = true;
            fatePointPhaseId = phaseId;
            featuredPoolGuaranteed = true;

            return {
                ...item,
                itemKey,
                phaseId,
                pullOutcome: '픽뚫·궤도',
                canToggleOrbit: false,
                blockReason: '상시 픽뚫 기록은 자동으로 픽뚫·궤도로 분류되며 수동 전환할 수 없습니다.',
            };
        }

        if (item.isFeatured) rawFeaturedWeapons += 1;

        const canToggle = Boolean(item.isFeatured);
        const isManualOrbit = canToggle && manualOrbitSet.has(itemKey);

        if (isManualOrbit) {
            validManualOrbitIds.push(itemKey);
            orbitCount += 1;
            halfPityAttempts += 1;
            attemptProbs.push(0.375);
            fatePointActive = true;
            fatePointPhaseId = phaseId;

            return {
                ...item,
                itemKey,
                phaseId,
                pullOutcome: '궤도',
                canToggleOrbit: true,
                blockReason: '',
            };
        }

        halfPityTargetWins += 1;
        halfPityAttempts += 1;
        attemptProbs.push(0.375);

        return {
            ...item,
            itemKey,
            phaseId,
            pullOutcome: '반천',
            canToggleOrbit: canToggle,
            blockReason: canToggle
                ? ''
                : '원하는 픽업 무기가 아닌 경우에만 궤도로 전환할 수 있습니다.',
        };
    });

    const hasManualOrbitRecords = validManualOrbitIds.length > 0;
    const effectiveOffset = hasManualOrbitRecords
        ? orbitCount
        : Math.max(0, Math.min(rawFeaturedWeapons, fallbackOffset));

    const adjustedHalfPityTargetWins = hasManualOrbitRecords
        ? halfPityTargetWins
        : Math.max(0, halfPityTargetWins - effectiveOffset);

    const totalLosses = standardLosses + effectiveOffset;
    const targetWins = Math.max(0, rawFeaturedWeapons - effectiveOffset);

    const currentPhaseId = getWeaponBannerPhaseId(Date.now());
    const isSameCurrentBanner =
        fatePointActive &&
        (!fatePointPhaseId || !currentPhaseId || fatePointPhaseId === currentPhaseId);

    const isTargetWeaponGuaranteed = isSameCurrentBanner;
    const isFeaturedPoolGuaranteed = isTargetWeaponGuaranteed || featuredPoolGuaranteed;
    const isFeaturedWeaponGuaranteed = isFeaturedPoolGuaranteed;
    const nextTargetWeaponRate = isTargetWeaponGuaranteed
        ? 1.0
        : isFeaturedPoolGuaranteed
            ? 0.5
            : 0.375;

    return {
        currentPity5,
        nextPull5StarRate,
        next10Pulls5StarRate,
        isTargetWeaponGuaranteed,
        isFeaturedPoolGuaranteed,
        isFeaturedWeaponGuaranteed,
        nextTargetWeaponRate,
        rawFeaturedWeapons,
        standardLosses,
        orbitCount: effectiveOffset,
        guaranteedCount,
        targetWins,
        totalLosses,
        halfPityTargetWins: adjustedHalfPityTargetWins,
        halfPityAttempts,
        totalAttempts: halfPityAttempts,
        attemptProbs,
        taggedStar5List,
        validManualOrbitIds,
    };
}