import type { SmokingType } from '../records/SmokingRecordRepository';

/** 온보딩·설정에서 정하는 평소 습관 */
export type HabitProfile = { usualDailyQuantity: number; type: SmokingType };

/**
 * 앱 설정의 키와 값 타입. 키를 추가할 때 여기에 적는다.
 * (W05에서 기상·취침 시간 등이 들어온다)
 */
export type SettingValues = {
  /** 개발용: 저장이 앱 재시작 뒤에도 남는지 확인하는 메모 (W02) */
  devMemo: string;
  /**
   * 하루의 기준이 되는 기상·취침 시각 ("HH:MM", 24시간제).
   * W05 온보딩에서 사용자가 정한다. 그 전에는 홈이 domain의 DEFAULT_DAY_SCHEDULE을 쓴다.
   */
  daySchedule: { wake: string; sleep: string };
  /** 평소 하루 평균 수량과 유형 (온보딩·설정) */
  habitProfile: HabitProfile;
  /** 온보딩을 마친 시각 (UTC ISO). 없으면 온보딩 전 */
  onboardingCompletedAt: string;
  /** 마지막으로 데이터를 내보낸 시각 (UTC ISO) */
  lastExportedAt: string;
};

export type SettingKey = keyof SettingValues;

/** 모든 설정 키 (백업·복원이 돈다). SettingValues에 키를 더하면 여기도 고친다. */
export const SETTING_KEYS: readonly SettingKey[] = [
  'devMemo',
  'daySchedule',
  'habitProfile',
  'onboardingCompletedAt',
  'lastExportedAt',
];

export type StoredSetting<K extends SettingKey> = {
  value: SettingValues[K];
  /** 마지막으로 바꾼 시각 (UTC ISO) */
  updatedAt: string;
};

/**
 * 설정 저장소. 화면은 이 인터페이스만 알고, 실제 저장 방식(SQLite 등)은 모른다.
 */
export interface SettingsRepository {
  get<K extends SettingKey>(key: K): Promise<StoredSetting<K> | undefined>;
  set<K extends SettingKey>(key: K, value: SettingValues[K]): Promise<void>;
}
