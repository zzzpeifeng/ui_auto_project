import { join } from 'path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TestModule } from './modules/test-module/entities/test-module.entity';
import { TestSuite } from './modules/test-suite/entities/test-suite.entity';
import { TestCase } from './modules/test-case/entities/test-case.entity';
import { TestStep } from './modules/test-step/entities/test-step.entity';
import { Device } from './modules/device/entities/device.entity';
import { Report } from './modules/report/entities/report.entity';
import { ExecutionTask } from './modules/executor/entities/execution-task.entity';
import { ExecutorModule } from './modules/executor/executor.module';
import { TestModulesModule } from './modules/test-module/test-module.module';
import { TestSuitesModule } from './modules/test-suite/test-suite.module';
import { TestCasesModule } from './modules/test-case/test-case.module';
import { ReportsModule } from './modules/report/report.module';
import { DevicesModule } from './modules/device/device.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot({
      type: 'sqljs',
      location: process.env.SQLITE_PATH || join(process.cwd(), 'ui_auto.sqlite'),
      autoSave: true,
      entities: [
        TestModule,
        TestSuite,
        TestCase,
        TestStep,
        Device,
        Report,
        ExecutionTask,
      ],
      synchronize: true,
    }),
    TestModulesModule,
    TestSuitesModule,
    TestCasesModule,
    ReportsModule,
    DevicesModule,
    ExecutorModule,
  ],
})
export class AppModule {}
