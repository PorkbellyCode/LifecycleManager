import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { RepositoriesContext } from '@/data/RepositoriesContext';
import { serializeBackup, parseBackup } from '@/data/backup/backupFormat';
import { KeyValueBackupRepository } from '@/data/backup/KeyValueBackupRepository';
import { KeyValueSmokingRecordRepository } from '@/data/records/KeyValueSmokingRecordRepository';
import {
  KeyValueSettingsRepository,
  createMemoryStorage,
} from '@/data/settings/KeyValueSettingsRepository';
import { FixedClock } from '@/domain/shared/clock';
import { SequentialIdGenerator } from '@/domain/shared/id';

import { BackupSection } from './BackupSection';

const TZ = 'Asia/Seoul';
const NOW = new Date('2026-11-30T05:05:00.000Z'); // 서울 14:05
const range: [Date, Date] = [new Date('2026-01-01T00:00:00Z'), new Date('2027-01-01T00:00:00Z')];

function makeStore(prefix: string) {
  const clock = new FixedClock(NOW);
  const storage = createMemoryStorage();
  const ids = new SequentialIdGenerator(prefix);
  return {
    clock,
    settings: new KeyValueSettingsRepository(storage, clock),
    records: new KeyValueSmokingRecordRepository(storage, clock, ids),
    backup: new KeyValueBackupRepository(storage, clock, ids),
  };
}

type Files = NonNullable<React.ComponentProps<typeof BackupSection>['files']>;

async function setup(files: Partial<Files> = {}) {
  const store = makeStore('a');
  const fakeFiles = {
    share: jest.fn<ReturnType<Files['share']>, Parameters<Files['share']>>(async () => {}),
    pick: jest.fn<ReturnType<Files['pick']>, Parameters<Files['pick']>>(async () => null),
    ...files,
  } as Files;
  const onDeletedAll = jest.fn();
  const onChanged = jest.fn();
  await render(
    <RepositoriesContext.Provider
      value={{ settings: store.settings, records: store.records, backup: store.backup }}
    >
      <BackupSection
        clock={store.clock}
        timeZone={TZ}
        files={fakeFiles}
        onDeletedAll={onDeletedAll}
        onChanged={onChanged}
      />
    </RepositoriesContext.Provider>,
  );
  return { store, files: fakeFiles, onDeletedAll, onChanged };
}

/** 다른 저장소에서 기록 2개를 만들어 내보낸 파일 텍스트 */
async function makeBackupText(): Promise<string> {
  const other = makeStore('b');
  await other.records.add({ timeZone: TZ });
  await other.records.add({ timeZone: TZ, quantity: 2 });
  await other.settings.set('daySchedule', { wake: '06:00', sleep: '00:30' });
  return serializeBackup(await other.backup.exportAll());
}

