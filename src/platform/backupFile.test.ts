import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { pickBackupFile, shareBackupFile } from './backupFile';

jest.mock('expo-file-system', () => {
  const files: { uri: string; text: jest.Mock; create: jest.Mock; write: jest.Mock }[] = [];
  const File = jest.fn().mockImplementation((...parts: unknown[]) => {
    const file = {
      uri: 'file:///cache/' + parts.map((p) => (typeof p === 'string' ? p : 'cache')).join('/'),
      text: jest.fn().mockResolvedValue('파일 내용'),
      create: jest.fn(),
      write: jest.fn(),
    };
    files.push(file);
    return file;
  });
  return { File, Paths: { cache: 'cache-dir' }, __files: files };
});
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

const files = (jest.requireMock('expo-file-system') as { __files: any[] }).__files;

beforeEach(() => {
  files.length = 0;
  jest.clearAllMocks();
});

describe('shareBackupFile', () => {
  it('캐시에 파일로 쓰고 공유 시트를 연다', async () => {
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
    await shareBackupFile('lifecycle-backup-20261130-1405.json', '{"a":1}');

    const file = files[0];
    expect(File).toHaveBeenCalledWith('cache-dir', 'lifecycle-backup-20261130-1405.json');
    expect(file.create).toHaveBeenCalledWith({ overwrite: true });
    expect(file.write).toHaveBeenCalledWith('{"a":1}');
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      file.uri,
      expect.objectContaining({ mimeType: 'application/json' }),
    );
  });

  it('공유를 못 쓰면 실패한다', async () => {
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(false);
    await expect(shareBackupFile('x.json', '{}')).rejects.toThrow();
    expect(Sharing.shareAsync).not.toHaveBeenCalled();
  });
});

describe('pickBackupFile', () => {
  it('취소하면 null', async () => {
    (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({
      canceled: true,
      assets: null,
    });
    expect(await pickBackupFile()).toBeNull();
  });

  it('고른 파일의 텍스트를 돌려준다', async () => {
    (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///picked.json', name: 'picked.json' }],
    });
    expect(await pickBackupFile()).toBe('파일 내용');
    expect(File).toHaveBeenCalledWith('file:///picked.json');
    expect(DocumentPicker.getDocumentAsync).toHaveBeenCalledWith(
      expect.objectContaining({ copyToCacheDirectory: true, multiple: false }),
    );
  });
});
