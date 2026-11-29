import { Body, Controller, Delete, Get, Headers, Post, Put, UnauthorizedException } from '@nestjs/common';
import { CareersService } from './careers.service.js';

@Controller('careers')
export class CareersController {
  constructor(private readonly careersService: CareersService) {}

  private token(authorization?: string): string {
    const match = /^Bearer\s+(.+)$/i.exec(authorization ?? '');
    if (!match) throw new UnauthorizedException('A Supabase access token is required.');
    return match[1];
  }

  @Get('me')
  load(@Headers('authorization') authorization?: string) {
    return this.careersService.load(this.token(authorization));
  }

  @Post()
  create(@Headers('authorization') authorization: string | undefined, @Body() body: Record<string, unknown>) {
    return this.careersService.create(this.token(authorization), body);
  }

  @Put('me')
  save(@Headers('authorization') authorization: string | undefined, @Body() body: Record<string, unknown>) {
    return this.careersService.save(this.token(authorization), body);
  }

  @Delete('me')
  delete(@Headers('authorization') authorization?: string) {
    return this.careersService.delete(this.token(authorization));
  }
}
