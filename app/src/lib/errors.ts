import { isAuthError } from '@supabase/supabase-js';

function looksOffline(message: string): boolean {
  return /network request failed|failed to fetch|network error|timeout/i.test(message);
}

export function authErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  if (looksOffline(message)) return 'No internet connection. Check your connection and try again.';

  if (isAuthError(error)) {
    switch (error.code) {
      case 'invalid_credentials':
        return 'Wrong email or password.';
      case 'user_already_exists':
      case 'email_exists':
        return 'An account with this email already exists. Try signing in.';
      case 'email_not_confirmed':
        return 'Please confirm your email address first, then sign in.';
      case 'weak_password':
        return 'That password is too weak. Use at least 6 characters.';
      case 'over_request_rate_limit':
      case 'over_email_send_rate_limit':
        return 'Too many attempts. Please wait a minute and try again.';
      case 'email_address_invalid':
        return 'Please enter a valid email address.';
      default:
        break;
    }
    if (error.status === 0) return 'No internet connection. Check your connection and try again.';
  }
  return message && message.length <= 160 && !TECHNICAL.test(message)
    ? message
    : 'Something went wrong. Please try again.';
}

// Database and runtime errors are useless to patients; only short, human messages get through.
const TECHNICAL =
  /violates|permission denied|row-level security|jwt|pgrst|duplicate key|syntax|does not exist|invalid input|null value|foreign key|schema cache|unexpected token|undefined is not|cannot read propert|typeerror|referenceerror|status code|\[object/i;

export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.') {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = String((error as { message: unknown }).message).trim();
    if (looksOffline(message)) return 'No internet connection. Check your connection and try again.';
    if (message && message.length <= 160 && !TECHNICAL.test(message)) return message;
  }
  return fallback;
}
