import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import type {
  SmokingRecord,
  SmokingRecordRepository,
} from '@/data/records/SmokingRecordRepository';
import type { SettingsRepository } from '@/data/settings/SettingsRepository';
import {
  DEFAULT_DAY_SCHEDULE,
  addDays,
  dayOf,
  dayRange,
  isSameLocalDate,
  type DaySchedule,
  type LocalDate,
} from '@/domain/habit/day';
import { groupByDay, type DayGroup } from '@/domain/habit/history';
import type { Clock } from '@/domain/shared/clock';
import { readDaySchedule } from '@/ui/useDaySchedule';

const PAGE_DAYS = 14;
const TICK_MS = 60_000;

export type HistoryStatus = 'loading' | 'ready' | 'loadFailed';

/** 오늘부터 거꾸로 14일(더 보기마다 +14일)의 기록을 하루별로 묶어 돌려준다. */
export function useHistory(
  records: SmokingRecordRepository,
  settings: SettingsRepository,
  clock: Clock,
  timeZone: string,
) {
  const [groups, setGroups] = useState<DayGroup<SmokingRecord>[]>([]);
  const [status, setStatus] = useState<HistoryStatus>('loading');
  const [today, setToday] = useState<LocalDate>(() =>
    dayOf(clock.now(), timeZone, DEFAULT_DAY_SCHEDULE),
  );

  const scheduleRef = useRef<DaySchedule>(DEFAULT_DAY_SCHEDULE);
  const todayRef = useRef<LocalDate>(today);
  const daysRef = useRef(PAGE_DAYS);
  const mounted = useRef(true);
  const requestSeq = useRef(0);

  const reload = useCallback(async () => {
    const seq = ++requestSeq.current;
    try {
      const schedule = await readDaySchedule(settings);
      scheduleRef.current = schedule;
      const now = dayOf(clock.now(), timeZone, schedule);
      const from = addDays(now, -(daysRef.current - 1));
      const rows = await records.listBetween(
        dayRange(from, timeZone, schedule).start,
        dayRange(now, timeZone, schedule).end,
      );
      // 더 나중에 시작한 읽기가 있거나 화면이 사라졌으면 버린다
      if (!mounted.current || seq !== requestSeq.current) return;
      setGroups(groupByDay(rows, { from, to: now }, timeZone, schedule));
      todayRef.current = now;
      setToday(now);
      setStatus('ready');
    } catch {
      if (!mounted.current || seq !== requestSeq.current) return;
      setStatus('loadFailed');
    }
  }, [records, settings, clock, timeZone]);

  const showMore = useCallback(() => {
    daysRef.current += PAGE_DAYS;
    void reload();
  }, [reload]);

  useEffect(() => {
    mounted.current = true;
    void reload();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void reload();
    });
    // 화면을 켜 둔 채 하루가 바뀌면(기상·취침 경계) 다시 읽는다
    const timer = setInterval(() => {
      const now = dayOf(clock.now(), timeZone, scheduleRef.current);
      if (!isSameLocalDate(now, todayRef.current)) void reload();
    }, TICK_MS);
    return () => {
      mounted.current = false;
      clearInterval(timer);
      subscription.remove();
    };
  }, [reload, clock, timeZone]);

  return { groups, status, reload, showMore, today };
}
