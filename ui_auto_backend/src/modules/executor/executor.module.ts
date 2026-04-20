import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TestCase } from '../test-case/entities/test-case.entity';
import { TestStep } from '../test-step/entities/test-step.entity';
import { Device } from '../device/entities/device.entity';
import { Report } from '../report/entities/report.entity';
import { ExecutionTask } from './entities/execution-task.entity';
import { ExecutorService } from './executor.service';
import { ExecutorController } from './executor.controller';
import { TaskService } from './task.service';
import { TaskController } from './task.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      TestCase,
      TestStep,
      Device,
      Report,
      ExecutionTask,
    ]),
  ],
  controllers: [ExecutorController, TaskController],
  providers: [ExecutorService, TaskService],
  exports: [ExecutorService, TaskService],
})
export class ExecutorModule {}
