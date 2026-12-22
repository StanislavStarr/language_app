import { create } from 'zustand';

export type SessionStatus = 'restoring' | 'signed_out' | 'signed_in';

type SessionState = {
  status: SessionStatus;
  accessToken: string | null;
  refreshToken: string | null;
  email: string | null;
};

export const SIGNED_OUT_STATE: SessionState = {
  status: 'signed_out',
  accessToken: null,
  refreshToken: null,
  email: null,
};

export const useSessionStore = create<SessionState>(() => ({
  ...SIGNED_OUT_STATE,
  status: 'restoring',
}));
