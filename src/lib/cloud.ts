import type { AppData } from '@/types';
import { supabase } from '@/lib/supabase';

export async function loadCloudData(userId: string): Promise<AppData | null> {
  const { data, error } = await supabase
    .from('user_app_data')
    .select('data')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  return (data?.data as AppData | undefined) ?? null;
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
