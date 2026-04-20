import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Report } from './entities/report.entity';

@Injectable()
export class ReportService {
  constructor(
    @InjectRepository(Report)
    private readonly repo: Repository<Report>,
  ) {}

  findAll() {
    return this.repo.find({
      relations: ['testCase', 'suite'],
      order: { id: 'DESC' },
    });
  }

  async findOne(id: number) {
    const r = await this.repo.findOne({
      where: { id },
      relations: ['testCase', 'suite'],
    });
    if (!r) throw new NotFoundException(`Report ${id} not found`);
    return r;
  }
}
