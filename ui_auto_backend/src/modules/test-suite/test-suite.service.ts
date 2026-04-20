import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { TestSuite } from './entities/test-suite.entity';
import { TestCase } from '../test-case/entities/test-case.entity';
import { CreateTestSuiteDto } from './dto/create-test-suite.dto';
import { UpdateTestSuiteDto } from './dto/update-test-suite.dto';

@Injectable()
export class TestSuiteService {
  constructor(
    @InjectRepository(TestSuite)
    private readonly suiteRepo: Repository<TestSuite>,
    @InjectRepository(TestCase)
    private readonly caseRepo: Repository<TestCase>,
  ) {}

  findAll(moduleId?: number) {
    return this.suiteRepo.find({
      ...(moduleId != null ? { where: { moduleId } } : {}),
      relations: ['module', 'cases'],
      order: { id: 'ASC' },
    });
  }

  async findOne(id: number) {
    const s = await this.suiteRepo.findOne({
      where: { id },
      relations: ['module', 'cases', 'cases.steps'],
    });
    if (!s) throw new NotFoundException(`Suite ${id} not found`);
    if (s.cases?.length) {
      s.cases.sort((a, b) => a.id - b.id);
      for (const c of s.cases) {
        c.steps?.sort((x, y) => x.order - y.order);
      }
    }
    return s;
  }

  create(dto: CreateTestSuiteDto) {
    const s = this.suiteRepo.create({
      name: dto.name.trim(),
      moduleId: dto.moduleId,
    });
    return this.suiteRepo.save(s);
  }

  async update(id: number, dto: UpdateTestSuiteDto) {
    const s = await this.suiteRepo.findOne({ where: { id } });
    if (!s) throw new NotFoundException(`Suite ${id} not found`);
    if (dto.name !== undefined) s.name = dto.name.trim();
    if (dto.moduleId !== undefined) s.moduleId = dto.moduleId;
    return this.suiteRepo.save(s);
  }

  async remove(id: number) {
    const res = await this.suiteRepo.delete(id);
    if (!res.affected) throw new NotFoundException(`Suite ${id} not found`);
    return { id };
  }

  async setCases(suiteId: number, caseIds: number[]) {
    const suite = await this.suiteRepo.findOne({
      where: { id: suiteId },
      relations: ['cases'],
    });
    if (!suite) throw new NotFoundException(`Suite ${suiteId} not found`);
    const cases =
      caseIds.length === 0
        ? []
        : await this.caseRepo.find({ where: { id: In(caseIds) } });
    suite.cases = cases;
    return this.suiteRepo.save(suite);
  }
}
