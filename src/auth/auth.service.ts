import { Injectable, UnauthorizedException, BadRequestException, HttpException, ServiceUnavailableException } from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';

type OAuthFlow = {
  verifier: string;
  kind: 'signin' | 'link';
  accessToken?: string;
  createdAt: number;
  result?: Record<string, unknown>;
};

@Injectable()
export class AuthService {
  private readonly flows = new Map<string, OAuthFlow>();

  private get supabaseUrl(): string {
    const value = process.env.SUPABASE_URL?.trim();
    if (!value) throw new ServiceUnavailableException('SUPABASE_URL is not configured.');
    return value.replace(/\/+$/, '');
  }

  private get publishableKey(): string {
    const value = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
    if (!value) throw new ServiceUnavailableException('SUPABASE_PUBLISHABLE_KEY is not configured.');
    return value;
  }

  private get publicApiUrl(): string {
    const value = process.env.API_PUBLIC_URL?.trim();
    if (!value) throw new ServiceUnavailableException('API_PUBLIC_URL is not configured.');
    return value.replace(/\/+$/, '');
  }

  private async authRequest(path: string, method: string, body?: unknown, accessToken?: string): Promise<Record<string, unknown>> {
    const headers: Record<string, string> = {
      apikey: this.publishableKey,
      'Content-Type': 'application/json',
    };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

    let response: Response;
    try {
      response = await fetch(`${this.supabaseUrl}/auth/v1/${path}`, {
        method,
        headers,
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch {
      throw new ServiceUnavailableException('Supabase Auth could not be reached.');
    }

    const payload = await response.json().catch(() => ({})) as Record<string, unknown>;
    if (!response.ok) {
      const message = String(payload.msg ?? payload.message ?? payload.error_description ?? payload.error ?? 'Authentication request failed.');
      // Preserve upstream rate-limit and server errors. The game only discards a
      // locally saved session for a real credential rejection, not a transient
      // Supabase outage or throttled refresh request.
      if (response.status === 400) throw new BadRequestException(message);
      throw new HttpException(message, response.status);
    }
    return payload;
  }

  async signUp(body: Record<string, unknown>): Promise<Record<string, unknown>> {
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const fullName = String(body.full_name ?? '').trim();
    if (!email || !email.includes('@') || password.length < 8) {
      throw new BadRequestException('Enter a valid email and a password with at least 8 characters.');
    }
    const emailRedirect = `${this.publicApiUrl}/api/auth/email/confirmed`;
    const result = await this.authRequest(`signup?redirect_to=${encodeURIComponent(emailRedirect)}`, 'POST', {
      email,
      password,
      data: fullName ? { full_name: fullName } : {},
    });

    // Supabase sign-up nests tokens under "session", unlike password sign-in.
    // Normalize the response so the Godot client can restore either flow identically.
    const session = result.session;
    if (session && typeof session === 'object') {
      return { ...(session as Record<string, unknown>), user: result.user };
    }
    return { user: result.user, confirmation_required: true };
  }

  async signIn(body: Record<string, unknown>): Promise<Record<string, unknown>> {
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    if (!email || !password) throw new BadRequestException('Email and password are required.');
    return this.authRequest('token?grant_type=password', 'POST', { email, password });
  }

  async signOut(accessToken: string): Promise<Record<string, unknown>> {
    if (!accessToken) return { success: true };
    await this.authRequest('logout', 'POST', {}, accessToken);
    return { success: true };
  }

  async refresh(body: Record<string, unknown>): Promise<Record<string, unknown>> {
    const refreshToken = String(body.refresh_token ?? '');
    if (!refreshToken) throw new BadRequestException('A refresh token is required.');
    return this.authRequest('token?grant_type=refresh_token', 'POST', { refresh_token: refreshToken });
  }

  async verifyUser(accessToken: string): Promise<{ id: string; email?: string }> {
    if (!accessToken) throw new UnauthorizedException('Sign in to continue.');
    const user = await this.authRequest('user', 'GET', undefined, accessToken);
    const id = String(user.id ?? '');
    if (!id) throw new UnauthorizedException('Supabase did not return a valid user identity.');
    return { id, ...(typeof user.email === 'string' ? { email: user.email } : {}) };
  }

  private createFlow(kind: 'signin' | 'link', accessToken?: string): { id: string; verifier: string; challenge: string } {
    this.cleanupFlows();
    const id = randomUUID();
    const verifier = randomBytes(48).toString('base64url');
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    this.flows.set(id, { verifier, kind, ...(accessToken ? { accessToken } : {}), createdAt: Date.now() });
    return { id, verifier, challenge };
  }

  async startGoogleSignIn(): Promise<{ flow_id: string; authorization_url: string }> {
    const flow = this.createFlow('signin');
    const redirect = `${this.publicApiUrl}/api/auth/google/callback?flow_id=${encodeURIComponent(flow.id)}`;
    const url = new URL(`${this.supabaseUrl}/auth/v1/authorize`);
    url.searchParams.set('provider', 'google');
    url.searchParams.set('redirect_to', redirect);
    url.searchParams.set('code_challenge', flow.challenge);
    url.searchParams.set('code_challenge_method', 's256');
    return { flow_id: flow.id, authorization_url: url.toString() };
  }

  async startGoogleLink(accessToken: string): Promise<{ flow_id: string; authorization_url: string }> {
    await this.verifyUser(accessToken);
    const flow = this.createFlow('link', accessToken);
    const redirect = `${this.publicApiUrl}/api/auth/google/callback?flow_id=${encodeURIComponent(flow.id)}`;
    const url = new URL(`${this.supabaseUrl}/auth/v1/user/identities/authorize`);
    url.searchParams.set('provider', 'google');
    url.searchParams.set('scopes', 'openid email profile');
    url.searchParams.set('redirect_to', redirect);
    url.searchParams.set('code_challenge', flow.challenge);
    url.searchParams.set('code_challenge_method', 's256');

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'GET',
        redirect: 'manual',
        headers: {
          apikey: this.publishableKey,
          Authorization: `Bearer ${accessToken}`,
        },
      });
    } catch {
      this.flows.delete(flow.id);
      throw new ServiceUnavailableException('Supabase Google linking could not be reached.');
    }

    const location = response.headers.get('location');
    if (!location || (response.status !== 302 && response.status !== 303)) {
      this.flows.delete(flow.id);
      const text = await response.text().catch(() => '');
      throw new BadRequestException(text || 'Supabase did not return a Google authorization redirect. Check that Google sign-in and manual identity linking are enabled.');
    }
    return { flow_id: flow.id, authorization_url: location };
  }

