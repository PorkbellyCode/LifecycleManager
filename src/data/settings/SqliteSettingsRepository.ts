import { eq } from 'drizzle-orm';

import { toUtcIso, type Clock } from '@/domain/shared/clock';
import type { IdGenerator } from '@/domain/shared/id';

import type { AppDatabase } from '../database';
import { appSettings } from '../schema';
import type {
  SettingKey,
  SettingValues,
  SettingsRepository,
  StoredSetting,
} from './SettingsRepository';

export class SqliteSettingsRepository implements SettingsRepository {
  constructor(
    private readonly db: AppDatabase,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async get<K extends SettingKey>(key: K): Promise<StoredSetting<K> | undefined> {
    const row = await this.db.select().from(appSettings).where(eq(appSettings.key, key)).get();
    if (!row) return undefined;
    try {
      return { value: JSON.parse(row.value) as SettingValues[K], updatedAt: row.updatedAt };
    } catch {
      // 깨진 값은 저장된 적 없는 것으로 본다 (KeyValueSettingsRepository와 같음)
      return undefined;
    }
  }

  async set<K extends SettingKey>(key: K, value: SettingValues[K]): Promise<void> {
    const now = toUtcIso(this.clock.now());
    const json = JSON.stringify(value);
    await this.db
      .insert(appSettings)
      .values({ id: this.ids.next(), key, value: json, createdAt: now, updatedAt: now })
      .onConflictDoUpdate({ target: appSettings.key, set: { value: json, updatedAt: now } })
      .run();
  }
}
