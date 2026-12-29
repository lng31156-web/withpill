import { cookies } from 'next/headers';

export const GENRANK_SESSION_COOKIE = 'wp_genrank_key';

export async function readSessionGenRankKey(): Promise<string | undefined> {
  try {
    const store = await cookies();
    const val = store.get(GENRANK_SESSION_COOKIE)?.value?.trim();
    return val || undefined;
  } catch {
    return undefined;
  }
}
