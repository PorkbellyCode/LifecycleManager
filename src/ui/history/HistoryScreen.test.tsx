import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { RepositoriesContext } from '@/data/RepositoriesContext';
import type { BackupRepository } from '@/data/backup/BackupRepository';
import type {
  SmokingRecord,
  SmokingRecordRepository,
} from '@/data/records/SmokingRecordRepository';
import type { SettingsRepository } from '@/data/settings/SettingsRepository';
import { FixedClock } from '@/domain/shared/clock';

import { HistoryScreen } from './HistoryScreen';

// useFocusEffect를 useEffect처럼 동작시키고, 다시 포커스된 상황을 흉내 낼 수 있게 콜백을 잡아 둔다
const mockFocusCallbacks: (() => void)[] = [];
jest.mock('expo-router', () => {
  const React = jest.requireActual('react');
  return {
    useFocusEffect: (cb: () => void) => {
      React.useEffect(() => {
        mockFocusCallbacks.push(cb);
        return cb();
      }, [cb]);
    },
  };
});

// 아이콘 폰트 로더(expo-font)는 테스트에서 필요 없다
jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');

const TZ = 'Asia/Seoul';

function makeRecord(id: string, at: string, quantity = 1): SmokingRecord {
  return {
    id,
    occurredAt: new Date(at),
    recordedAt: new Date(at),
    timeZone: TZ,
    quantity,
    type: 'cigarette',
    trigger: null,
    memo: null,
  };
}

function makeRepos(initial: SmokingRecord[] = [], schedule?: { wake: string; sleep: string }) {
  const store = [...initial];
  const current = { schedule };
  const records = {
    listBetween: jest.fn(async (start: Date, end: Date) =>
      store.filter((r) => r.occurredAt >= start && r.occurredAt < end),
    ),
  };
  const settings: SettingsRepository = {
    get: jest.fn(async () =>
      current.schedule ? { value: current.schedule, updatedAt: new Date() } : undefined,
    ) as unknown as SettingsRepository['get'],
    set: jest.fn(),
  };
  return { records, settings, store, current };
}

async function renderHistory(
  repos: ReturnType<typeof makeRepos>,
  props: Partial<React.ComponentProps<typeof HistoryScreen>> = {},
) {
  return render(
    <RepositoriesContext.Provider
      value={{
        settings: repos.settings,
        records: repos.records as unknown as SmokingRecordRepository,
        backup: {} as BackupRepository, // 이 화면은 백업을 쓰지 않는다
      }}
    >
      <HistoryScreen
        clock={new FixedClock(new Date('2026-11-30T05:00:00Z'))} // 서울 14:00
        timeZone={TZ}
        {...props}
      />
    </RepositoriesContext.Provider>,
  );
}

beforeEach(() => {
  mockFocusCallbacks.length = 0;
});

