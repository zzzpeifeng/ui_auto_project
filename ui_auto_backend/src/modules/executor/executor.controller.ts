import { Body, Controller, Post } from '@nestjs/common';
import { ExecutorService } from './executor.service';
import { StartExecutionDto } from './dto/start-execution.dto';

@Controller('executor')
export class ExecutorController {
  constructor(private readonly executorService: ExecutorService) {}

  @Post('start')
  start(@Body() dto: StartExecutionDto) {
    return this.executorService.startExecution(dto);
  }
}
