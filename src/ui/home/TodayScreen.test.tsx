import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { RepositoriesContext } from '@/data/RepositoriesContext';
import type { BackupRepository } from '@/data/backup/BackupRepository';
import type {
  SmokingRecord,
  SmokingRecordRepository,
} from '@/data/records/SmokingRecordRepository';
import type { SettingsRepository } from '@/data/settings/SettingsRepository';
import { dayRange, DEFAULT_DAY_SCHEDULE } from '@/domain/habit/day';
import * as habitLogged from '@/domain/habit/onHabitLogged';
import { FixedClock } from '@/domain/shared/clock';

import { TodayScreen } from './TodayScreen';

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

const TZ = 'Asia/Seoul';

function makeRecord(id: string, at: string): SmokingRecord {
  return {
    id,
    occurredAt: new Date(at),
    recordedAt: new Date(at),
    timeZone: TZ,
    quantity: 1,
    type: 'cigarette',
    trigger: null,
    memo: null,
  };
}

function makeRepos(
  initial: SmokingRecord[] = [],
  schedule?: { wake: string; sleep: string },
  profile?: { usualDailyQuantity: number; type: string },
) {
  const store = [...initial];
  const current = { schedule, profile };
  let seq = 0;
  const records = {
    add: jest.fn(async (input: { timeZone: string }) => {
      seq += 1;
      const r = makeRecord(`new-${seq}`, `2026-11-30T05:1${seq}:00Z`);
      r.timeZone = input.timeZone;
      store.push(r);
      return r;
    }),
    listBetween: jest.fn(async (start: Date, end: Date) =>
      store.filter((r) => r.occurredAt >= start && r.occurredAt < end),
    ),
    softDelete: jest.fn(async (id: string) => {
      const i = store.findIndex((r) => r.id === id);
      if (i >= 0) store.splice(i, 1);
    }),
  };
  const settings: SettingsRepository = {
    get: jest.fn(async (key: string) => {
      const value = key === 'daySchedule' ? current.schedule : current.profile;
      return value ? { value, updatedAt: new Date() } : undefined;
    }) as unknown as SettingsRepository['get'],
    set: jest.fn(),
  };
  return { records, settings, current };
}

async function renderToday(
  repos: ReturnType<typeof makeRepos>,
  clock = new FixedClock(new Date('2026-11-30T05:00:00Z')), // 서울 14:00
) {
  const utils = await render(
    <RepositoriesContext.Provider
      value={{
        settings: repos.settings,
        records: repos.records as unknown as SmokingRecordRepository,
        backup: {} as BackupRepository, // 이 화면은 백업을 쓰지 않는다
      }}
    >
      <TodayScreen clock={clock} timeZone={TZ} />
    </RepositoriesContext.Provider>,
  );
  return { ...utils, clock };
}

