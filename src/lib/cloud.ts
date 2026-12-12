import type { AppData } from '@/types';
import { supabase } from '@/lib/supabase';
import { normalizeAppData } from '@/lib/store';

export async function loadCloudData(userId: string): Promise<AppData | null> {
  const { data, error } = await supabase
    .from('user_app_data')
    .select('data')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  if (!data?.data) return null;
  const normalized = normalizeAppData(data.data);
  if (!normalized) throw new Error('Cloud ledger data is invalid. Local data was preserved.');
  return normalized;
}

const saveQueues = new Map<string, Promise<void>>();

export function saveCloudData(userId: string, appData: AppData): Promise<void> {
  const previous = saveQueues.get(userId) ?? Promise.resolve();
  const pending = previous.catch(() => undefined).then(async () => {
    const { error } = await supabase
      .from('user_app_data')
      .upsert(
        { user_id: userId, data: appData, updated_at: new Date().toISOString() },
        { onConflict: 'user_id' }
      );

    if (error) throw error;
  });
  saveQueues.set(userId, pending);
  return pending.finally(() => {
    if (saveQueues.get(userId) === pending) saveQueues.delete(userId);
  });
}
