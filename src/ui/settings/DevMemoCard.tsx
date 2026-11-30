import { useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { useRepositories } from '@/data/RepositoriesContext';
import type { StoredSetting } from '@/data/settings/SettingsRepository';
import { colors } from '@/ui/tokens';

function formatSavedAt(iso: string): string {
  return new Date(iso).toLocaleString('ko-KR', {
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/**
 * 개발용 (W02): 값을 저장하고 앱을 완전히 껐다 켜도 남는지 확인한다.
 */
export function DevMemoCard() {
  const { settings } = useRepositories();
  const [draft, setDraft] = useState('');
  const [saved, setSaved] = useState<StoredSetting<'devMemo'> | undefined>();
  const [loaded, setLoaded] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | undefined>();

  useEffect(() => {
    let active = true;
    settings
      .get('devMemo')
      .then((stored) => {
        if (!active) return;
        setSaved(stored);
        setDraft(stored?.value ?? '');
      })
      .catch(() => {
        if (active) setErrorMessage('불러오지 못했어요');
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [settings]);

  async function save() {
    try {
      await settings.set('devMemo', draft);
      setSaved(await settings.get('devMemo'));
      setErrorMessage(undefined);
    } catch {
      setErrorMessage('저장하지 못했어요');
    }
  }

  return (
    <View className="mt-8 rounded-3xl border-[3px] border-dashed border-ink bg-card px-4 py-4">
      <Text className="text-caption font-bold uppercase tracking-widest text-muted">
        개발용 · 저장 테스트
      </Text>
      <Text className="mt-1 text-body text-ink">
        메모를 저장하고 앱을 완전히 껐다 켜 보세요. 값이 남아 있으면 성공!
      </Text>

      <TextInput
        accessibilityLabel="테스트 메모"
        className="mt-3 rounded-2xl border-2 border-ink bg-cream px-4 py-3 text-body text-ink"
        placeholder="아무 말이나 적어 보세요"
        placeholderTextColor={colors.muted}
        value={draft}
        onChangeText={setDraft}
        editable={loaded}
      />

      <Pressable
        accessibilityRole="button"
        onPress={save}
        disabled={!loaded}
        className="mt-3 items-center rounded-2xl border-2 border-ink bg-pink py-3 active:opacity-80"
      >
        <Text className="text-body font-black text-card">저장하기</Text>
      </Pressable>

      <Text className="mt-3 text-body text-muted">
        {saved
          ? `저장된 값: “${saved.value}” · ${formatSavedAt(saved.updatedAt)}`
          : loaded
            ? '아직 저장된 값이 없어요'
            : '불러오는 중…'}
      </Text>

      {errorMessage ? (
        <Text accessibilityRole="alert" className="mt-2 text-body font-bold text-pink">
          {errorMessage}
        </Text>
      ) : null}
    </View>
  );
}
