import { useCallback, useEffect, useRef, useState } from 'react';

import {
  SMOKING_HABIT_ID,
  type SmokingRecord,
  type SmokingRecordPatch,
  type SmokingRecordRepository,
  type SmokingType,
} from '@/data/records/SmokingRecordRepository';
import {
  addDays,
  compareLocalDate,
  formatTimeOfDay,
  isSameLocalDate,
  localDateTimeParts,
  localDateTimeToInstant,
  parseTimeOfDay,
  type LocalDate,
} from '@/domain/habit/day';
import {
  MAX_QUANTITY,
  normalizeMemo,
  validateLogInput,
  type LogInputError,
} from '@/domain/habit/logInput';
import { onHabitLogged } from '@/domain/habit/onHabitLogged';
import type { SettingsRepository } from '@/data/settings/SettingsRepository';
import type { Clock } from '@/domain/shared/clock';
import { readHabitProfile } from '@/ui/useHabitProfile';

export type EditorMode = { kind: 'edit'; id: string } | { kind: 'new'; date?: LocalDate };

export type EditorStatus = 'loading' | 'ready' | 'notFound';

const PAST_DAY_DEFAULT_TIME = '21:00';

/** 기록 편집기 상태. 날짜·시각은 현재 기기 시간대의 달력 날짜·시계 시각이다. */
export function useRecordEditor(
  records: SmokingRecordRepository,
  mode: EditorMode,
  clock: Clock,
  timeZone: string,
  onDone: () => void,
  settings?: SettingsRepository,
) {
  const [status, setStatus] = useState<EditorStatus>(mode.kind === 'edit' ? 'loading' : 'ready');
  const [date, setDate] = useState<LocalDate>(() => {
    const now = localDateTimeParts(clock.now(), timeZone);
    return mode.kind === 'new' && mode.date ? mode.date : now;
  });
  const [timeText, setTimeText] = useState(() => {
    const now = localDateTimeParts(clock.now(), timeZone);
    if (mode.kind === 'new' && mode.date && !isSameLocalDate(mode.date, now)) {
      return PAST_DAY_DEFAULT_TIME;
    }
    return formatTimeOfDay(now);
  });
  const [type, setTypeState] = useState<SmokingType>('cigarette');
  const typeTouched = useRef(false);
  const setType = useCallback((t: SmokingType) => {
    typeTouched.current = true;
    setTypeState(t);
  }, []);
  const [quantity, setQuantity] = useState(1);
  const [trigger, setTrigger] = useState<string | null>(null);
  const [memo, setMemo] = useState('');
  const [errors, setErrors] = useState<LogInputError[]>([]);
  const [saveFailed, setSaveFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // 수정 모드에서 불러온 원래 기록과, 화면에 처음 보여 준 날짜·시각
  const original = useRef<SmokingRecord | null>(null);
  const initialDateTime = useRef<{ date: LocalDate; time: string } | null>(null);
  const mounted = useRef(true);
  const savingRef = useRef(false);

  useEffect(() => {
    mounted.current = true;
    let cancelled = false;
    if (mode.kind === 'edit') {
      const id = mode.id;
      (async () => {
        try {
          const found = await records.findById(id);
          if (cancelled) return;
          if (!found) {
            setStatus('notFound');
            return;
          }
          const parts = localDateTimeParts(found.occurredAt, timeZone);
          const time = formatTimeOfDay(parts);
          original.current = found;
          initialDateTime.current = { date: parts, time };
          setDate({ year: parts.year, month: parts.month, day: parts.day });
          setTimeText(time);
          setTypeState(found.type);
          setQuantity(found.quantity);
          setTrigger(found.trigger);
          setMemo(found.memo ?? '');
          setStatus('ready');
        } catch {
          if (!cancelled) setStatus('notFound');
        }
      })();
    }
    return () => {
      cancelled = true;
      mounted.current = false;
    };
    // mode는 객체라 매 렌더 새로 만들어질 수 있으니 값으로 의존한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [records, mode.kind, mode.kind === 'edit' ? mode.id : '', timeZone]);

  // 새 기록의 기본 유형은 온보딩·설정에서 고른 유형 (사용자가 먼저 바꿨으면 건드리지 않는다)
  const isNew = mode.kind === 'new';
  useEffect(() => {
    if (!isNew || !settings) return;
    let cancelled = false;
    void readHabitProfile(settings).then((profile) => {
      if (!cancelled && profile && !typeTouched.current) setTypeState(profile.type);
    });
    return () => {
      cancelled = true;
    };
  }, [isNew, settings]);

  const today = localDateTimeParts(clock.now(), timeZone);
  const canGoNext = compareLocalDate(date, today) < 0;

  const prevDate = useCallback(() => setDate((d) => addDays(d, -1)), []);
  const nextDate = useCallback(() => {
    setDate((d) =>
      compareLocalDate(d, localDateTimeParts(clock.now(), timeZone)) < 0 ? addDays(d, 1) : d,
    );
  }, [clock, timeZone]);

  const decQuantity = useCallback(() => setQuantity((q) => Math.max(1, q - 1)), []);
  const incQuantity = useCallback(() => setQuantity((q) => Math.min(MAX_QUANTITY, q + 1)), []);
  const toggleTrigger = useCallback(
    (key: string) => setTrigger((cur) => (cur === key ? null : key)),
    [],
  );

  const save = useCallback(async () => {
    if (savingRef.current) return;
    const orig = original.current;
    const initial = initialDateTime.current;

    // 날짜·시각을 건드리지 않았으면 원래 순간(초 단위 포함)을 그대로 쓴다
    let occurredAt: Date | null;
    if (orig && initial && isSameLocalDate(initial.date, date) && initial.time === timeText) {
      occurredAt = orig.occurredAt;
    } else {
      try {
        occurredAt = localDateTimeToInstant(date, parseTimeOfDay(timeText.trim()), timeZone);
      } catch {
        occurredAt = null;
      }
    }

    const found = validateLogInput({ occurredAt, quantity, memo }, clock.now());
    setErrors(found);
    setSaveFailed(false);
    if (found.length > 0 || occurredAt === null) return;

    const normalizedMemo = normalizeMemo(memo);
    savingRef.current = true;
    setSaving(true);
    try {
      if (mode.kind === 'edit') {
        if (!orig) return;
        const patch: SmokingRecordPatch = {};
        if (occurredAt.getTime() !== orig.occurredAt.getTime()) {
          patch.occurredAt = occurredAt;
          patch.timeZone = timeZone;
        }
        if (quantity !== orig.quantity) patch.quantity = quantity;
        if (type !== orig.type) patch.type = type;
        if (trigger !== orig.trigger) patch.trigger = trigger;
        if (normalizedMemo !== orig.memo) patch.memo = normalizedMemo;
        if (Object.keys(patch).length > 0) await records.update(orig.id, patch);
      } else {
        const saved = await records.add({
          occurredAt,
          quantity,
          type,
          trigger,
          memo: normalizedMemo,
          timeZone,
        });
        try {
          onHabitLogged({
            habitId: SMOKING_HABIT_ID,
            logId: saved.id,
            occurredAt: saved.occurredAt,
          });
        } catch {
          // 후속 처리(알림·보상)가 실패해도 저장은 성공이다
        }
      }
      onDone();
    } catch {
      if (mounted.current) setSaveFailed(true);
    } finally {
      savingRef.current = false;
      if (mounted.current) setSaving(false);
    }
  }, [date, timeText, timeZone, quantity, memo, type, trigger, mode.kind, records, clock, onDone]);

  const askDelete = useCallback(() => setConfirmingDelete(true), []);
  const cancelDelete = useCallback(() => setConfirmingDelete(false), []);
  const confirmDelete = useCallback(async () => {
    const orig = original.current;
    if (!orig || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await records.softDelete(orig.id);
      onDone();
    } catch {
      if (mounted.current) {
        setSaveFailed(true);
        setConfirmingDelete(false);
      }
    } finally {
      savingRef.current = false;
      if (mounted.current) setSaving(false);
    }
  }, [records, onDone]);

  return {
    status,
    date,
    canGoNext,
    timeText,
    type,
    quantity,
    trigger,
    memo,
    errors,
    saveFailed,
    saving,
    confirmingDelete,
    setTimeText,
    setType,
    setMemo,
    prevDate,
    nextDate,
    decQuantity,
    incQuantity,
    toggleTrigger,
    save,
    askDelete,
    cancelDelete,
    confirmDelete,
  };
}
