import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TestSuite } from './entities/test-suite.entity';
import { TestCase } from '../test-case/entities/test-case.entity';
import { TestSuiteController } from './test-suite.controller';
import { TestSuiteService } from './test-suite.service';

@Module({
  imports: [TypeOrmModule.forFeature([TestSuite, TestCase])],
  controllers: [TestSuiteController],
  providers: [TestSuiteService],
  exports: [TestSuiteService],
})
export class TestSuitesModule {}
