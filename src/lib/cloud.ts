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

export async function saveCloudData(userId: string, appData: AppData): Promise<void> {
  const { error } = await supabase
    .from('user_app_data')
    .upsert(
      { user_id: userId, data: appData, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    );

  if (error) throw error;
}
