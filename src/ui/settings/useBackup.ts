import { useCallback, useEffect, useRef, useState } from 'react';

import { useRepositories } from '@/data/RepositoriesContext';
import {
  backupFileName,
  parseBackup,
  serializeBackup,
  summarizeBackup,
  type BackupFile,
  type ParseResult,
} from '@/data/backup/backupFormat';
import { toUtcIso, type Clock } from '@/domain/shared/clock';
import type { pickBackupFile, shareBackupFile } from '@/platform/backupFile';

export type BackupFiles = { share: typeof shareBackupFile; pick: typeof pickBackupFile };

/** 화면 안 인라인 카드. 한 번에 하나만 뜬다. */
export type BackupCard =
  { kind: 'confirmImport'; backup: BackupFile } | { kind: 'confirmDelete'; step: 1 | 2 };

export type BackupMessage =
  | 'exportFailed'
  | 'importInvalid'
  | 'importNewer'
  | 'openFailed'
  | 'restoreFailed'
  | 'deleteFailed'
  | { kind: 'imported'; recordCount: number };

const FAILURE_MESSAGE: Record<
  Extract<ParseResult, { ok: false }>['reason'],
  'importInvalid' | 'importNewer'
> = {
  notJson: 'importInvalid',
  notBackup: 'importInvalid',
  invalid: 'importInvalid',
  newerVersion: 'importNewer',
};

export function useBackup(
  clock: Clock,
  timeZone: string,
  files: BackupFiles,
  onDeletedAll: () => void,
  onChanged?: () => void,
) {
  const { settings, backup } = useRepositories();
  const [card, setCard] = useState<BackupCard | null>(null);
  const [message, setMessage] = useState<BackupMessage | null>(null);
  const [busy, setBusy] = useState(false);
  const [lastExportedAt, setLastExportedAt] = useState<Date | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const readLastExported = useCallback(async () => {
    try {
      const stored = await settings.get('lastExportedAt');
      const at = stored ? new Date(stored.value) : null;
      if (mounted.current) setLastExportedAt(at && !Number.isNaN(at.getTime()) ? at : null);
    } catch {
      if (mounted.current) setLastExportedAt(null);
    }
  }, [settings]);
  useEffect(() => {
    let cancelled = false;
    settings
      .get('lastExportedAt')
      .then((stored) => {
        const at = stored ? new Date(stored.value) : null;
        if (!cancelled) setLastExportedAt(at && !Number.isNaN(at.getTime()) ? at : null);
      })
      .catch(() => {
        if (!cancelled) setLastExportedAt(null);
      });
    return () => {
      cancelled = true;
    };
  }, [settings]);

  /** 진행 중 표시를 켜고(연타 방지) 끝나면 끈다 */
  const run = async (job: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await job();
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const exportAll = () =>
    run(async () => {
      setCard(null);
      setMessage(null);
      try {
        const now = clock.now();
        const file = await backup.exportAll();
        await files.share(backupFileName(now, timeZone), serializeBackup(file));
        await settings.set('lastExportedAt', toUtcIso(now));
      } catch {
        setMessage('exportFailed');
        return;
      }
      await readLastExported();
      onChanged?.();
    });

  const startImport = () =>
    run(async () => {
      setCard(null);
      setMessage(null);
      let text: string | null;
      try {
        text = await files.pick();
      } catch {
        setMessage('openFailed');
        return;
      }
      if (text === null) return;
      const parsed = parseBackup(text);
      if (!parsed.ok) {
        setMessage(FAILURE_MESSAGE[parsed.reason]);
        return;
      }
      setCard({ kind: 'confirmImport', backup: parsed.backup });
    });

  const confirmImport = () =>
    run(async () => {
      if (card?.kind !== 'confirmImport') return;
      const file = card.backup;
      setCard(null);
      try {
        await backup.restoreAll(file);
        // 온보딩 완료 표시가 없는 파일을 가져와도 앱이 다시 온보딩으로 가지 않게 한다
        if (!(await settings.get('onboardingCompletedAt'))) {
          await settings.set('onboardingCompletedAt', toUtcIso(clock.now()));
        }
      } catch {
        setMessage('restoreFailed');
        return;
      }
      setMessage({ kind: 'imported', recordCount: summarizeBackup(file).recordCount });
      await readLastExported();
      onChanged?.();
    });

  const askDelete = () => {
    if (busy) return;
    setMessage(null);
    setCard({ kind: 'confirmDelete', step: 1 });
  };
  const continueDelete = () => setCard({ kind: 'confirmDelete', step: 2 });

  const confirmDelete = () =>
    run(async () => {
      setCard(null);
      try {
        await backup.deleteAll();
      } catch {
        setMessage('deleteFailed');
        return;
      }
      onDeletedAll();
    });

  const cancelCard = () => setCard(null);

  return {
    card,
    message,
    busy,
    lastExportedAt,
    exportAll,
    startImport,
    confirmImport,
    askDelete,
    continueDelete,
    confirmDelete,
    cancelCard,
  };
}
