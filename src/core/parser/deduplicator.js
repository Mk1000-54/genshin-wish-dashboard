import { isStandard5Star } from '../constants/standardPool.js';

function normalizeTimestamp(rawTime) {
    return String(rawTime || '')
        .trim()
        .replace('T', ' ')
        .slice(0, 19);
}

function normalizeItemType(rawItem) {
    const t = String(rawItem?.itemType || rawItem?.type || '').trim().toLowerCase();
    if (t === '캐릭터' || t === 'character' || t === '角色' || t === 'キャラクター') {
        return '캐릭터';
    }
    return '무기';
}

function compareWishIds(idA, idB) {
    const strA = String(idA || '').trim();
    const strB = String(idB || '').trim();
    if (!strA && !strB) return 0;
    if (!strA) return -1;
    if (!strB) return 1;

    if (/^\d+$/.test(strA) && /^\d+$/.test(strB)) {
        try {
            const bigA = BigInt(strA);
            const bigB = BigInt(strB);
            if (bigA < bigB) return -1;
            if (bigA > bigB) return 1;
            return 0;
        } catch {
            // fallback
        }
    }

    if (strA.length !== strB.length) return strA.length - strB.length;
    return strA.localeCompare(strB);
}

/**
 * 시간순 정렬 및 Pity 일관성 재계산
 * 동일 시각(10연차 동시 출현) 내에서도 BigInt(id) 및 #Roll 순서를 엄격히 유지
 */
function sortAndRecalculatePity(records, category) {
    const indexed = records.map((item, idx) => ({ item, idx }));

    indexed.sort((a, b) => {
        const tA = normalizeTimestamp(a.item.time);
        const tB = normalizeTimestamp(b.item.time);
        if (tA && tB && tA !== tB) {
            return tA < tB ? -1 : 1;
        }

        const idA = a.item.id ? String(a.item.id) : '';
        const idB = b.item.id ? String(b.item.id) : '';
        if (idA && idB && idA !== idB) {
            return compareWishIds(idA, idB);
        }

        // 같은 초(second)에 만료된 엑셀 기록(id 없음)과 API 기록(id 있음)이 섞인 경우, 더 오래된 엑셀 기록을 앞세움
        if (!idA && idB) return -1;
        if (idA && !idB) return 1;

        const rollA = Number(a.item.rollNum);
        const rollB = Number(b.item.rollNum);
        if (Number.isFinite(rollA) && Number.isFinite(rollB) && rollA !== rollB) {
            return rollA - rollB;
        }

        return a.idx - b.idx;
    });

    let pity5 = 0;
    let pity4 = 0;
    let hasSeen5 = false;
    let hasSeen4 = false;

    const slotOccurrenceMap = new Map();

    return indexed.map(({ item }) => {
        pity5 += 1;
        pity4 += 1;

        const rarity = Number(item.rarity || 3);
        const normTime = normalizeTimestamp(item.time);

        const occKey = `${category}|${normTime}|${rarity}`;
        const occIndex = (slotOccurrenceMap.get(occKey) || 0) + 1;
        slotOccurrenceMap.set(occKey, occIndex);

        const rawPity = Number(item.pity || 0);
        let computedPity = 1;
        if (rarity === 5) {
            computedPity = !hasSeen5 && rawPity > pity5 && rawPity <= 90 ? rawPity : pity5;
            pity5 = 0;
            hasSeen5 = true;
        } else if (rarity === 4) {
            computedPity = !hasSeen4 && rawPity > pity4 && rawPity <= 10 ? rawPity : pity4;
            pity4 = 0;
            hasSeen4 = true;
        }

        const isStandard =
            rarity === 5
                ? typeof item.isStandard === 'boolean'
                    ? item.isStandard
                    : isStandard5Star(item.name, category)
                : false;

        // 기존 uid가 있으면 그대로 유지해 수동 별포/확천/궤도 보정 매핑 보존
        const stableUid = item.uid
            ? String(item.uid)
            : item.id
                ? String(item.id)
                : `${category}|${normTime}|${rarity}|${occIndex}`;

        return {
            ...item,
            uid: stableUid,
            category,
            itemType: normalizeItemType(item),
            time: normTime || item.time,
            rarity,
            pity: computedPity,
            isStandard,
            isFeatured: rarity === 5 ? !isStandard : false,
        };
    });
}

/**
 * 기존 기원 배열과 신규 기원 배열을 중복 없이 병합
 * - 1차: 호요버스 API 고유 id 일치 여부
 * - 2차: (배너 카테고리, 초 단위 시각, 별 등급) 버킷별 슬롯 수 차감
 */
export function mergeWishLists(existingRecords = [], incomingRecords = [], category = 'character') {
    const seenApiIds = new Set();
    const remainingSlotsByBucket = new Map();
    const merged = [];

    for (const item of existingRecords) {
        if (!item) continue;
        merged.push(item);

        if (item.id) {
            seenApiIds.add(String(item.id));
        }

        const normTime = normalizeTimestamp(item.time);
        const rarity = Number(item.rarity || 3);
        const bucketKey = `${category}|${normTime}|${rarity}`;
        remainingSlotsByBucket.set(bucketKey, (remainingSlotsByBucket.get(bucketKey) || 0) + 1);
    }

    for (const item of incomingRecords) {
        if (!item) continue;

        if (item.id && seenApiIds.has(String(item.id))) {
            continue;
        }

        const normTime = normalizeTimestamp(item.time);
        const rarity = Number(item.rarity || 3);
        const bucketKey = `${category}|${normTime}|${rarity}`;
        const availableSlots = remainingSlotsByBucket.get(bucketKey) || 0;

        if (availableSlots > 0) {
            remainingSlotsByBucket.set(bucketKey, availableSlots - 1);
            continue;
        }

        if (item.id) {
            seenApiIds.add(String(item.id));
        }
        merged.push(item);
    }

    return sortAndRecalculatePity(merged, category);
}

export function deduplicateWishes(records = [], category = 'character') {
    return mergeWishLists([], records, category);
}

export function mergeWishRecords(existingRecords = [], incomingRecords = [], category = 'character') {
    const records = mergeWishLists(existingRecords, incomingRecords, category);
    const addedCount = Math.max(0, records.length - existingRecords.length);
    return {
        records,
        addedCount,
        duplicateCount: Math.max(0, incomingRecords.length - addedCount),
    };
}