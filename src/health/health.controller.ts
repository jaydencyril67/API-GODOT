import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get()
  getHealth() {
    return {
      status: 'ok',
      service: 'digital-world-api',
      timestamp: new Date().toISOString(),
    } as const;
  }
}
