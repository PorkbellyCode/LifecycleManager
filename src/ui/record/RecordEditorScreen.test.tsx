import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { RepositoriesContext } from '@/data/RepositoriesContext';
import type { BackupRepository } from '@/data/backup/BackupRepository';
import type {
  SmokingRecord,
  SmokingRecordRepository,
} from '@/data/records/SmokingRecordRepository';
import type { SettingsRepository } from '@/data/settings/SettingsRepository';
import { FixedClock } from '@/domain/shared/clock';

import { RecordEditorScreen } from './RecordEditorScreen';

const TZ = 'Asia/Seoul';
const clock = new FixedClock(new Date('2026-11-30T05:00:00Z')); // 서울 14:00

const r1: SmokingRecord = {
  id: 'r1',
  occurredAt: new Date('2026-11-30T03:00:00Z'), // 서울 12:00
  recordedAt: new Date('2026-11-30T03:00:00Z'),
  timeZone: TZ,
  quantity: 1,
  type: 'cigarette',
  trigger: null,
  memo: null,
};

function makeRepos(found: SmokingRecord | null = r1) {
  const records = {
    findById: jest.fn(async () => found),
    update: jest.fn(async () => r1),
    add: jest.fn(async () => ({ ...r1, id: 'n1' })),
    softDelete: jest.fn(async () => undefined),
  };
  const settings = {} as SettingsRepository;
  return { records, settings };
}

async function renderEditor(
  repos: ReturnType<typeof makeRepos>,
  mode: React.ComponentProps<typeof RecordEditorScreen>['mode'] = { kind: 'edit', id: 'r1' },
) {
  const onDone = jest.fn();
  await render(
    <RepositoriesContext.Provider
      value={{
        settings: repos.settings,
        records: repos.records as unknown as SmokingRecordRepository,
        backup: {} as BackupRepository, // 이 화면은 백업을 쓰지 않는다
      }}
    >
      <RecordEditorScreen mode={mode} clock={clock} timeZone={TZ} onDone={onDone} />
    </RepositoriesContext.Provider>,
  );
  return { onDone };
}

describe('RecordEditorScreen', () => {
  it('loads record into fields', async () => {
    await renderEditor(makeRepos());
    expect(await screen.findByDisplayValue('12:00')).toBeOnTheScreen();
    expect(screen.getByText('11월 30일 월요일')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: '궐련' })).toBeSelected();
    expect(screen.getByText('기록 수정')).toBeOnTheScreen();
  });

  it('saves changed time, quantity, trigger, memo as one patch', async () => {
    const repos = makeRepos();
    const { onDone } = await renderEditor(repos);
    await screen.findByDisplayValue('12:00');

    await fireEvent.changeText(screen.getByLabelText('시각'), '01:30');
    await fireEvent.press(screen.getByRole('button', { name: '수량 늘리기' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: '커피' }));
    await fireEvent.changeText(screen.getByLabelText('메모'), '  산책 후 ');
    await fireEvent.press(screen.getByRole('button', { name: '저장' }));

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(repos.records.update).toHaveBeenCalledWith('r1', {
      occurredAt: new Date('2026-11-29T16:30:00Z'),
      timeZone: TZ,
      quantity: 2,
      trigger: 'coffee',
      memo: '산책 후',
    });
  });

  it('does not call update when nothing changed', async () => {
    const repos = makeRepos();
    const { onDone } = await renderEditor(repos);
    await screen.findByDisplayValue('12:00');
    await fireEvent.press(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(repos.records.update).not.toHaveBeenCalled();
  });

  it('previous date button moves the date back', async () => {
    const repos = makeRepos();
    const { onDone } = await renderEditor(repos);
    await screen.findByDisplayValue('12:00');
    await fireEvent.press(screen.getByRole('button', { name: '이전 날짜' }));
    expect(screen.getByText('11월 29일 일요일')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(repos.records.update).toHaveBeenCalledWith('r1', {
      occurredAt: new Date('2026-11-29T03:00:00Z'),
      timeZone: TZ,
    });
  });

  it('rejects 25:00 and future time with message', async () => {
    const repos = makeRepos();
    const { onDone } = await renderEditor(repos);
    await screen.findByDisplayValue('12:00');

    await fireEvent.changeText(screen.getByLabelText('시각'), '25:00');
    await fireEvent.press(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText('시각을 14:05처럼 적어 주세요')).toBeOnTheScreen();

    await fireEvent.changeText(screen.getByLabelText('시각'), '23:00');
    await fireEvent.press(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText('지금보다 나중 시각은 저장할 수 없어요')).toBeOnTheScreen();

    expect(repos.records.update).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('delete asks once then soft deletes', async () => {
    const repos = makeRepos();
    const { onDone } = await renderEditor(repos);
    await screen.findByDisplayValue('12:00');

    await fireEvent.press(screen.getByRole('button', { name: '기록 삭제' }));
    expect(screen.getByText('삭제할까요?')).toBeOnTheScreen();
    expect(repos.records.softDelete).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(repos.records.softDelete).toHaveBeenCalledWith('r1');
  });

  it('keeps editor open and shows 저장하지 못했어요 when update throws', async () => {
    const repos = makeRepos();
    repos.records.update.mockRejectedValueOnce(new Error('db'));
    const { onDone } = await renderEditor(repos);
    await screen.findByDisplayValue('12:00');
    await fireEvent.press(screen.getByRole('button', { name: '수량 늘리기' }));
    await fireEvent.press(screen.getByRole('button', { name: '저장' }));
    expect(await screen.findByText('저장하지 못했어요')).toBeOnTheScreen();
    expect(onDone).not.toHaveBeenCalled();
  });

  it('new mode on a past date defaults to 21:00 and adds record', async () => {
    const repos = makeRepos();
    const { onDone } = await renderEditor(repos, {
      kind: 'new',
      date: { year: 2026, month: 11, day: 28 },
    });
    expect(await screen.findByDisplayValue('21:00')).toBeOnTheScreen();
    expect(screen.getByText('기록 추가')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: '기록 삭제' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(repos.records.add).toHaveBeenCalledWith({
      occurredAt: new Date('2026-11-28T12:00:00Z'),
      quantity: 1,
      type: 'cigarette',
      trigger: null,
      memo: null,
      timeZone: TZ,
    });
  });

  it('new mode today defaults to now', async () => {
    const repos = makeRepos();
    const { onDone } = await renderEditor(repos, { kind: 'new' });
    expect(await screen.findByDisplayValue('14:00')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '다음 날짜' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: '저장' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(repos.records.add).toHaveBeenCalledWith(
      expect.objectContaining({ occurredAt: new Date('2026-11-30T05:00:00Z') }),
    );
  });

  it('trigger chips are checkboxes that can be toggled off', async () => {
    await renderEditor(makeRepos(), { kind: 'new' });
    const chip = (await screen.findAllByRole('checkbox'))[0]!;
    expect(chip).not.toBeChecked();
    await fireEvent.press(chip);
    expect(screen.getAllByRole('checkbox')[0]!).toBeChecked();
    await fireEvent.press(screen.getAllByRole('checkbox')[0]!);
    expect(screen.getAllByRole('checkbox')[0]!).not.toBeChecked();
  });

  it('shows 기록을 찾지 못했어요 for missing record', async () => {
    const { onDone } = await renderEditor(makeRepos(null));
    expect(await screen.findByText('기록을 찾지 못했어요')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: '닫기' }));
    expect(onDone).toHaveBeenCalled();
  });
});
