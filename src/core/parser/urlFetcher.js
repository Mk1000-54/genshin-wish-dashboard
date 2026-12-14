import { STANDARD_5STAR_CHARACTERS, STANDARD_5STAR_WEAPONS } from '../constants/standardPool.js';

const DEFAULT_STANDARD_CHARS = STANDARD_5STAR_CHARACTERS;
const DEFAULT_STANDARD_WEAPONS = STANDARD_5STAR_WEAPONS;

const BANNER_TARGETS = [
    { category: 'character', gachaType: '301', label: '캐릭터 이벤트 기원' },
    { category: 'weapon', gachaType: '302', label: '무기 이벤트 기원' },
    { category: 'standard', gachaType: '200', label: '상시 기원' },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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
 * 붙여넣은 기원 기록 URL 유효성 검증 및 파라미터 추출
 */
export function parseGachaAuthUrl(rawUrl) {
    const cleaned = String(rawUrl || '').trim().replace(/^["']|["']$/g, '');
    if (!cleaned) {
        throw new Error('기원 기록 URL을 입력해주세요.');
    }

    let parsedUrl;
    try {
        parsedUrl = new URL(cleaned);
    } catch {
        throw new Error('올바른 URL 형식이 아닙니다. PowerShell에서 복사된 전체 주소를 붙여넣어 주세요.');
    }

    const authkey = parsedUrl.searchParams.get('authkey');
    if (!authkey) {
        throw new Error('URL에 인증키(authkey)가 포함되어 있지 않습니다. 게임 내에서 기원 기록을 먼저 열어주세요.');
    }

    return {
        authkey,
        authkeyVer: parsedUrl.searchParams.get('authkey_ver') || '1',
        signType: parsedUrl.searchParams.get('sign_type') || '2',
        authAppid: parsedUrl.searchParams.get('auth_appid') || 'webview_gacha',
        region: parsedUrl.searchParams.get('region') || 'os_asia',
        gameBiz: parsedUrl.searchParams.get('game_biz') || 'hk4e_global',
        lang: parsedUrl.searchParams.get('lang') || 'ko',
    };
}

/**
 * 호요버스 API 단일 페이지 호출 (프록시 경로 사용)
 */
async function fetchGachaLogPage(authParams, gachaType, page, endId) {
    const query = new URLSearchParams({
        authkey_ver: authParams.authkeyVer,
        signType: authParams.signType,
        auth_appid: authParams.authAppid,
        init_type: '301',
        gacha_id: '0',
        lang: authParams.lang,
        device_type: 'pc',
        region: authParams.region,
        authkey: authParams.authkey,
        game_biz: authParams.gameBiz,
        gacha_type: gachaType,
        page: String(page),
        size: '20',
        end_id: String(endId),
    });

    const localProxyUrl = `/api/hoyoverse/gacha_info/api/getGachaLog?${query.toString()}`;
    const response = await fetch(localProxyUrl);

    if (!response.ok) {
        throw new Error(`API 통신 오류 (HTTP ${response.status})`);
    }

    const json = await response.json();

    if (json.retcode === -101) {
        throw new Error('인증키(authkey)가 만료되었습니다. 원신에서 기원 기록 페이지를 다시 연 후 스크립트를 재실행해 주세요.');
    }
    if (json.retcode === -100) {
        throw new Error('유효하지 않은 인증키입니다. 주소 전체가 빠짐없이 복사되었는지 확인해 주세요.');
    }
    if (json.retcode === -110) {
        return { retry: true };
    }
    if (json.retcode !== 0) {
        throw new Error(json.message || `호요버스 API 오류 (코드: ${json.retcode})`);
    }

    return { retry: false, list: json.data?.list || [] };
}

/**
 * 수집된 원본 API 레코드를 대시보드 표준 Wish 객체로 변환 (오래된 순 정렬 및 pity 계산)
 * 동일 10연차(동일 timestamp) 내에서도 BigInt(id) 오름차순으로 실제 추출 순서를 보장
 */
function normalizeFetchedItems(rawItems, category) {
    const sorted = [...rawItems].sort((a, b) => {
        const timeDiff = new Date(a.time).getTime() - new Date(b.time).getTime();
        if (timeDiff !== 0) return timeDiff;
        return compareWishIds(a.id, b.id);
    });

    let pity5 = 0;
    let pity4 = 0;

    return sorted.map((item) => {
        pity5 += 1;
        pity4 += 1;

        const rarity = Number(item.rank_type);
        const name = item.name;
        const itemType = item.item_type;

        let isStandard = false;
        let isFeatured = false;

        if (rarity === 5) {
            if (category === 'character') {
                isStandard = DEFAULT_STANDARD_CHARS.has(name);
                isFeatured = !isStandard;
            } else if (category === 'weapon') {
                isStandard = DEFAULT_STANDARD_WEAPONS.has(name);
                isFeatured = !isStandard;
            } else {
                isStandard = true;
            }
        }

        const record = {
            id: String(item.id),
            category,
            gachaType: String(item.gacha_type),
            name,
            itemType,
            rarity,
            time: item.time,
            pity: rarity === 5 ? pity5 : rarity === 4 ? pity4 : 1,
            isFeatured,
            isStandard,
        };

        if (rarity === 5) pity5 = 0;
        if (rarity === 4) pity4 = 0;

        return record;
    });
}

/**
 * 전체 배너(캐릭터, 무기, 상시) 기원 기록 일괄 수집
 */
export async function fetchAllWishesFromUrl(rawUrl, onProgress) {
    const authParams = parseGachaAuthUrl(rawUrl);
    const result = {
        character: [],
        weapon: [],
        standard: [],
    };

    for (const banner of BANNER_TARGETS) {
        let page = 1;
        let endId = '0';
        const collected = [];

        while (true) {
            if (onProgress) {
                onProgress({
                    category: banner.category,
                    label: banner.label,
                    page,
                    count: collected.length,
                });
            }

            const res = await fetchGachaLogPage(authParams, banner.gachaType, page, endId);

            if (res.retry) {
                await sleep(1200);
                continue;
            }

            const list = res.list;
            if (!list || list.length === 0) break;

            collected.push(...list);
            endId = list[list.length - 1].id;
            page += 1;

            await sleep(350);
        }

        result[banner.category] = normalizeFetchedItems(collected, banner.category);
    }

    return result;
}