import { toUtcIso, type Clock } from '@/domain/shared/clock';

import type {
  SettingKey,
  SettingValues,
  SettingsRepository,
  StoredSetting,
} from './SettingsRepository';

/** localStorage와 같은 모양의 문자열 저장소 */
export type KeyValueStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

const PREFIX = 'lifecycle.settings.';

/**
 * 웹 미리보기용 설정 저장소 (브라우저 localStorage).
 * expo-sqlite 웹 버전은 특수한 서버 헤더(COOP/COEP)와 wasm 파일이 필요해 미리보기 페이지에서 돌지 않는다.
 * 그래서 웹에서만 이 구현을 끼운다. 실제 앱(iPhone)은 SqliteSettingsRepository를 쓴다.
 */
export class KeyValueSettingsRepository implements SettingsRepository {
  constructor(
    private readonly storage: KeyValueStorage,
    private readonly clock: Clock,
  ) {}

  async get<K extends SettingKey>(key: K): Promise<StoredSetting<K> | undefined> {
    const raw = this.storage.getItem(PREFIX + key);
    if (raw == null) return undefined;
    try {
      return JSON.parse(raw) as StoredSetting<K>;
    } catch {
      return undefined;
    }
  }

  async set<K extends SettingKey>(key: K, value: SettingValues[K]): Promise<void> {
    const stored: StoredSetting<K> = { value, updatedAt: toUtcIso(this.clock.now()) };
    this.storage.setItem(PREFIX + key, JSON.stringify(stored));
  }
}

/** 저장소를 못 쓰는 환경(비공개 창 등)용 메모리 저장소 */
export function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}
