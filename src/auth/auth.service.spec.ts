import { HttpException } from '@nestjs/common';
import { AuthService } from './auth.service.js';

describe('AuthService refresh error handling', () => {
  let service: AuthService;

  beforeEach(() => {
    process.env.SUPABASE_URL = 'https://supabase.example.invalid';
    process.env.SUPABASE_PUBLISHABLE_KEY = 'test-publishable-key';
    service = new AuthService();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('preserves transient Supabase rate-limit status so clients keep saved sessions', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ message: 'Too many requests' }), {
          status: 429,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    let caught: unknown;
    try {
      await service.refresh({ refresh_token: 'test-refresh-token' });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(HttpException);
    expect((caught as HttpException).getStatus()).toBe(429);
  });

  it('keeps invalid refresh-token responses as credential errors', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: 'invalid_grant', message: 'Invalid refresh token' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    let caught: unknown;
    try {
      await service.refresh({ refresh_token: 'invalid-refresh-token' });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(HttpException);
    expect((caught as HttpException).getStatus()).toBe(400);
  });
});