describe('BackupSection', () => {
  it('exports and remembers date', async () => {
    const { store, files, onChanged } = await setup();
    expect(await screen.findByText('아직 내보낸 적 없어요')).toBeOnTheScreen();
    await store.records.add({ timeZone: TZ });
    await fireEvent.press(screen.getByRole('button', { name: '내보내기' }));
    await waitFor(() => expect(files.share).toHaveBeenCalledTimes(1));
    const [name, text] = jest.mocked(files.share).mock.calls[0]!;
    expect(name).toBe('lifecycle-backup-20261130-1405.json');
    expect(parseBackup(text).ok).toBe(true);
    expect(await screen.findByText('마지막 내보내기: 11월 30일 14:05')).toBeOnTheScreen();
    expect((await store.settings.get('lastExportedAt'))?.value).toBe('2026-11-30T05:05:00.000Z');
    expect(onChanged).toHaveBeenCalled();
  });

  it('export failure', async () => {
    const { store } = await setup({ share: jest.fn().mockRejectedValue(new Error('no share')) });
    await fireEvent.press(await screen.findByRole('button', { name: '내보내기' }));
    expect(await screen.findByText('내보내지 못했어요')).toBeOnTheScreen();
    expect(await store.settings.get('lastExportedAt')).toBeUndefined();
  });

  it('import replaces data after confirm', async () => {
    const text = await makeBackupText();
    const { store, onChanged } = await setup({ pick: jest.fn().mockResolvedValue(text) });
    await store.records.add({ timeZone: TZ, memo: '지금 것' });
    await fireEvent.press(await screen.findByRole('button', { name: '가져오기' }));
    expect(await screen.findByText('이 파일로 바꿀까요?')).toBeOnTheScreen();
    expect(screen.getByText('기록 2개 · 11월 30일 내보냄')).toBeOnTheScreen();
    expect(
      screen.getByText('지금 있는 기록과 설정은 모두 지워지고 파일 내용으로 바뀌어요.'),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: '바꾸기' }));
    expect(await screen.findByText('가져왔어요. 기록 2개')).toBeOnTheScreen();
    const list = await store.records.listBetween(...range);
    expect(list).toHaveLength(2);
    expect(list.map((r) => r.memo)).not.toContain('지금 것');
    expect((await store.settings.get('daySchedule'))?.value).toEqual({
      wake: '06:00',
      sleep: '00:30',
    });
    // 파일에 온보딩 완료 표시가 없어도 앱이 다시 온보딩으로 가지 않게 한다
    expect((await store.settings.get('onboardingCompletedAt'))?.value).toBe(
      '2026-11-30T05:05:00.000Z',
    );
    expect(onChanged).toHaveBeenCalled();
  });

  it('keeps the onboarding date from the file', async () => {
    const other = makeStore('b');
    await other.settings.set('onboardingCompletedAt', '2026-01-02T00:00:00.000Z');
    const text = serializeBackup(await other.backup.exportAll());
    const { store } = await setup({ pick: jest.fn().mockResolvedValue(text) });
    await fireEvent.press(await screen.findByRole('button', { name: '가져오기' }));
    await fireEvent.press(await screen.findByRole('button', { name: '바꾸기' }));
    await screen.findByText('가져왔어요. 기록 0개');
    expect((await store.settings.get('onboardingCompletedAt'))?.value).toBe(
      '2026-01-02T00:00:00.000Z',
    );
  });

  it('shows failure when restore fails and keeps data', async () => {
    const text = await makeBackupText();
    const { store } = await setup({ pick: jest.fn().mockResolvedValue(text) });
    await store.records.add({ timeZone: TZ });
    jest.spyOn(store.backup, 'restoreAll').mockRejectedValue(new Error('boom'));
    await fireEvent.press(await screen.findByRole('button', { name: '가져오기' }));
    await fireEvent.press(await screen.findByRole('button', { name: '바꾸기' }));
    expect(
      await screen.findByText('가져오지 못했어요. 지금 데이터는 그대로예요.'),
    ).toBeOnTheScreen();
    expect(await store.records.listBetween(...range)).toHaveLength(1);
  });

  it('cancel import keeps data', async () => {
    const text = await makeBackupText();
    const { store } = await setup({ pick: jest.fn().mockResolvedValue(text) });
    await store.records.add({ timeZone: TZ });
    await fireEvent.press(await screen.findByRole('button', { name: '가져오기' }));
    await fireEvent.press(await screen.findByRole('button', { name: '취소' }));
    expect(screen.queryByText('이 파일로 바꿀까요?')).toBeNull();
    expect(await store.records.listBetween(...range)).toHaveLength(1);
  });

  it('rejects broken file', async () => {
    const pick = jest.fn();
    const { store } = await setup({ pick });
    await store.records.add({ timeZone: TZ });
    const msg = '이 파일은 가져올 수 없어요. 이 앱에서 내보낸 JSON 파일인지 확인해 주세요.';

    pick.mockResolvedValueOnce('hello');
    await fireEvent.press(await screen.findByRole('button', { name: '가져오기' }));
    expect(await screen.findByText(msg)).toBeOnTheScreen();
    expect(screen.queryByText('이 파일로 바꿀까요?')).toBeNull();

    pick.mockResolvedValueOnce(
      JSON.stringify({ format: 'lifecycle-manager-backup', schemaVersion: 2 }),
    );
    await fireEvent.press(screen.getByRole('button', { name: '가져오기' }));
    expect(
      await screen.findByText(
        '더 새 버전의 앱에서 만든 파일이에요. 앱을 업데이트한 뒤 가져와 주세요.',
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByText(msg)).toBeNull();

    pick.mockRejectedValueOnce(new Error('read'));
    await fireEvent.press(screen.getByRole('button', { name: '가져오기' }));
    expect(await screen.findByText('파일을 열지 못했어요')).toBeOnTheScreen();

    expect(await store.records.listBetween(...range)).toHaveLength(1);
  });

  it('picker cancel does nothing', async () => {
    await setup({ pick: jest.fn().mockResolvedValue(null) });
    await fireEvent.press(await screen.findByRole('button', { name: '가져오기' }));
    expect(screen.queryByText('이 파일로 바꿀까요?')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('delete needs two confirmations', async () => {
    const { store, onDeletedAll } = await setup();
    await store.records.add({ timeZone: TZ });
    await fireEvent.press(await screen.findByRole('button', { name: '전체 데이터 삭제' }));
    expect(
      screen.getByText('기록과 설정을 모두 지워요. 되돌릴 수 없어요. 먼저 내보내기를 해 두세요.'),
    ).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: '취소' }));
    expect(await store.records.listBetween(...range)).toHaveLength(1);
    expect(onDeletedAll).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: '전체 데이터 삭제' }));
    await fireEvent.press(screen.getByRole('button', { name: '계속' }));
    expect(screen.getByText('정말 모두 지울까요?')).toBeOnTheScreen();
    expect(await store.records.listBetween(...range)).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: '모두 지우기' }));
    await waitFor(() => expect(onDeletedAll).toHaveBeenCalledTimes(1));
    expect(await store.records.listBetween(...range)).toHaveLength(0);
  });

  it('second step puts 취소 where 계속 was (double tap cannot delete)', async () => {
    await setup();
    await fireEvent.press(await screen.findByRole('button', { name: '전체 데이터 삭제' }));
    const stepOne = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
    expect(stepOne.slice(-2)).toEqual(['취소', '계속']);
    await fireEvent.press(screen.getByRole('button', { name: '계속' }));
    const stepTwo = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
    expect(stepTwo.slice(-2)).toEqual(['모두 지우기', '취소']);
  });

  it('delete failure is shown and does not navigate', async () => {
    const { store, onDeletedAll } = await setup();
    jest.spyOn(store.backup, 'deleteAll').mockRejectedValue(new Error('boom'));
    await fireEvent.press(await screen.findByRole('button', { name: '전체 데이터 삭제' }));
    await fireEvent.press(screen.getByRole('button', { name: '계속' }));
    await fireEvent.press(screen.getByRole('button', { name: '모두 지우기' }));
    expect(await screen.findByText('지우지 못했어요')).toBeOnTheScreen();
    expect(onDeletedAll).not.toHaveBeenCalled();
  });
});
