import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CareersController } from './careers.controller.js';
import { CareersService } from './careers.service.js';

@Module({
  imports: [AuthModule],
  controllers: [CareersController],
  providers: [CareersService],
})
export class CareersModule {}
