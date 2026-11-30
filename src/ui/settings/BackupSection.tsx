import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { summarizeBackup } from '@/data/backup/backupFormat';
import type { Clock } from '@/domain/shared/clock';
import { pickBackupFile, shareBackupFile } from '@/platform/backupFile';
import { systemClock } from '@/platform/systemClock';
import { systemTimeZone } from '@/platform/systemTimeZone';

import { lastExportedCaption } from './lastExported';
import { useBackup, type BackupFiles, type BackupMessage } from './useBackup';

type Props = {
  clock?: Clock;
  timeZone?: string;
  files?: BackupFiles;
  /** 전체 삭제가 끝난 뒤 (온보딩으로 보낸다) */
  onDeletedAll: () => void;
  /** 내보내기·가져오기가 끝난 뒤 (설정 요약을 다시 읽는다) */
  onChanged?: () => void;
};

const DEFAULT_FILES: BackupFiles = { share: shareBackupFile, pick: pickBackupFile };
const TABULAR = { fontVariant: ['tabular-nums' as const] };

const MESSAGE_TEXT: Record<Exclude<BackupMessage, { kind: 'imported' }>, string> = {
  exportFailed: '내보내지 못했어요',
  importInvalid: '이 파일은 가져올 수 없어요. 이 앱에서 내보낸 JSON 파일인지 확인해 주세요.',
  importNewer: '더 새 버전의 앱에서 만든 파일이에요. 앱을 업데이트한 뒤 가져와 주세요.',
  openFailed: '파일을 열지 못했어요',
  restoreFailed: '가져오지 못했어요. 지금 데이터는 그대로예요.',
  deleteFailed: '지우지 못했어요',
};

function messageText(m: BackupMessage): string {
  return typeof m === 'string' ? MESSAGE_TEXT[m] : `가져왔어요. 기록 ${m.recordCount}개`;
}

function ActionRow({
  label,
  tone,
  disabled,
  onPress,
}: {
  label: string;
  tone: 'primary' | 'danger';
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-12 justify-center border-b border-line py-2 active:opacity-60 ${
        disabled ? 'opacity-40' : ''
      }`}
    >
      <Text className={`text-body ${tone === 'danger' ? 'text-danger' : 'text-primary'}`}>
        {label}
      </Text>
    </Pressable>
  );
}

function CardButton({
  label,
  danger,
  onPress,
}: {
  label: string;
  danger?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      className="h-12 justify-center px-3 active:opacity-60"
    >
      <Text className={`text-body ${danger ? 'font-semibold text-danger' : 'text-primary'}`}>
        {label}
      </Text>
    </Pressable>
  );
}

export function BackupSection({
  clock = systemClock,
  timeZone,
  files = DEFAULT_FILES,
  onDeletedAll,
  onChanged,
}: Props) {
  // 고정 timeZone prop(테스트)이 있으면 그것을, 없으면 이 구역을 연 시점의 기기 시간대를 쓴다
  const [zone] = useState(() => timeZone ?? systemTimeZone());
  const b = useBackup(clock, zone, files, onDeletedAll, onChanged);
  const card = b.card;

  return (
    <View>
      <ActionRow
        label="내보내기"
        tone="primary"
        disabled={b.busy}
        onPress={() => void b.exportAll()}
      />
      <Text className="py-2 text-caption text-muted" style={TABULAR}>
        {lastExportedCaption(b.lastExportedAt, zone)}
      </Text>
      <ActionRow
        label="가져오기"
        tone="primary"
        disabled={b.busy}
        onPress={() => void b.startImport()}
      />
      <ActionRow label="전체 데이터 삭제" tone="danger" disabled={b.busy} onPress={b.askDelete} />

      {b.message ? (
        <Text accessibilityRole="alert" className="mt-3 text-body text-muted">
          {messageText(b.message)}
        </Text>
      ) : null}

      {card?.kind === 'confirmImport' ? (
        <View className="mt-4 rounded-2xl border border-line bg-fill p-4">
          <Text className="text-body font-semibold text-ink">이 파일로 바꿀까요?</Text>
          <Text className="mt-1 text-body text-ink" style={TABULAR}>
            {`기록 ${summarizeBackup(card.backup).recordCount}개 · ${summarizeBackup(
              card.backup,
            ).exportedAt.toLocaleDateString('ko-KR', {
              month: 'long',
              day: 'numeric',
              timeZone: zone,
            })} 내보냄`}
          </Text>
          <Text className="mt-2 text-caption text-muted">
            지금 있는 기록과 설정은 모두 지워지고 파일 내용으로 바뀌어요.
          </Text>
          <View className="mt-2 flex-row justify-end">
            <CardButton label="취소" onPress={b.cancelCard} />
            <CardButton label="바꾸기" danger onPress={() => void b.confirmImport()} />
          </View>
        </View>
      ) : null}

      {card?.kind === 'confirmDelete' ? (
        <View className="mt-4 rounded-2xl border border-line bg-fill p-4">
          <Text className="text-body text-ink">
            {card.step === 1
              ? '기록과 설정을 모두 지워요. 되돌릴 수 없어요. 먼저 내보내기를 해 두세요.'
              : '정말 모두 지울까요?'}
          </Text>
          {/* 2단계에서는 지우기 버튼을 왼쪽에 둔다. '계속'을 빠르게 두 번 눌러도 같은 자리의 '취소'가 눌린다 */}
          <View className="mt-2 flex-row justify-end">
            {card.step === 1 ? (
              <>
                <CardButton label="취소" onPress={b.cancelCard} />
                <CardButton label="계속" onPress={b.continueDelete} />
              </>
            ) : (
              <>
                <CardButton label="모두 지우기" danger onPress={() => void b.confirmDelete()} />
                <CardButton label="취소" onPress={b.cancelCard} />
              </>
            )}
          </View>
        </View>
      ) : null}
    </View>
  );
}
