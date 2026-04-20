"""
TaskConsumer - 任务消费者核心类

采用主动拉取模式:
1. 定期向后端发起长轮询请求
2. 获取任务后执行
3. 上报执行结果
4. 发送心跳保活
"""
from __future__ import annotations

import asyncio
import json
import signal
import time
import uuid
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

import httpx

from core.config import settings
from core.logger import get_logger
from services.execution import ExecutionService

logger = get_logger(__name__)


@dataclass
class TaskPayload:
    """任务载荷"""
    task_id: int
    execution_id: str
    case_id: int
    case_name: Optional[str]
    tasks: Dict[str, List[Dict[str, Any]]]
    devices: Dict[str, Dict[str, str]]
    report_id: Optional[int] = None


@dataclass
class ConsumerConfig:
    """消费者配置"""
    backend_url: str
    agent_id: str
    agent_name: str
    poll_timeout: int = 30       # 长轮询超时(秒)
    poll_interval: int = 5        # 无任务重试间隔(秒)
    heartbeat_interval: int = 30  # 心跳间隔(秒)
    heartbeat_timeout: int = 120  # 心跳超时(秒)
    max_retries: int = 5          # 最大重试次数


class PollingClient:
    """
    HTTP 轮询客户端

    负责与后端 API 通信:
    - poll_task(): 长轮询获取任务
    - send_heartbeat(): 发送心跳
    - complete_task(): 完成任务
    """

    def __init__(self, config: ConsumerConfig) -> None:
        self.config = config
        self.client = httpx.AsyncClient(timeout=config.poll_timeout + 10)

    async def poll_task(self) -> Optional[TaskPayload]:
        """发起长轮询请求获取任务"""
        try:
            resp = await self.client.post(
                f"{self.config.backend_url}/api/tasks/poll",
                json={
                    "agentId": self.config.agent_id,
                    "timeout": self.config.poll_timeout,
                },
                timeout=self.config.poll_timeout + 10,
            )
            resp.raise_for_status()
            data = resp.json()

            if data.get("hasTask") and data.get("task"):
                # 后端返回 camelCase，映射为 snake_case
                t = data["task"]
                return TaskPayload(
                    task_id=t["taskId"],
                    execution_id=t["executionId"],
                    case_id=t["caseId"],
                    case_name=t.get("caseName"),
                    tasks=t["tasks"],
                    devices=t["devices"],
                    report_id=t.get("reportId"),
                )
            return None

        except httpx.TimeoutException:
            # 长轮询超时 = 正常无任务
            return None
        except httpx.HTTPStatusError as e:
            logger.error(f"HTTP error during poll: {e.response.status_code}")
            return None
        except Exception as e:
            logger.error(f"Poll error: {e}")
            return None

    async def send_heartbeat(self, task_id: int) -> bool:
        """发送心跳"""
        try:
            resp = await self.client.post(
                f"{self.config.backend_url}/api/tasks/{task_id}/heartbeat",
                json={"agentId": self.config.agent_id},
                timeout=10,
            )
            resp.raise_for_status()
            data = resp.json()
            return data.get("ok", False)
        except Exception as e:
            logger.warning(f"Heartbeat failed: {e}")
            return False

    async def complete_task(
        self,
        task_id: int,
        status: str,
        result: Optional[Dict[str, Any]] = None,
        error: Optional[str] = None,
    ) -> bool:
        """完成任务，上报结果"""
        try:
            resp = await self.client.post(
                f"{self.config.backend_url}/api/tasks/{task_id}/complete",
                json={
                    "agentId": self.config.agent_id,
                    "status": status,
                    "result": json.dumps(result) if result else None,
                    "error": error,
                },
                timeout=30,
            )
            resp.raise_for_status()
            logger.info(f"Task {task_id} completed with status: {status}")
            return True
        except Exception as e:
            logger.error(f"Complete task failed: {e}")
            return False

    async def close(self) -> None:
        """关闭客户端"""
        await self.client.aclose()


class HeartbeatManager:
    """心跳管理器"""

    def __init__(
        self,
        client: PollingClient,
        interval: int = 30,
        timeout: int = 120,
    ) -> None:
        self.client = client
        self.interval = interval
        self.timeout = timeout
        self._task_id: Optional[int] = None
        self._last_heartbeat: float = 0
        self._running: bool = False
        self._task: Optional[asyncio.Task] = None

    def start(self, task_id: int) -> None:
        """启动心跳"""
        self._task_id = task_id
        self._last_heartbeat = time.time()
        self._running = True
        self._task = asyncio.create_task(self._heartbeat_loop())
        logger.info(f"Heartbeat started for task {task_id}")

    async def stop(self) -> None:
        """停止心跳"""
        self._running = False
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None
        logger.info(f"Heartbeat stopped for task {self._task_id}")
        self._task_id = None

    async def _heartbeat_loop(self) -> None:
        """心跳循环"""
        while self._running:
            await asyncio.sleep(self.interval)
            if not self._running or self._task_id is None:
                break

            # 检查是否超时
            elapsed = time.time() - self._last_heartbeat
            if elapsed > self.timeout:
                logger.warning(
                    f"Heartbeat timeout for task {self._task_id}, "
                    f"elapsed: {elapsed:.1f}s"
                )
                break

            # 发送心跳
            if self._task_id:
                ok = await self.client.send_heartbeat(self._task_id)
                if ok:
                    self._last_heartbeat = time.time()
                else:
                    logger.warning(f"Heartbeat failed for task {self._task_id}")

    @property
    def is_alive(self) -> bool:
        """检查心跳是否正常"""
        if not self._running:
            return False
        elapsed = time.time() - self._last_heartbeat
        return elapsed <= self.timeout


