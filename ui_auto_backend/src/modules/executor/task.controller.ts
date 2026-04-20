import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { TaskService } from './task.service';
import {
  PollTaskDto,
  CompleteTaskDto,
  HeartbeatDto,
  CreateTaskDto,
} from './dto/task.dto';

@Controller('tasks')
export class TaskController {
  constructor(private readonly taskService: TaskService) {}

  /**
   * POST /api/tasks/poll
   * Agent 长轮询获取任务
   */
  @Post('poll')
  poll(@Body() dto: PollTaskDto) {
    return this.taskService.pollTask(dto);
  }

  /**
   * POST /api/tasks/:id/complete
   * Agent 完成任务
   */
  @Post(':id/complete')
  complete(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: Omit<CompleteTaskDto, 'taskId'>,
  ) {
    return this.taskService.completeTask({ ...dto, taskId: id });
  }

  /**
   * POST /api/tasks/:id/heartbeat
   * Agent 心跳
   */
  @Post(':id/heartbeat')
  heartbeat(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: Omit<HeartbeatDto, 'taskId'>,
  ) {
    return this.taskService.heartbeat({ ...dto, taskId: id });
  }

  /**
   * POST /api/tasks
   * 创建新任务 (内部 API)
   */
  @Post()
  create(@Body() dto: CreateTaskDto) {
    return this.taskService.createTask(dto);
  }

  /**
   * GET /api/tasks
   * 列出最近任务
   */
  @Get()
  list(@Query('limit') limit?: string) {
    const l = limit ? parseInt(limit, 10) : 50;
    return this.taskService.listTasks(l);
  }

  /**
   * GET /api/tasks/:id
   * 获取任务详情
   */
  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.taskService.getTask(id);
  }

  /**
   * POST /api/tasks/:id/abandon
   * 废弃任务
   */
  @Post(':id/abandon')
  abandon(@Param('id', ParseIntPipe) id: number) {
    return this.taskService.abandonTask(id);
  }
}
