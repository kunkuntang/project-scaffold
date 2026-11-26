import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service.js';

@ApiTags('应用')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({ summary: '获取应用欢迎信息' })
  @ApiOkResponse({ content: { 'text/html': { schema: { type: 'string' } } } })
  getHello(): string {
    return this.appService.getHello();
  }
}