beforeEach(() => {
  mockFocusCallbacks.length = 0;
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('TodayScreen', () => {
  it('설정에서 하루 경계를 바꾸고 돌아오면 새 경계로 다시 묶는다', async () => {
    // 서울 11/30 02:30. 기본 경계 03:00이면 어제 기록
    const repos = makeRepos([makeRecord('early', '2026-11-29T17:30:00Z')]);
    await renderToday(repos);
    expect(await screen.findByText('기록 없음')).toBeOnTheScreen();

    // 기상 05:00·취침 23:00 → 경계 02:00. 02:30은 오늘
    repos.current.schedule = { wake: '05:00', sleep: '23:00' };
    await act(async () => {
      mockFocusCallbacks[mockFocusCallbacks.length - 1]?.();
    });

    expect(await screen.findByText('1')).toBeOnTheScreen();
  });

  it('습관 프로필의 유형으로 기록한다 (없으면 기본)', async () => {
    const repos = makeRepos([], undefined, { usualDailyQuantity: 10, type: 'heated' });
    await renderToday(repos);
    await screen.findByText('기록 없음');
    await fireEvent.press(screen.getByRole('button', { name: '기록하기' }));
    await screen.findByText('1');
    expect(repos.records.add).toHaveBeenCalledWith({ timeZone: TZ, type: 'heated' });
  });

  it('reloads when focused again', async () => {
    const repos = makeRepos();
    await renderToday(repos);
    await screen.findByText('기록 없음');
    const before = repos.records.listBetween.mock.calls.length;

    repos.records.listBetween.mockImplementationOnce(async () => [
      makeRecord('x1', '2026-11-30T03:00:00Z'),
      makeRecord('x2', '2026-11-30T04:00:00Z'),
    ]);
    await act(async () => {
      mockFocusCallbacks[mockFocusCallbacks.length - 1]?.();
    });

    expect(await screen.findByText('2')).toBeOnTheScreen();
    expect(repos.records.listBetween.mock.calls.length).toBeGreaterThan(before);
  });

  it('기록이 없으면 0과 기록 없음, 기록하기 버튼을 보여준다', async () => {
    await renderToday(makeRepos());
    expect(await screen.findByText('기록 없음')).toBeOnTheScreen();
    expect(screen.getByText('0')).toBeOnTheScreen();
    expect(screen.getByText('11월 30일 월요일')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '기록하기' })).toBeOnTheScreen();
  });

  it('기록하기를 누르면 저장하고 1과 안내를 보여준다', async () => {
    const spy = jest.spyOn(habitLogged, 'onHabitLogged');
    const repos = makeRepos();
    await renderToday(repos);
    await screen.findByText('기록 없음');

    await fireEvent.press(screen.getByRole('button', { name: '기록하기' }));

    expect(await screen.findByText('1')).toBeOnTheScreen();
    expect(screen.getByText(/기록했어요/)).toBeOnTheScreen();
    expect(repos.records.add).toHaveBeenCalledTimes(1);
    expect(repos.records.add).toHaveBeenCalledWith({ timeZone: TZ, type: undefined });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('연달아 두 번 누르면 두 개가 저장된다', async () => {
    const repos = makeRepos();
    await renderToday(repos);
    await screen.findByText('기록 없음');

    const button = screen.getByRole('button', { name: '기록하기' });
    await fireEvent.press(button);
    await fireEvent.press(button);

    expect(await screen.findByText('2')).toBeOnTheScreen();
    expect(repos.records.add).toHaveBeenCalledTimes(2);
  });

  it('되돌리기는 기록을 지우고, 5초 뒤 안내가 사라진다', async () => {
    const repos = makeRepos();
    await renderToday(repos);
    await screen.findByText('기록 없음');

    await fireEvent.press(screen.getByRole('button', { name: '기록하기' }));
    await screen.findByText('1');
    await fireEvent.press(screen.getByRole('button', { name: '되돌리기' }));

    expect(await screen.findByText('0')).toBeOnTheScreen();
    expect(repos.records.softDelete).toHaveBeenCalledWith('new-1');
    expect(screen.queryByText(/기록했어요/)).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: '기록하기' }));
    await screen.findByText(/기록했어요/);
    await act(async () => {
      jest.advanceTimersByTime(5000);
    });
    expect(screen.queryByText(/기록했어요/)).toBeNull();
  });

  it('하루 경계 전 새벽 기록은 오늘 개수에 넣지 않고, 조회 범위는 dayRange와 같다', async () => {
    // 서울 02:00 (기본 일정 경계는 03:00이므로 전날)
    const repos = makeRepos([makeRecord('early', '2026-11-29T17:00:00Z')]);
    await renderToday(repos);
    expect(await screen.findByText('기록 없음')).toBeOnTheScreen();
    expect(screen.getByText('0')).toBeOnTheScreen();

    const { start, end } = dayRange({ year: 2026, month: 11, day: 30 }, TZ, DEFAULT_DAY_SCHEDULE);
    expect(repos.records.listBetween).toHaveBeenCalledWith(start, end);
  });

  it('화면을 켜 둔 채 경계를 넘으면 새 하루로 다시 조회한다', async () => {
    const repos = makeRepos([makeRecord('a', '2026-11-30T05:00:00Z')]);
    const { clock } = await renderToday(repos);
    expect(await screen.findByText('1')).toBeOnTheScreen();

    // 서울 12/01 03:00 이후로
    clock.advance(14 * 60 * 60 * 1000);
    await act(async () => {
      jest.advanceTimersByTime(60_000);
    });

    expect(await screen.findByText('0')).toBeOnTheScreen();
    expect(screen.getByText('12월 1일 화요일')).toBeOnTheScreen();
  });

  it('저장에 실패하면 알려 주고 앱은 계속 동작한다', async () => {
    const repos = makeRepos();
    repos.records.add.mockRejectedValueOnce(new Error('disk full'));
    await renderToday(repos);
    await screen.findByText('기록 없음');

    await fireEvent.press(screen.getByRole('button', { name: '기록하기' }));

    const message = await screen.findByText('저장하지 못했어요');
    expect(message).toBeOnTheScreen();
    expect(message).toHaveProp('className', expect.stringContaining('text-muted'));
    expect(screen.getByText('0')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: '기록하기' })).toBeOnTheScreen();
  });

  it('저장된 기상·취침 일정으로 범위를 계산한다', async () => {
    const repos = makeRepos([], { wake: '07:00', sleep: '02:00' });
    await renderToday(repos);
    await screen.findByText('기록 없음');

    const { start, end } = dayRange({ year: 2026, month: 11, day: 30 }, TZ, {
      wake: { hour: 7, minute: 0 },
      sleep: { hour: 2, minute: 0 },
    });
    expect(repos.records.listBetween).toHaveBeenCalledWith(start, end);
  });

  it('경계를 넘은 직후 tick 전에 눌러도 새 하루에 기록된다', async () => {
    const repos = makeRepos();
    const { clock } = await renderToday(repos);
    await screen.findByText('기록 없음');

    // 서울 12/01 03:00 이후로, tick은 아직 안 지남
    clock.advance(14 * 60 * 60 * 1000);
    repos.records.add.mockImplementationOnce(async (input: { timeZone: string }) => {
      const r = makeRecord('x', clock.now().toISOString());
      r.timeZone = input.timeZone;
      (repos.records.listBetween as jest.Mock).mockImplementation(async (a: Date, b: Date) =>
        r.occurredAt >= a && r.occurredAt < b ? [r] : [],
      );
      return r;
    });
    await fireEvent.press(screen.getByRole('button', { name: '기록하기' }));

    expect(await screen.findByText('1')).toBeOnTheScreen();
    expect(screen.getByText('12월 1일 화요일')).toBeOnTheScreen();
  });

  it('후속 처리가 던져도 저장 성공으로 보인다', async () => {
    jest.spyOn(habitLogged, 'onHabitLogged').mockImplementation(() => {
      throw new Error('boom');
    });
    await renderToday(makeRepos());
    await screen.findByText('기록 없음');
    await fireEvent.press(screen.getByRole('button', { name: '기록하기' }));
    expect(await screen.findByText('1')).toBeOnTheScreen();
    expect(screen.queryByText('저장하지 못했어요')).toBeNull();
  });

  it('화면을 닫으면 우리 타이머(60초 tick, 5초 되돌리기)가 남지 않는다', async () => {
    const live = new Set<unknown>();
    const ours = (ms: unknown) => ms === 60_000 || ms === 5_000;
    const realSetTimeout = global.setTimeout;
    const realSetInterval = global.setInterval;
    const realClearTimeout = global.clearTimeout;
    const realClearInterval = global.clearInterval;
    global.setTimeout = ((fn: () => void, ms?: number, ...a: unknown[]) => {
      const id = realSetTimeout(fn, ms, ...a);
      if (ours(ms)) live.add(id);
      return id;
    }) as typeof setTimeout;
    global.setInterval = ((fn: () => void, ms?: number, ...a: unknown[]) => {
      const id = realSetInterval(fn, ms, ...a);
      if (ours(ms)) live.add(id);
      return id;
    }) as typeof setInterval;
    global.clearTimeout = ((id: never) => {
      live.delete(id);
      realClearTimeout(id);
    }) as typeof clearTimeout;
    global.clearInterval = ((id: never) => {
      live.delete(id);
      realClearInterval(id);
    }) as typeof clearInterval;
    try {
      const { unmount } = await renderToday(makeRepos());
      await screen.findByText('기록 없음');
      await fireEvent.press(screen.getByRole('button', { name: '기록하기' }));
      await screen.findByText('1');
      expect(live.size).toBe(2); // tick + 되돌리기 타이머
      await unmount();
      expect(live.size).toBe(0);
    } finally {
      global.setTimeout = realSetTimeout;
      global.setInterval = realSetInterval;
      global.clearTimeout = realClearTimeout;
      global.clearInterval = realClearInterval;
    }
  });
});
