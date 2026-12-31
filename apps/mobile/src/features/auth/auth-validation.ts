import type {
  LoginCredentials,
  RegisterCredentials,
} from '@/types/auth';

export function validateLogin(
  credentials: LoginCredentials,
): string | null {
  const email = credentials.email.trim();

  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    return 'Enter a valid email address.';
  }

  if (
    credentials.password.length < 12 ||
    credentials.password.length > 128
  ) {
    return 'Password must contain 12 to 128 characters.';
  }

  return null;
}

export function validateRegister(
  credentials: RegisterCredentials,
): string | null {
  const name = credentials.displayName.trim();

  if (name.length < 2 || name.length > 80) {
    return 'Display name must contain 2 to 80 characters.';
  }

  return validateLogin(credentials);
}
