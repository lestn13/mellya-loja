import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// A URL NÃO leva /rest/v1/ no final
const SUPABASE_URL = "https://cozcpwqzwljgjbecungs.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_43NDseECsosVZkmRyfIqbQ_mjEBGcGN";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
