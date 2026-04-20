"""
UI Auto Agent - 应用入口

支持三种运行模式:
1. run_server() - 启动 FastAPI 服务 (被动模式，等待后端调用)
2. run_consumer() - 启动任务消费者 (主动模式，拉取后端任务)
3. run_cli() - 命令行交互模式

架构说明:
- api: 接口层（路由、请求/响应模型）
- agents: Agent 层（LLM 交互、规划）
- tools: 工具层（设备操作、动作执行）
- services: 服务层（业务逻辑编排）
- prompts: 提示词层
- core: 核心配置层
- cli: 命令行交互入口
- consumer: 任务消费模块 (主动拉取模式)
"""
from __future__ import annotations

import argparse
import asyncio
import sys
from typing import Optional

from core.config import settings
from core.logger import get_logger

logger = get_logger(__name__)


def _get_app():
    """延迟导入 FastAPI app，避免 CLI 模式加载不必要的依赖"""
    from fastapi import FastAPI
    from api.routes import agent, health

    app = FastAPI(
        title="UI Auto Agent",
        description="基于 LLM 的 Android UI 自动化测试框架",
        version="0.3.0",
    )

    app.include_router(health.router)
    app.include_router(agent.router)

    return app


def run_server() -> None:
    """启动 FastAPI 服务 (被动模式)"""
    app = _get_app()

    @app.on_event("startup")
    async def startup_event() -> None:
        logger.info(f"Starting server on {settings.agent_host}:{settings.agent_port}")

    @app.on_event("shutdown")
    async def shutdown_event() -> None:
        logger.info("Shutting down server")

    import uvicorn
    uvicorn.run(
        app,
        host=settings.agent_host,
        port=settings.agent_port,
        reload=False,
    )


def run_consumer(
    backend_url: Optional[str] = None,
    agent_id: Optional[str] = None,
    agent_name: Optional[str] = None,
) -> None:
    """启动任务消费者 (主动模式)"""
    from consumer import TaskConsumer

    logger.info("Starting Task Consumer (pull-based mode)")
    logger.info(f"Backend URL: {backend_url or settings.backend_url}")

    consumer = TaskConsumer(
        backend_url=backend_url,
        agent_id=agent_id,
        agent_name=agent_name,
    )

    try:
        asyncio.run(consumer.start())
    except KeyboardInterrupt:
        logger.info("Consumer interrupted by user")


def run_cli() -> None:
    """运行 CLI 模式"""
    from cli.main import main as cli_main
    cli_main()


def main() -> None:
    """主入口"""
    parser = argparse.ArgumentParser(description="UI Auto Agent")
    parser.add_argument(
        "mode",
        choices=["server", "consumer", "cli"],
        nargs="?",
        default="cli",
        help="运行模式: server (HTTP服务), consumer (任务消费), cli (命令行)",
    )
    parser.add_argument("--backend-url", help="后端 API 地址 (consumer 模式)")
    parser.add_argument("--agent-id", help="Agent 唯一标识")
    parser.add_argument("--agent-name", help="Agent 显示名称")

    args = parser.parse_args()

    if args.mode == "server":
        run_server()
    elif args.mode == "consumer":
        run_consumer(
            backend_url=args.backend_url,
            agent_id=args.agent_id,
            agent_name=args.agent_name,
        )
    else:
        run_cli()


if __name__ == "__main__":
    main()