class TaskConsumer:
    """
    任务消费者主类

    工作流程:
    1. 启动后进入主循环
    2. 定期向后端轮询任务
    3. 获得任务后启动执行流程
    4. 完成后继续轮询
    """

    def __init__(
        self,
        backend_url: Optional[str] = None,
        agent_id: Optional[str] = None,
        agent_name: Optional[str] = None,
    ) -> None:
        # 生成 Agent ID
        _agent_id = (
            agent_id
            or settings.agent_id
            or f"agent_{uuid.uuid4().hex[:8]}"
        )

        self.config = ConsumerConfig(
            backend_url=backend_url or settings.backend_url,
            agent_id=_agent_id,
            agent_name=agent_name or settings.agent_name or "UI_Auto_Agent",
            poll_timeout=settings.poll_timeout,
            poll_interval=settings.poll_interval,
            heartbeat_interval=settings.heartbeat_interval,
            heartbeat_timeout=settings.heartbeat_timeout,
        )

        self.client = PollingClient(self.config)
        self.executor = ExecutionService()
        self.heartbeat_mgr = HeartbeatManager(
            self.client,
            interval=self.config.heartbeat_interval,
            timeout=self.config.heartbeat_timeout,
        )

        self._running = False
        self._current_task: Optional[TaskPayload] = None
        self._retry_count = 0
        self._retry_delay = self.config.poll_interval

        # 注册信号处理器
        signal.signal(signal.SIGINT, self._handle_shutdown)
        signal.signal(signal.SIGTERM, self._handle_shutdown)

    def _handle_shutdown(self, signum, frame) -> None:
        """处理关闭信号"""
        logger.info(f"Received signal {signum}, shutting down...")
        self._running = False

    async def start(self) -> None:
        """启动消费循环"""
        self._running = True
        logger.info(
            f"TaskConsumer started: agent_id={self.config.agent_id}, "
            f"backend={self.config.backend_url}"
        )

        try:
            while self._running:
                await self._poll_and_execute()
        except asyncio.CancelledError:
            logger.info("Consumer cancelled")
        except Exception as e:
            logger.exception(f"Consumer error: {e}")
        finally:
            await self.shutdown()

    async def shutdown(self) -> None:
        """关闭消费者"""
        self._running = False
        await self.heartbeat_mgr.stop()
        await self.client.close()
        logger.info("TaskConsumer stopped")

    async def _poll_and_execute(self) -> None:
        """轮询并执行任务"""
        # 重试延迟 (指数退避)
        delay = min(self._retry_delay * (2 ** self._retry_count), 60)

        try:
            # 轮询获取任务
            task = await self.client.poll_task()

            if task:
                self._retry_count = 0
                self._retry_delay = self.config.poll_interval
                await self._execute_task(task)
            else:
                # 无任务，正常等待
                logger.debug(f"No task, waiting {self.config.poll_interval}s")
                await asyncio.sleep(self.config.poll_interval)

        except httpx.ConnectError as e:
            # 连接失败，重试
            logger.warning(f"Connection error: {e}, retry in {delay}s")
            self._retry_count = min(self._retry_count + 1, self.config.max_retries)
            await asyncio.sleep(delay)

        except Exception as e:
            logger.exception(f"Poll error: {e}")
            self._retry_count = min(self._retry_count + 1, self.config.max_retries)
            await asyncio.sleep(delay)

    async def _execute_task(self, task: TaskPayload) -> None:
        """执行单个任务"""
        logger.info(
            f"Executing task {task.task_id}: case={task.case_name}, "
            f"execution={task.execution_id}"
        )

        self._current_task = task

        # 启动心跳
        self.heartbeat_mgr.start(task.task_id)

        try:
            # 执行任务
            result = await self.executor.execute(
                execution_id=task.execution_id,
                tasks=task.tasks,
                devices=task.devices,
            )

            # 发送完成请求
            success = result.get("ok", True)
            await self.client.complete_task(
                task_id=task.task_id,
                status="passed" if success else "failed",
                result=result,
            )

        except asyncio.CancelledError:
            logger.warning(f"Task {task.task_id} cancelled")
            await self.client.complete_task(
                task_id=task.task_id,
                status="failed",
                error="Task cancelled",
            )
            raise

        except Exception as e:
            logger.exception(f"Task execution error: {e}")
            await self.client.complete_task(
                task_id=task.task_id,
                status="failed",
                error=str(e),
            )

        finally:
            # 停止心跳
            await self.heartbeat_mgr.stop()
            self._current_task = None

    @property
    def is_running(self) -> bool:
        """检查是否运行中"""
        return self._running

    @property
    def current_task(self) -> Optional[TaskPayload]:
        """获取当前任务"""
        return self._current_task

    @property
    def agent_id(self) -> str:
        """获取 Agent ID"""
        return self.config.agent_id
