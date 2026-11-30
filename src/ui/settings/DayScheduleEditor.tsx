import { useEffect, useState } from 'react';

import { useRepositories } from '@/data/RepositoriesContext';
import { formatTimeOfDay, parseTimeOfDay } from '@/domain/habit/day';
import { validateScheduleInput, type ScheduleInputError } from '@/domain/habit/profileInput';
import { DayScheduleFields } from '@/ui/profile/DayScheduleFields';
import { readDaySchedule } from '@/ui/useDaySchedule';

import { EditorLayout } from './EditorLayout';

export function DayScheduleEditor({ onDone }: { onDone: () => void }) {
  const { settings } = useRepositories();
  const [value, setValue] = useState<{ wake: string; sleep: string } | null>(null);
  const [errors, setErrors] = useState<ScheduleInputError[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void readDaySchedule(settings).then((s) => {
      if (!cancelled) setValue({ wake: formatTimeOfDay(s.wake), sleep: formatTimeOfDay(s.sleep) });
    });
    return () => {
      cancelled = true;
    };
  }, [settings]);

  const save = async () => {
    if (!value) return;
    const found = validateScheduleInput(value.wake, value.sleep);
    setErrors(found);
    if (found.length > 0) return;
    setSaving(true);
    setSaveFailed(false);
    try {
      await settings.set('daySchedule', {
        wake: formatTimeOfDay(parseTimeOfDay(value.wake)),
        sleep: formatTimeOfDay(parseTimeOfDay(value.sleep)),
      });
    } catch {
      setSaveFailed(true);
      setSaving(false);
      return;
    }
    onDone();
  };

  return (
    <EditorLayout
      title="하루 시간"
      saving={saving || !value}
      saveFailed={saveFailed}
      onSave={() => void save()}
      onCancel={onDone}
    >
      {value ? (
        <DayScheduleFields
          wake={value.wake}
          sleep={value.sleep}
          onChange={(v) => {
            setValue(v);
            setErrors([]);
          }}
          errors={errors}
        />
      ) : null}
    </EditorLayout>
  );
}
