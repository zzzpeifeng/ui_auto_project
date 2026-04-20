import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { TestCase } from './entities/test-case.entity';
import { TestStep } from '../test-step/entities/test-step.entity';
import { TestSuite } from '../test-suite/entities/test-suite.entity';
import { CreateTestCaseDto } from './dto/create-test-case.dto';
import { UpdateTestCaseDto } from './dto/update-test-case.dto';
import { TestStepInputDto } from './dto/test-step-input.dto';

@Injectable()
export class TestCaseService {
  constructor(
    @InjectRepository(TestCase)
    private readonly caseRepo: Repository<TestCase>,
    @InjectRepository(TestStep)
    private readonly stepRepo: Repository<TestStep>,
    @InjectRepository(TestSuite)
    private readonly suiteRepo: Repository<TestSuite>,
  ) {}

  async findAll(suiteId?: number) {
    if (suiteId) {
      const rows = await this.caseRepo
        .createQueryBuilder('c')
        .innerJoin('c.suites', 's', 's.id = :sid', { sid: suiteId })
        .leftJoinAndSelect('c.steps', 'st')
        .leftJoinAndSelect('c.suites', 'su')
        .orderBy('c.id', 'ASC')
        .addOrderBy('st.order', 'ASC')
        .getMany();
      return rows;
    }
    const rows = await this.caseRepo.find({
      relations: ['steps', 'suites'],
      order: { id: 'ASC' },
    });
    for (const c of rows) {
      c.steps?.sort((x, y) => x.order - y.order);
    }
    return rows;
  }

  async findOne(id: number) {
    const c = await this.caseRepo.findOne({
      where: { id },
      relations: ['steps', 'suites'],
    });
    if (!c) throw new NotFoundException(`TestCase ${id} not found`);
    c.steps?.sort((x, y) => x.order - y.order);
    return c;
  }

  async create(dto: CreateTestCaseDto) {
    const tc = this.caseRepo.create({
      name: dto.name.trim(),
      description: dto.description?.trim() ?? null,
    });
    await this.caseRepo.save(tc);

    if (dto.suiteIds?.length) {
      const suites = await this.suiteRepo.find({
        where: { id: In(dto.suiteIds) },
      });
      tc.suites = suites;
      await this.caseRepo.save(tc);
    }

    if (dto.steps?.length) {
      await this.replaceSteps(tc.id, dto.steps);
    }

    return this.findOne(tc.id);
  }

  async update(id: number, dto: UpdateTestCaseDto) {
    const tc = await this.caseRepo.findOne({
      where: { id },
      relations: ['suites'],
    });
    if (!tc) throw new NotFoundException(`TestCase ${id} not found`);

    if (dto.name !== undefined) tc.name = dto.name.trim();
    if (dto.description !== undefined) {
      tc.description = dto.description === null ? null : dto.description.trim();
    }

    if (dto.suiteIds !== undefined) {
      tc.suites =
        dto.suiteIds.length === 0
          ? []
          : await this.suiteRepo.find({ where: { id: In(dto.suiteIds) } });
    }

    await this.caseRepo.save(tc);

    if (dto.steps !== undefined) {
      await this.replaceSteps(id, dto.steps);
    }

    return this.findOne(id);
  }

  async remove(id: number) {
    const res = await this.caseRepo.delete(id);
    if (!res.affected) throw new NotFoundException(`TestCase ${id} not found`);
    return { id };
  }

  private async replaceSteps(caseId: number, steps: TestStepInputDto[]) {
    await this.stepRepo.delete({ caseId });
    if (!steps.length) return;
    const entities = steps.map((s, i) =>
      this.stepRepo.create({
        caseId,
        promptText: s.promptText.trim(),
        targetDevice: s.targetDevice.trim(),
        stepType: s.stepType,
        order: i,
      }),
    );
    await this.stepRepo.save(entities);
  }
}
