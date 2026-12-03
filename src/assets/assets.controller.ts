import { Controller, Get, Header, Param, Query } from '@nestjs/common';
import { AssetsService } from './assets.service.js';

@Controller('assets')
export class AssetsController {
  constructor(private readonly assetsService: AssetsService) {}

  @Get()
  @Header('Cache-Control', 'public, max-age=30, stale-while-revalidate=60')
  list(@Query('category') category?: string) {
    return this.assetsService.list(category);
  }

  @Get(':assetId')
  @Header('Cache-Control', 'public, max-age=30, stale-while-revalidate=60')
  getOne(@Param('assetId') assetId: string) {
    return this.assetsService.getOne(assetId);
  }
}
