import { useEffect, useState } from 'react';

import { useRepositories } from '@/data/RepositoriesContext';
import type { HabitProfile } from '@/data/settings/SettingsRepository';
import { HabitProfileFields } from '@/ui/profile/HabitProfileFields';
import { DEFAULT_HABIT_PROFILE, readHabitProfile } from '@/ui/useHabitProfile';

import { EditorLayout } from './EditorLayout';

export function HabitProfileEditor({ onDone }: { onDone: () => void }) {
  const { settings } = useRepositories();
  const [profile, setProfile] = useState<HabitProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void readHabitProfile(settings).then((p) => {
      if (!cancelled) setProfile(p ?? DEFAULT_HABIT_PROFILE);
    });
    return () => {
      cancelled = true;
    };
  }, [settings]);

  const save = async () => {
    if (!profile) return;
    setSaving(true);
    setSaveFailed(false);
    try {
      await settings.set('habitProfile', profile);
    } catch {
      setSaveFailed(true);
      setSaving(false);
      return;
    }
    onDone();
  };

  return (
    <EditorLayout
      title="내 습관"
      saving={saving || !profile}
      saveFailed={saveFailed}
      onSave={() => void save()}
      onCancel={onDone}
    >
      {profile ? <HabitProfileFields value={profile} onChange={setProfile} /> : null}
    </EditorLayout>
  );
}
