import { Body, Controller, Get, Param, Post, Query, Req, Res, UnauthorizedException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private getBearerToken(request: Request): string {
    const header = request.headers.authorization ?? '';
    const match = /^Bearer\s+(.+)$/i.exec(header);
    if (!match) throw new UnauthorizedException('A Supabase access token is required.');
    return match[1];
  }

  @Post('signup')
  signUp(@Body() body: Record<string, unknown>) {
    return this.authService.signUp(body);
  }

  @Post('signin')
  signIn(@Body() body: Record<string, unknown>) {
    return this.authService.signIn(body);
  }

  @Post('refresh')
  refresh(@Body() body: Record<string, unknown>) {
    return this.authService.refresh(body);
  }

  @Post('signout')
  signOut(@Req() request: Request) {
    return this.authService.signOut(this.getBearerToken(request));
  }

  @Get('email/confirmed')
  emailConfirmed(@Res() response: Response): void {
    response.status(200).type('html').send(
      '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Digital World</title></head><body style="font-family:system-ui;background:#111;color:#eee;padding:32px;text-align:center"><h2>Email verified</h2><p>Your Digital World account is ready. Return to the game and sign in with your email and password.</p></body></html>',
    );
  }

  @Post('google/start')
  startGoogleSignIn() {
    return this.authService.startGoogleSignIn();
  }

  @Post('google/link/start')
  startGoogleLink(@Req() request: Request) {
    return this.authService.startGoogleLink(this.getBearerToken(request));
  }

  @Get('google/callback')
  async googleCallback(
    @Query('flow_id') flowId: string,
    @Query('code') code: string,
    @Query('error') error: string,
    @Query('error_description') errorDescription: string,
    @Query('error_code') errorCode: string,
    @Res() response: Response,
  ): Promise<void> {
    await this.authService.handleGoogleCallback(flowId ?? '', code ?? '', errorDescription || errorCode || error);
    response.status(200).type('html').send(
      '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Digital World</title></head><body style="font-family:system-ui;background:#111;color:#eee;padding:32px;text-align:center"><h2>Digital World</h2><p>Google authentication finished. Return to the game to continue.</p></body></html>',
    );
  }

  @Get('google/result/:flowId')
  googleFlowResult(@Param('flowId') flowId: string) {
    return this.authService.getGoogleFlowResult(flowId);
  }
}
