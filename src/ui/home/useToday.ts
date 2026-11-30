import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import {
  SMOKING_HABIT_ID,
  type SmokingRecord,
  type SmokingRecordRepository,
} from '@/data/records/SmokingRecordRepository';
import type { HabitProfile, SettingsRepository } from '@/data/settings/SettingsRepository';
import {
  DEFAULT_DAY_SCHEDULE,
  dayOf,
  dayRange,
  isSameLocalDate,
  type DaySchedule,
  type LocalDate,
} from '@/domain/habit/day';
import { onHabitLogged } from '@/domain/habit/onHabitLogged';
import type { Clock } from '@/domain/shared/clock';
import { readDaySchedule } from '@/ui/useDaySchedule';
import { readHabitProfile } from '@/ui/useHabitProfile';

const TICK_MS = 60_000;
const UNDO_MS = 5_000;

export type TodayStatus = 'loading' | 'ready' | 'loadFailed';

/** 오늘(사용자의 기상·취침 기준 하루) 기록과 기록하기·되돌리기. */
export function useToday(
  records: SmokingRecordRepository,
  settings: SettingsRepository,
  clock: Clock,
  timeZone: string,
) {
  const [day, setDay] = useState<LocalDate>(() =>
    dayOf(clock.now(), timeZone, DEFAULT_DAY_SCHEDULE),
  );
  const [list, setList] = useState<SmokingRecord[]>([]);
  const [status, setStatus] = useState<TodayStatus>('loading');
  const [saveFailed, setSaveFailed] = useState(false);
  const [lastLoggedId, setLastLoggedId] = useState<string | null>(null);

  const scheduleRef = useRef<DaySchedule>(DEFAULT_DAY_SCHEDULE);
  const profileRef = useRef<HabitProfile | null>(null);
  const dayRef = useRef<LocalDate>(day);
  const mounted = useRef(true);
  const requestSeq = useRef(0);
  const addSeq = useRef(0);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearUndoTimer = useCallback(() => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = null;
  }, []);

  const reload = useCallback(
    async (target: LocalDate) => {
      const seq = ++requestSeq.current;
      const { start, end } = dayRange(target, timeZone, scheduleRef.current);
      try {
        const rows = await records.listBetween(start, end);
        if (!mounted.current || seq !== requestSeq.current) return;
        setList(rows);
        setStatus('ready');
      } catch {
        if (!mounted.current || seq !== requestSeq.current) return;
        setStatus('loadFailed');
      }
    },
    [records, timeZone],
  );

  /** 지금 시각 기준 하루를 다시 계산한다. 바뀌었으면 true. */
  const syncDay = useCallback((): boolean => {
    const today = dayOf(clock.now(), timeZone, scheduleRef.current);
    if (isSameLocalDate(today, dayRef.current)) return false;
    dayRef.current = today;
    setDay(today);
    setLastLoggedId(null);
    return true;
  }, [clock, timeZone]);

  useEffect(() => {
    mounted.current = true;
    let cancelled = false;
    (async () => {
      scheduleRef.current = await readDaySchedule(settings);
      profileRef.current = await readHabitProfile(settings);
      if (cancelled) return;
      const today = dayOf(clock.now(), timeZone, scheduleRef.current);
      dayRef.current = today;
      setDay(today);
      await reload(today);
    })();

    const refresh = () => {
      if (syncDay()) void reload(dayRef.current);
    };
    const timer = setInterval(refresh, TICK_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });

    return () => {
      cancelled = true;
      mounted.current = false;
      clearInterval(timer);
      subscription.remove();
      clearUndoTimer();
      setLastLoggedId(null);
    };
  }, [settings, clock, timeZone, reload, syncDay, clearUndoTimer]);

  // 처음 진입은 위 effect가 읽으므로 건너뛰고, 편집 화면에서 돌아오는 등 다시 포커스될 때만 읽는다
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      void (async () => {
        // 설정 화면에서 기상·취침·유형을 바꿨을 수 있으니 다시 읽는다
        const [schedule, profile] = await Promise.all([
          readDaySchedule(settings),
          readHabitProfile(settings),
        ]);
        if (!mounted.current) return;
        scheduleRef.current = schedule;
        profileRef.current = profile;
        syncDay();
        void reload(dayRef.current);
      })();
    }, [settings, syncDay, reload]),
  );

  const add = useCallback(async () => {
    const seq = ++addSeq.current;
    setSaveFailed(false);
    try {
      const saved = await records.add({ timeZone, type: profileRef.current?.type });
      if (!mounted.current) return;
      try {
        onHabitLogged({ habitId: SMOKING_HABIT_ID, logId: saved.id, occurredAt: saved.occurredAt });
      } catch {
        // 후속 처리(알림·보상)가 실패해도 저장은 성공이다
      }
      syncDay();
      await reload(dayRef.current);
      // 더 나중에 누른 기록이 있으면 되돌리기 대상·타이머는 그쪽이 가진다
      if (!mounted.current || seq !== addSeq.current) return;
      setLastLoggedId(saved.id);
      clearUndoTimer();
      undoTimer.current = setTimeout(() => {
        undoTimer.current = null;
        if (mounted.current) setLastLoggedId(null);
      }, UNDO_MS);
    } catch {
      if (mounted.current) setSaveFailed(true);
    }
  }, [records, timeZone, reload, syncDay, clearUndoTimer]);

  const undo = useCallback(async () => {
    if (!lastLoggedId) return;
    const id = lastLoggedId;
    clearUndoTimer();
    setLastLoggedId(null);
    try {
      await records.softDelete(id);
      syncDay();
      await reload(dayRef.current);
    } catch {
      if (mounted.current) setSaveFailed(true);
    }
  }, [lastLoggedId, records, reload, syncDay, clearUndoTimer]);

  return { day, records: list, status, saveFailed, canUndo: lastLoggedId !== null, add, undo };
}
