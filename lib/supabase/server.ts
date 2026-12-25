import { createClient } from '@supabase/supabase-js';

function normalizeEnvValue(value: string | undefined): string {
  if (!value) return '';
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function isOpaqueSupabaseApiKey(key: string): boolean {
  return key.startsWith('sb_publishable_') || key.startsWith('sb_secret_');
}

export function isValidSupabaseApiKey(key: string): boolean {
  if (!key) return false;
  if (isOpaqueSupabaseApiKey(key)) return true;
  return key.startsWith('eyJ') && key.split('.').length === 3;
}

/**
 * Prevents @supabase/supabase-js from sending opaque `sb_publishable_` / `sb_secret_`
 * keys inside `Authorization: Bearer ...` (which causes `Invalid Compact JWS` on
 * Supabase Storage / PostgREST). Real user JWTs are never stripped.
 */
function createSafeSupabaseFetch(apiKey: string): typeof fetch | undefined {
  if (!isOpaqueSupabaseApiKey(apiKey)) {
    return undefined;
  }

  const opaqueBearer = `Bearer ${apiKey}`;
  return (input, init) => {
    const headers = new Headers(init?.headers);
    if (!headers.has('apikey')) {
      headers.set('apikey', apiKey);
    }
    const authHeader = headers.get('Authorization');
    if (authHeader === opaqueBearer) {
      headers.delete('Authorization');
    }
    return fetch(input, { ...init, headers });
  };
}

const supabaseUrl = normalizeEnvValue(
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.NEXTPUBLICSUPABASE_URL ||
    'https://igrritzxmfjymshjdphy.supabase.co'
);

const supabaseAnonKey = normalizeEnvValue(
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXTPUBLICSUPABASEPUBLISHABLEKEY ||
    'sb_publishable_sJj6tpWldPBL8GDtJUtYLA_NQ9G9jXf'
);

const supabaseServiceRoleKey = normalizeEnvValue(
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'sb_secret_Qa37HhoNCuHLIHAlT7ttvw_noYkMAkU'
);

export function createServerClient() {
  const safeFetch = createSafeSupabaseFetch(supabaseAnonKey);
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
    },
    ...(safeFetch ? { global: { fetch: safeFetch } } : {}),
  });
}

export function createAdminClient() {
  if (!supabaseUrl || !supabaseServiceRoleKey) {
    throw new Error(
      'Missing Supabase admin environment variables (NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY).'
    );
  }
  if (!isValidSupabaseApiKey(supabaseServiceRoleKey)) {
    throw new Error(
      'Invalid SUPABASE_SERVICE_ROLE_KEY format. Expected a valid legacy JWT (3 dot-separated segments) or sb_secret_ key.'
    );
  }

  const safeFetch = createSafeSupabaseFetch(supabaseServiceRoleKey);
  return createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    ...(safeFetch ? { global: { fetch: safeFetch } } : {}),
  });
}
