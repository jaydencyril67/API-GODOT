import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { AuthService } from '../auth/auth.service.js';

@Injectable()
export class CareersService {
  constructor(private readonly authService: AuthService) {}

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

  private async request(
    path: string,
    method: string,
    accessToken: string,
    body?: unknown,
  ): Promise<unknown> {
    const user = await this.authService.verifyUser(accessToken);
    let response: Response;
    try {
      response = await fetch(`${this.supabaseUrl}/rest/v1/${path}`, {
        method,
        headers: {
          apikey: this.publishableKey,
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
    } catch {
      throw new ServiceUnavailableException('Supabase Database could not be reached.');
    }

    const raw = await response.text();
    const payload = raw ? JSON.parse(raw) as unknown : null;
    if (!response.ok) {
      const detail = payload && typeof payload === 'object' ? String((payload as Record<string, unknown>).message ?? (payload as Record<string, unknown>).details ?? 'Database request failed.') : 'Database request failed.';
      throw new BadRequestException(detail);
    }
    return { user_id: user.id, data: payload };
  }

  async load(accessToken: string): Promise<unknown> {
    const user = await this.authService.verifyUser(accessToken);
    return this.request(`player_careers?select=*&owner_id=eq.${encodeURIComponent(user.id)}&limit=1`, 'GET', accessToken);
  }

  async create(accessToken: string, body: Record<string, unknown>): Promise<unknown> {
    const user = await this.authService.verifyUser(accessToken);
    const founderName = String(body.founder_name ?? '').trim();
    const companyName = String(body.company_name ?? '').trim();
    const insigniaId = Number(body.insignia_id ?? 1);
    const careerData = body.career_data;
    if (!founderName || !companyName || !Number.isInteger(insigniaId) || insigniaId < 1 || insigniaId > 50 || !careerData || typeof careerData !== 'object' || Array.isArray(careerData)) {
      throw new BadRequestException('Founder, company, insignia and career data are required.');
    }
    return this.request('player_careers', 'POST', accessToken, {
      owner_id: user.id,
      founder_name: founderName,
      company_name: companyName,
      insignia_id: insigniaId,
      career_data: careerData,
    });
  }

  async save(accessToken: string, body: Record<string, unknown>): Promise<unknown> {
    const user = await this.authService.verifyUser(accessToken);
    const careerData = body.career_data;
    if (!careerData || typeof careerData !== 'object' || Array.isArray(careerData)) {
      throw new BadRequestException('Valid career_data is required.');
    }
    const founderName = String(body.founder_name ?? '');
    const companyName = String(body.company_name ?? '');
    const insigniaId = Number(body.insignia_id ?? 1);
    return this.request(
      `player_careers?owner_id=eq.${encodeURIComponent(user.id)}`,
      'PATCH',
      accessToken,
      {
        founder_name: founderName,
        company_name: companyName,
        insignia_id: insigniaId,
        career_data: careerData,
        updated_at: new Date().toISOString(),
      },
    );
  }

  async delete(accessToken: string): Promise<unknown> {
    const user = await this.authService.verifyUser(accessToken);
    return this.request(`player_careers?owner_id=eq.${encodeURIComponent(user.id)}`, 'DELETE', accessToken);
  }
}
