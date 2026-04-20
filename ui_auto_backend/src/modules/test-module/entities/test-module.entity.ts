import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { TestSuite } from '../../test-suite/entities/test-suite.entity';

@Entity('test_modules')
export class TestModule {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @OneToMany(() => TestSuite, (suite) => suite.module)
  suites: TestSuite[];
}
