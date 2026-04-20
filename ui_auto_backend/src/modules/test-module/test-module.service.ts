import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TestModule } from './entities/test-module.entity';
import { CreateTestModuleDto } from './dto/create-test-module.dto';
import { UpdateTestModuleDto } from './dto/update-test-module.dto';

@Injectable()
export class TestModuleService {
  constructor(
    @InjectRepository(TestModule)
    private readonly repo: Repository<TestModule>,
  ) {}

  findAll() {
    return this.repo.find({ order: { id: 'ASC' } });
  }

  async findOne(id: number) {
    const m = await this.repo.findOne({
      where: { id },
      relations: ['suites'],
    });
    if (!m) throw new NotFoundException(`Module ${id} not found`);
    return m;
  }

  create(dto: CreateTestModuleDto) {
    const m = this.repo.create({ name: dto.name.trim() });
    return this.repo.save(m);
  }

  async update(id: number, dto: UpdateTestModuleDto) {
    const m = await this.repo.findOne({ where: { id } });
    if (!m) throw new NotFoundException(`Module ${id} not found`);
    if (dto.name !== undefined) m.name = dto.name.trim();
    return this.repo.save(m);
  }

  async remove(id: number) {
    const res = await this.repo.delete(id);
    if (!res.affected) throw new NotFoundException(`Module ${id} not found`);
    return { id };
  }
}
