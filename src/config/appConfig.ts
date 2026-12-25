export interface FirebaseEnv { apiKey: string; authDomain: string; databaseURL: string; projectId: string; appId: string }
/** 任一必要欄位缺漏即視為未設定，整體走 localLoopback */
export function readFirebaseEnv(env: Record<string, string | undefined> = (import.meta as { env?: Record<string, string> }).env ?? {}): FirebaseEnv | null {
  const c = { apiKey: env.VITE_FIREBASE_API_KEY, authDomain: env.VITE_FIREBASE_AUTH_DOMAIN, databaseURL: env.VITE_FIREBASE_DATABASE_URL, projectId: env.VITE_FIREBASE_PROJECT_ID, appId: env.VITE_FIREBASE_APP_ID };
  return c.apiKey && c.databaseURL && c.projectId && c.appId ? { ...c, authDomain: c.authDomain ?? '' } as FirebaseEnv : null;
}
export const NET = {
  heartbeatMs: 2000,
  aiTakeoverMs: 6000,
  hostLostMs: 6000,
  botDelayMs: 620,
  turnLimitMs: 60_000,
  streetLimitMs: 90_000,
  draftLimitMs: 60_000,
  resultLimitMs: 20_000,
  /** 反制窗倒數另加的網路緩衝，避免壓線送出被判逾時 */
  counterGraceMs: 350,
} as const;