describe('HistoryScreen', () => {
  it('shows 14 days with daily totals and 기록 없음 for empty days', async () => {
    const repos = makeRepos([
      makeRecord('a', '2026-11-30T01:00:00Z'),
      makeRecord('b', '2026-11-30T04:00:00Z', 2),
      makeRecord('c', '2026-11-28T03:00:00Z'),
    ]);
    await renderHistory(repos);
    expect(await screen.findByText('오늘')).toBeOnTheScreen();
    expect(screen.getByText('3개비')).toBeOnTheScreen();
    expect(screen.getByText('어제')).toBeOnTheScreen();
    expect(screen.getByText('11월 28일 토요일')).toBeOnTheScreen();
    expect(screen.getByText('11월 17일 화요일')).toBeOnTheScreen();
    expect(screen.queryByText('11월 16일 월요일')).toBeNull();
    expect(screen.getAllByText('기록 없음')).toHaveLength(12);
    expect(screen.getAllByRole('header')).toHaveLength(14);
  });

  it('puts a 02:30 record into the previous day', async () => {
    // 서울 11/30 02:30 → 경계 03:00 이전이므로 11/29 하루
    const repos = makeRepos([makeRecord('x', '2026-11-29T17:30:00Z')]);
    await renderHistory(repos);
    await screen.findByText('오늘');
    expect(screen.getByRole('button', { name: '오전 2:30 기록 수정' })).toBeOnTheScreen();
    expect(screen.getAllByText('기록 없음')).toHaveLength(13);
    expect(screen.getByText('1개비')).toBeOnTheScreen();
  });

  it('더 보기 loads 14 more days', async () => {
    const repos = makeRepos();
    await renderHistory(repos);
    await screen.findByText('오늘');
    const firstStart = repos.records.listBetween.mock.calls.at(-1)![0];
    await fireEvent.press(screen.getByRole('button', { name: '더 보기' }));
    await screen.findByText('11월 3일 화요일');
    const lastStart = repos.records.listBetween.mock.calls.at(-1)![0];
    expect(firstStart.getTime() - lastStart.getTime()).toBe(14 * 24 * 3600 * 1000);
    expect(screen.getAllByRole('header')).toHaveLength(28);
  });

  it('tapping a row opens it, + adds for today', async () => {
    const onOpenRecord = jest.fn();
    const onAddRecord = jest.fn();
    const repos = makeRepos([makeRecord('r1', '2026-11-30T05:00:00Z')]);
    await renderHistory(repos, { onOpenRecord, onAddRecord });
    await fireEvent.press(await screen.findByRole('button', { name: '오후 2:00 기록 수정' }));
    expect(onOpenRecord).toHaveBeenCalledWith('r1');
    await fireEvent.press(screen.getByRole('button', { name: '지난 기록 추가' }));
    // 날짜를 넘기지 않는다: 편집기가 '지금'(달력 날짜·현재 시각)을 기본값으로 쓴다
    expect(onAddRecord).toHaveBeenCalledWith();
  });

  it('+ after midnight (before wake) passes no day so the editor can use now', async () => {
    const onAddRecord = jest.fn();
    const repos = makeRepos([], { wake: '03:00', sleep: '23:00' });
    await renderHistory(repos, {
      onAddRecord,
      clock: new FixedClock(new Date('2026-11-30T16:30:00Z')), // 서울 12/1 01:30
    });
    await fireEvent.press(await screen.findByRole('button', { name: '지난 기록 추가' }));
    expect(onAddRecord).toHaveBeenCalledWith();
  });

  it('reloads when focused again', async () => {
    const repos = makeRepos();
    await renderHistory(repos);
    await screen.findByText('오늘');
    expect(screen.queryByText('1개비')).toBeNull();
    repos.store.push(makeRecord('n', '2026-11-30T04:00:00Z'));
    await act(async () => {
      mockFocusCallbacks.at(-1)!();
    });
    expect(await screen.findByText('1개비')).toBeOnTheScreen();
  });

  it('regroups records after the day schedule changes and the tab is focused again', async () => {
    // 서울 11/30 02:30. 기본 경계 03:00이면 11/29 하루
    const repos = makeRepos([makeRecord('x', '2026-11-29T17:30:00Z')]);
    await renderHistory(repos);
    await screen.findByText('오늘');
    expect(screen.getAllByText('기록 없음')).toHaveLength(13);

    repos.current.schedule = { wake: '05:00', sleep: '23:00' }; // 경계 02:00 → 오늘
    await act(async () => {
      mockFocusCallbacks.at(-1)!();
    });
    await waitFor(() => expect(screen.getAllByText('기록 없음')).toHaveLength(13));
    // 오늘 머리 아래에 기록이 들어갔는지: 어제 쪽 기록 없음이 생겼다
    expect(screen.getByRole('button', { name: '오전 2:30 기록 수정' })).toBeOnTheScreen();
    expect(screen.getAllByText('1개비')).toHaveLength(1);
    expect(screen.getByText('오늘')).toBeOnTheScreen();
  });

  it('rolls over to the new day after the clock passes the boundary (60s tick)', async () => {
    jest.useFakeTimers();
    try {
      const clock = new FixedClock(new Date('2026-11-30T05:00:00Z')); // 서울 14:00
      await renderHistory(makeRepos(), { clock });
      expect(await screen.findByText('11월 17일 화요일')).toBeOnTheScreen();

      clock.advance(14 * 60 * 60 * 1000); // 서울 12/01 04:00
      await act(async () => {
        jest.advanceTimersByTime(60_000);
      });

      // 14일 창이 하루 밀렸다: 가장 오래된 날이 11/18
      expect(await screen.findByText('11월 18일 수요일')).toBeOnTheScreen();
      expect(screen.queryByText('11월 17일 화요일')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('uses stored daySchedule', async () => {
    // 취침 02:00·기상 07:00 → 경계 04:30. 서울 04:00 기록은 전날(11/29)
    const repos = makeRepos([makeRecord('y', '2026-11-29T19:00:00Z')], {
      wake: '07:00',
      sleep: '02:00',
    });
    await renderHistory(repos);
    await screen.findByText('오늘');
    expect(screen.getByRole('button', { name: '오전 4:00 기록 수정' })).toBeOnTheScreen();
    expect(screen.getAllByText('기록 없음')).toHaveLength(13);
  });

  it('shows 불러오지 못했어요 when loading fails', async () => {
    const repos = makeRepos();
    repos.records.listBetween.mockRejectedValue(new Error('boom'));
    await renderHistory(repos);
    expect(await screen.findByText('불러오지 못했어요')).toBeOnTheScreen();
  });
});
