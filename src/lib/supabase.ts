import { createClient } from '@supabase/supabase-js';

// The publishable key is designed for browser use; row access is enforced by RLS.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://bvmrklbcigotmjzbptgt.supabase.co';
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_KVug1RGv3rDO_VMpsrafdw_UqPhWsXk';

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
