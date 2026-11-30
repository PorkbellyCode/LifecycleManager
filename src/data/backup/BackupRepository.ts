import type { BackupFile } from './backupFormat';

/** 전체 데이터 내보내기·덮어쓰기 복원·전체 삭제 */
export interface BackupRepository {
  /** 모든 테이블을 그대로 (지운 기록·수정 이력 포함). exportedAt = clock.now() */
  exportAll(): Promise<BackupFile>;
  /** 한 번에 지우고 backup 내용으로 바꾼다. 실패하면 아무것도 안 바뀐다. */
  restoreAll(backup: BackupFile): Promise<void>;
  /** 설정·기록·상세·수정 이력을 지운다. habit 행은 남긴다. */
  deleteAll(): Promise<void>;
}
