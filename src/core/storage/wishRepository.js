const STORAGE_KEY = 'genshin_wish_dashboard_v1';

const DEFAULT_STATE = {
    wishes: {
        character: [],
        weapon: [],
        standard: [],
    },
    weaponLossOffset: 0,
    firstCharGuaranteedItemKey: null, // 기록상 가장 오래된 첫 5성이 이전 픽뚫 이월 '확천'인지 여부
    manualRadianceIds: [],          // 플레이어가 수동 지정한 별빛포착(별포) 5성 식별자 목록
    manualNormalIds: [],            // 플레이어가 수동 지정한 일반 반천 5성 식별자 목록
    manualWeaponOrbitIds: [],
    lastUpdated: null,
};

export function loadDashboardData() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return structuredClone(DEFAULT_STATE);
        const parsed = JSON.parse(raw);
        return {
            ...structuredClone(DEFAULT_STATE),
            ...parsed,
        };
    } catch (err) {
        console.error('로컬 데이터 로드 실패:', err);
        return structuredClone(DEFAULT_STATE);
    }
}

export function saveDashboardData(state) {
    try {
        const payload = {
            ...state,
            lastUpdated: new Date().toISOString(),
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
        return payload;
    } catch (err) {
        console.error('로컬 데이터 저장 실패:', err);
        return state;
    }
}

export function resetDashboardData() {
    localStorage.removeItem(STORAGE_KEY);
    return structuredClone(DEFAULT_STATE);
}