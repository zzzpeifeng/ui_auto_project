import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { TestSuiteService } from './test-suite.service';
import { CreateTestSuiteDto } from './dto/create-test-suite.dto';
import { UpdateTestSuiteDto } from './dto/update-test-suite.dto';
import { SetSuiteCasesDto } from './dto/set-suite-cases.dto';

@Controller('test-suites')
export class TestSuiteController {
  constructor(private readonly service: TestSuiteService) {}

  @Get()
  findAll(@Query('moduleId') moduleId?: string) {
    const mid = moduleId ? parseInt(moduleId, 10) : undefined;
    return this.service.findAll(Number.isFinite(mid) ? mid : undefined);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateTestSuiteDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTestSuiteDto,
  ) {
    return this.service.update(id, dto);
  }

  @Put(':id/cases')
  setCases(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SetSuiteCasesDto,
  ) {
    return this.service.setCases(id, dto.caseIds);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.service.remove(id);
  }
}
