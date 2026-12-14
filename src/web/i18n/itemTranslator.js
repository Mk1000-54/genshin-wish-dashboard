import { ITEM_CATALOG } from '../../core/constants/itemCatalog.js';

export { ITEM_CATALOG as ITEM_NAME_GROUPS };

function normalizeLookupKey(raw) {
    return String(raw ?? '')
        .normalize('NFKC')
        .replace(/[\u2018\u2019\u02BC`´]/g, "'")
        .replace(/[\u2013\u2014]/g, '-')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
}

const LOOKUP_MAP = new Map();
ITEM_CATALOG.forEach((group) => {
    const keys = [group.ko, group.en, group.zh, group.ja, ...(group.aliases || [])];
    const seenInGroup = new Set();

    keys.forEach((alias) => {
        const normalized = normalizeLookupKey(alias);
        if (!normalized || seenInGroup.has(normalized)) return;
        seenInGroup.add(normalized);

        if (import.meta?.env?.DEV && LOOKUP_MAP.has(normalized)) {
            console.warn('[itemTranslator] Duplicate lookup key detected:', normalized, group);
        }
        LOOKUP_MAP.set(normalized, group);
    });
});

export function translateItemName(rawName, lang = 'ko') {
    if (!rawName) return '';
    const trimmed = String(rawName).trim();
    const matched = LOOKUP_MAP.get(normalizeLookupKey(trimmed));
    if (!matched) return trimmed;
    return matched[lang] || matched.ko || trimmed;
}