import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TestModule } from './entities/test-module.entity';
import { TestModuleController } from './test-module.controller';
import { TestModuleService } from './test-module.service';

@Module({
  imports: [TypeOrmModule.forFeature([TestModule])],
  controllers: [TestModuleController],
  providers: [TestModuleService],
  exports: [TestModuleService],
})
export class TestModulesModule {}
