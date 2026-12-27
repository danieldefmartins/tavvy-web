export const MIN_PASSWORD = 8;
/** Turns what the sign-in service says into one plain sentence that tells people what to do. */
export function authProblem(error: unknown): string {
  const text = String((error as { message?: string })?.message || '').toLowerCase(), code = String((error as { code?: string })?.code || '');
  if (code === 'invalid_credentials' || text.includes('invalid login')) return 'That email and password do not match. Try again, or choose a new password.';
  if (code === 'email_not_confirmed' || text.includes('not confirmed')) return 'Open the link we emailed you first, then sign in.';
  if (code === 'user_already_exists' || text.includes('already registered')) return 'This email already has an account. Sign in instead.';
  if (code.includes('rate_limit') || text.includes('rate limit') || text.includes('for security purposes')) return 'Please wait a minute, then try again.';
  if (code === 'same_password' || text.includes('different from the old')) return 'That is your current password. Choose a different one.';
  if (code === 'weak_password' || text.includes('password should')) return 'That password is too easy to guess. Try a longer one.';
  if (text.includes('invalid') && text.includes('email')) return 'Enter your email address.';
  if (text.includes('fetch') || text.includes('network')) return 'We could not connect. Check your internet and try again.';
  return 'That did not work. Please try again.';
}