  async handleGoogleCallback(flowId: string, code: string, error?: string): Promise<void> {
    const flow = this.flows.get(flowId);
    if (!flow) return;
    if (error || !code) {
      flow.result = { success: false, error: error || 'Google did not return an authorization code.' };
      return;
    }

    try {
      const payload = await this.authRequest('token?grant_type=pkce', 'POST', {
        auth_code: code,
        code_verifier: flow.verifier,
      }, flow.accessToken);

      if (flow.kind === 'link') {
        flow.result = { success: true, linked: true, user: payload.user ?? null };
      } else {
        flow.result = {
          success: true,
          access_token: payload.access_token,
          refresh_token: payload.refresh_token,
          expires_in: payload.expires_in,
          token_type: payload.token_type,
          user: payload.user,
        };
      }
    } catch (errorValue) {
      const message = errorValue instanceof Error ? errorValue.message : 'Google authentication failed.';
      flow.result = { success: false, error: message };
    }
  }

  getGoogleFlowResult(flowId: string): { status: 'pending' } | Record<string, unknown> {
    this.cleanupFlows();
    const flow = this.flows.get(flowId);
    if (!flow) throw new BadRequestException('This Google sign-in session expired. Please try again.');
    if (!flow.result) return { status: 'pending' };
    const result = flow.result;
    this.flows.delete(flowId);
    return result;
  }

  private cleanupFlows(): void {
    const cutoff = Date.now() - 5 * 60 * 1000;
    for (const [id, flow] of this.flows) {
      if (flow.createdAt < cutoff) this.flows.delete(id);
    }
  }
}
