import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TestCase } from './entities/test-case.entity';
import { TestStep } from '../test-step/entities/test-step.entity';
import { TestSuite } from '../test-suite/entities/test-suite.entity';
import { TestCaseController } from './test-case.controller';
import { TestCaseService } from './test-case.service';

@Module({
  imports: [TypeOrmModule.forFeature([TestCase, TestStep, TestSuite])],
  controllers: [TestCaseController],
  providers: [TestCaseService],
  exports: [TestCaseService],
})
export class TestCasesModule {}
