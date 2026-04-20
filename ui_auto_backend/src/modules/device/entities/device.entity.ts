import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('devices')
export class Device {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'serial_no', type: 'varchar', length: 255, unique: true })
  serialNo: string;

  @Column({ type: 'varchar', length: 128, unique: true })
  alias: string;

  @Column({ type: 'varchar', length: 64, default: 'unknown' })
  status: string;

  @Column({ name: 'last_seen', type: 'datetime', nullable: true })
  lastSeen: Date | null;
}
