import { describe, expect, it } from '@jest/globals';
import {
  forgotPasswordSchema,
  loginSchema,
  registerFormSchema,
  registerSchema,
  resetPasswordSchema,
} from '../schemas/auth.schema';

describe('auth schemas', () => {
  it('accepts regular household registration but never allows public admin registration', () => {
    const user = {
      name: 'Alex Green',
      email: 'alex@example.com',
      password: 'StrongPass1',
      role: 'USER',
    };
    expect(registerSchema.safeParse(user).success).toBe(true);
    expect(registerSchema.safeParse({ ...user, role: 'ADMIN' }).success).toBe(false);
  });

  it.each(['COLLECTOR', 'RECYCLING_CENTER'])('requires complete credentials for %s', role => {
    const partner = {
      name: 'Alex Green',
      email: 'alex@example.com',
      password: 'StrongPass1',
      role,
      organizationName: 'Green Collectors',
      registrationNo: 'REG-1',
    };
    expect(registerSchema.safeParse(partner).success).toBe(false);
    const complete = { ...partner, documentUrl: 'https://example.org/doc' };
    expect(registerSchema.safeParse(complete).success).toBe(true);
    expect(registerSchema.safeParse({ ...complete, registrationNo: ' ' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...complete, documentUrl: 'http://example.org' }).success).toBe(false);
  });

  it('validates the F4 confirmation field without sending it to the backend', () => {
    const form = {
      name: 'Alex Green',
      email: 'alex@example.com',
      password: 'StrongPass1',
      confirmPassword: 'StrongPass1',
      phone: '',
      role: 'USER' as const,
      organizationName: '',
    };
    expect(registerFormSchema.safeParse(form).success).toBe(true);
    expect(registerFormSchema.safeParse({ ...form, confirmPassword: 'Different2' }).success).toBe(
      false
    );
  });

  it('validates login email and non-empty password', () => {
    expect(loginSchema.safeParse({ email: 'alex@example.com', password: 'secret' }).success).toBe(
      true
    );
    expect(loginSchema.safeParse({ email: 'invalid', password: '' }).success).toBe(false);
  });

  it('validates reset email and matching strong passwords', () => {
    expect(forgotPasswordSchema.safeParse({ email: 'alex@example.com' }).success).toBe(true);
    const reset = {
      token: 'secure-reset-code',
      newPassword: 'StrongPass1',
      confirmPassword: 'StrongPass1',
    };
    expect(resetPasswordSchema.safeParse(reset).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ ...reset, confirmPassword: 'OtherPass2' }).success).toBe(
      false
    );
  });
});
