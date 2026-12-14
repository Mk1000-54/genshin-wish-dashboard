import * as XLSX from 'xlsx';
import { isStandard5Star } from '../constants/standardPool.js';

const SHEET_MAP = {
    character: 'Character Event',
    weapon: 'Weapon Event',
    standard: 'Standard',
};

function pad2(n) {
    return String(n).padStart(2, '0');
}

function parseExcelTimestamp(rawTime) {
    if (typeof rawTime === 'number' && Number.isFinite(rawTime)) {
        const parsed = XLSX.SSF?.parse_date_code?.(rawTime);
        if (parsed && parsed.y && parsed.m && parsed.d) {
            return `${parsed.y}-${pad2(parsed.m)}-${pad2(parsed.d)} ${pad2(parsed.H)}:${pad2(parsed.M)}:${pad2(parsed.S)}`;
        }
    }
    return String(rawTime ?? '')
        .trim()
        .replace('T', ' ')
        .slice(0, 19);
}

function normalizeItemType(rawType) {
    const t = String(rawType ?? '').trim().toLowerCase();
    if (t === 'character' || t === '캐릭터' || t === '角色' || t === 'キャラクター') {
        return '캐릭터';
    }
    return '무기';
}

/**
 * 페이몬 모에 엑셀(.xlsx) File, Blob, ArrayBuffer, Uint8Array를 파싱하여 배너별 표준 기원 배열로 반환
 */
export async function parsePaimonMoeExcel(input) {
    let rawBuffer = input;
    if (input && typeof input.arrayBuffer === 'function') {
        rawBuffer = await input.arrayBuffer();
    }

    const data = rawBuffer instanceof ArrayBuffer ? new Uint8Array(rawBuffer) : rawBuffer;
    const workbook = XLSX.read(data, { type: 'array' });

    const result = {
        character: [],
        weapon: [],
        standard: [],
    };

    for (const [category, sheetName] of Object.entries(SHEET_MAP)) {
        const sheet = workbook.Sheets[sheetName];
        if (!sheet) continue;

        const rawRows = XLSX.utils.sheet_to_json(sheet);
        result[category] = normalizeWishRows(rawRows, category);
    }

    return result;
}

export const parsePaimonExcelFile = parsePaimonMoeExcel;

/**
 * 시트 행 데이터를 시간순(오래된 순 -> 최신 순)으로 정렬하고 스택/픽뚫 여부를 계산
 * 동일 초(10연차 동시 출현) 내에서는 #Roll 번호 및 시트 행 순서로 추출 순서를 유지
 */
export function normalizeWishRows(rows, category) {
    const mapped = rows
        .map((row, idx) => {
            const rarity = Number(row['⭐'] ?? row['Rarity'] ?? row['Rank'] ?? 3);
            const name = String(row['Name'] ?? '').trim();
            const time = parseExcelTimestamp(row['Time']);
            const type = String(row['Type'] ?? '').trim();
            const banner = String(row['Banner'] ?? '').trim();
            const parsedRoll = Number(row['#Roll']);
            const rollNum = Number.isFinite(parsedRoll) && parsedRoll > 0 ? parsedRoll : idx + 1;
            const rawPity = Number(row['Pity'] ?? 0);

            return {
                originalIndex: idx,
                category,
                type,
                itemType: normalizeItemType(type),
                name,
                time,
                rarity,
                pity: rawPity,
                rollNum,
                banner,
            };
        })
        .filter((item) => item.name && item.time);

    mapped.sort((a, b) => {
        if (a.time !== b.time) {
            return a.time < b.time ? -1 : 1;
        }
        if (a.rollNum !== b.rollNum) {
            return a.rollNum - b.rollNum;
        }
        return a.originalIndex - b.originalIndex;
    });

    let pity5 = 0;
    let pity4 = 0;
    let hasSeen5 = false;
    let hasSeen4 = false;
    const slotOccurrenceMap = new Map();

    return mapped.map((item) => {
        pity5 += 1;
        pity4 += 1;

        const occKey = `${category}|${item.time}|${item.rarity}`;
        const occIndex = (slotOccurrenceMap.get(occKey) || 0) + 1;
        slotOccurrenceMap.set(occKey, occIndex);

        let computedPity = 1;
        if (item.rarity === 5) {
            computedPity = !hasSeen5 && item.pity > pity5 && item.pity <= 90 ? item.pity : pity5;
            pity5 = 0;
            hasSeen5 = true;
        } else if (item.rarity === 4) {
            computedPity = !hasSeen4 && item.pity > pity4 && item.pity <= 10 ? item.pity : pity4;
            pity4 = 0;
            hasSeen4 = true;
        }

        const isStandard = item.rarity === 5 ? isStandard5Star(item.name, category) : false;

        return {
            uid: `${category}|${item.time}|${item.rarity}|${occIndex}`,
            category,
            type: item.type,
            itemType: item.itemType,
            name: item.name,
            time: item.time,
            rarity: item.rarity,
            pity: computedPity,
            rollNum: item.rollNum,
            banner: item.banner,
            isStandard,
            isFeatured: item.rarity === 5 ? !isStandard : false,
        };
    });
}