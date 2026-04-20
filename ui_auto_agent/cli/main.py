"""
CLI 主入口 - 命令行交互模式

支持:
- 单任务执行: python main.py run -t "打开设置"
- 交互式模式:  python main.py run -s SERIAL
- 文件加载:    python main.py run -f tasks.json
"""
from __future__ import annotations

import argparse
import asyncio
import json
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional

from core.config import settings
from core.logger import get_logger
from services import ExecutionService
from tools import AndroidDevice

logger = get_logger(__name__)


async def _execute_task(
    execution_id: str,
    tasks: Dict[str, List[Dict[str, Any]]],
    devices: Dict[str, Any],
) -> Dict[str, Any]:
    """执行任务"""
    service = ExecutionService()
    return await service.execute(execution_id, tasks, devices)


def run_single_task(serial: str, task: str, goal: Optional[str] = None) -> Dict[str, Any]:
    """执行单个任务"""
    payload = {
        "executionId": f"cli-{Path(__file__).parent.parent.name}",
        "tasks": {
            "device1": [{"type": "ACTION", "prompt": goal or task}]
        },
        "devices": {
            "device1": {"serialNo": serial}
        },
    }

    print(f"📱 Device: {serial}")
    print(f"📋 Task: {task}")
    print("-" * 50)

    result = asyncio.get_event_loop().run_until_complete(
        _execute_task(
            payload["executionId"],
            payload["tasks"],
            payload["devices"],
        )
    )
    return result


def run_from_file(serial: str, file_path: str) -> Dict[str, Any]:
    """从 JSON 文件加载任务"""
    path = Path(file_path)
    if not path.exists():
        raise FileNotFoundError(f"Task file not found: {file_path}")

    with path.open(encoding="utf-8") as f:
        payload = json.load(f)

    # 注入设备配置
    if "devices" not in payload:
        payload["devices"] = {"device1": {"serialNo": serial}}
    elif "device1" not in payload["devices"]:
        payload["devices"]["device1"] = {"serialNo": serial}

    print(f"📂 Loading tasks from: {file_path}")
    result = asyncio.get_event_loop().run_until_complete(
        _execute_task(
            payload.get("executionId", "cli-file"),
            payload.get("tasks", {}),
            payload.get("devices", {}),
        )
    )
    return result


def run_interactive(serial: str) -> None:
    """交互式模式"""
    print("=" * 50)
    print("  UI Auto Agent - Interactive Mode")
    print("=" * 50)
    print(f"📱 Device: {serial}")
    print("Commands:")
    print("  - Type a task description to execute")
    print("  - Type 'history' to see execution history")
    print("  - Type 'exit' or 'quit' to exit")
    print("=" * 50)

    while True:
        try:
            task = input("\n[Task] ").strip()
            if not task:
                continue
            if task.lower() in ("exit", "quit", "q"):
                print("Goodbye!")
                break

            if task.lower() == "history":
                print("(History feature coming soon)")
                continue

            result = run_single_task(serial, task)
            print(json.dumps(result, indent=2, ensure_ascii=False))

        except KeyboardInterrupt:
            print("\nGoodbye!")
            break
        except Exception as exc:
            print(f"❌ Error: {exc}")


def _auto_connect_device() -> str:
    """自动连接默认设备"""
    try:
        device = AndroidDevice()
        serial = device.d.serial
        print(f"🔌 Connected to default device: {serial}")
        return serial
    except Exception as exc:
        print(f"❌ Failed to connect to device: {exc}")
        sys.exit(1)


def main() -> None:
    """CLI 主入口"""
    parser = argparse.ArgumentParser(
        description="UI Auto Agent - Android UI 自动化 CLI",
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )

    subparsers = parser.add_subparsers(dest="command", help="Available commands")

    # run 子命令
    run_parser = subparsers.add_parser("run", help="运行自动化任务")
    run_parser.add_argument("-s", "--serial", help="设备序列号")
    run_parser.add_argument("-t", "--task", help="任务描述")
    run_parser.add_argument("-g", "--goal", help="目标描述")
    run_parser.add_argument("-f", "--file", help="从 JSON 文件加载任务")

    # server 子命令
    subparsers.add_parser("server", help="启动 FastAPI 服务")

    args = parser.parse_args()

    if args.command == "server":
        from main import run_server
        run_server()
        return

    if args.command == "run":
        serial = args.serial or _auto_connect_device()

        if args.file:
            result = run_from_file(serial, args.file)
        elif args.task:
            result = run_single_task(serial, args.task, args.goal)
        else:
            run_interactive(serial)
            return

        print(json.dumps(result, indent=2, ensure_ascii=False))
        return

    # 默认显示帮助
    parser.print_help()


if __name__ == "__main__":
    main()
