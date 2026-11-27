import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';

import { supabase } from './supabase';

export class FunctionCallError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

// Calls an Edge Function and turns every failure into { code, message } the UI can branch on.
export async function callFunction<T>(name: string, body: object, timeoutMs = 30_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new FunctionCallError('timeout', 'This is taking too long. Please try again.')),
      timeoutMs,
    );
  });

  try {
    const { data, error } = await Promise.race([
      supabase.functions.invoke<T>(name, { body }),
      timeout,
    ]);
    if (!error) return data as T;

    if (error instanceof FunctionsHttpError) {
      const payload = (await error.context.json().catch(() => null)) as {
        code?: string;
        error?: string;
      } | null;
      throw new FunctionCallError(
        payload?.code ?? 'server_error',
        payload?.error ?? 'Something went wrong. Please try again.',
      );
    }
    if (error instanceof FunctionsFetchError) {
      throw new FunctionCallError('network', 'No internet connection. Check your connection and try again.');
    }
    throw new FunctionCallError('server_error', 'Something went wrong. Please try again.');
  } finally {
    clearTimeout(timer);
  }
}
