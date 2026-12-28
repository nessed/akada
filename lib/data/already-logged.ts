import type { Session } from './types';

/**
 * The same timer session is already on the record with something different in
 * it, because it was finished and saved on another device. Thrown rather than
 * answered with the row that is there: that read as saved, while the length
 * and note on this device were dropped.
 */
export class AlreadyLoggedError extends Error {
  constructor(readonly session: Session) {
    super('This session is already logged.');
    this.name = 'AlreadyLoggedError';
  }
}
