export const sharedWorkspace = process.env.NEXT_PUBLIC_PXU_MODE !== 'demo' &&
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_PXU_MODE === 'shared' || process.env.NODE_ENV === 'production');
