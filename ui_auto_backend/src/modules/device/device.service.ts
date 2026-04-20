import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Device } from './entities/device.entity';
import { CreateDeviceDto } from './dto/create-device.dto';
import { UpdateDeviceDto } from './dto/update-device.dto';

@Injectable()
export class DeviceService {
  constructor(
    @InjectRepository(Device)
    private readonly repo: Repository<Device>,
  ) {}

  findAll() {
    return this.repo.find({ order: { id: 'ASC' } });
  }

  async findOne(id: number) {
    const d = await this.repo.findOne({ where: { id } });
    if (!d) throw new NotFoundException(`Device ${id} not found`);
    return d;
  }

  create(dto: CreateDeviceDto) {
    const d = this.repo.create({
      serialNo: dto.serialNo.trim(),
      alias: dto.alias.trim(),
      status: dto.status?.trim() || 'unknown',
    });
    return this.repo.save(d);
  }

  async update(id: number, dto: UpdateDeviceDto) {
    const d = await this.repo.findOne({ where: { id } });
    if (!d) throw new NotFoundException(`Device ${id} not found`);
    if (dto.serialNo !== undefined) d.serialNo = dto.serialNo.trim();
    if (dto.alias !== undefined) d.alias = dto.alias.trim();
    if (dto.status !== undefined) d.status = dto.status.trim();
    return this.repo.save(d);
  }

  async remove(id: number) {
    const res = await this.repo.delete(id);
    if (!res.affected) throw new NotFoundException(`Device ${id} not found`);
    return { id };
  }
}
