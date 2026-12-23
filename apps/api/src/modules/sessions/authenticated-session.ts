import type { CurrentUser } from '@orbit/contracts';

/** Hasil pemeriksaan sesi. Tersedia di controller lewat `@CurrentSession()`. */
export interface AuthenticatedSession {
  sessionId: string;
  user: CurrentUser;
}
