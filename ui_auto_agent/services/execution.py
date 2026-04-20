"""
ExecutionService - 任务执行服务

编排 Agent、Tools 和 Prompts 层实现完整的任务执行流程
"""
from __future__ import annotations

import asyncio
from typing import Any, Dict, List

from agents import UIAutoAgent
from core.config import settings
from core.logger import get_logger
from tools import AndroidDevice, execute_action, get_simplified_ui, maybe_override_action

logger = get_logger(__name__)


class ExecutionService:
    """任务执行服务"""

    def __init__(self) -> None:
        self.agent = UIAutoAgent()
        self.max_rounds = settings.max_react_rounds

    async def execute(
        self,
        execution_id: str,
        tasks: Dict[str, List[Dict[str, Any]]],
        devices: Dict[str, Any],
    ) -> Dict[str, Any]:
        """
        执行任务

        Args:
            execution_id: 执行 ID
            tasks: 任务定义
            devices: 设备配置

        Returns:
            执行结果
        """
        logger.info("Starting execution: %s", execution_id)

        # 创建设备连接
        device_map: Dict[str, AndroidDevice] = {}
        for alias, info in devices.items():
            serial = (info or {}).get("serialNo")
            if not serial:
                logger.warning("Skipping alias=%s: missing serialNo", alias)
                continue
            try:
                device = await asyncio.to_thread(AndroidDevice, serial)
                if device.is_device_ready():
                    device_map[alias] = device
                    logger.info("Connected device alias=%s serial=%s", alias, serial)
            except Exception as exc:
                logger.error("Failed to connect device: alias=%s error=%s", alias, exc)

        # 检查必需的设备
        missing = [a for a in tasks if a not in device_map]
        if missing:
            raise RuntimeError(f"Missing device connections for aliases: {', '.join(missing)}")

        # 执行任务
        coros = [
            self._run_device_pipeline(alias, tasks[alias], device_map[alias])
            for alias in tasks
            if alias in device_map
        ]
        results = await asyncio.gather(*coros, return_exceptions=True)

        # 处理异常结果
        device_results = []
        for item in results:
            if isinstance(item, Exception):
                logger.error("Device pipeline error: %s", item)
                device_results.append({"error": str(item)})
            else:
                device_results.append(item)

        return {
            "executionId": execution_id,
            "devices": device_results,
        }

    async def _run_device_pipeline(
        self,
        alias: str,
        steps: List[Dict[str, Any]],
        device: AndroidDevice,
    ) -> Dict[str, Any]:
        """执行单个设备的任务流程"""
        history: List[Dict[str, Any]] = []
        results: List[Dict[str, Any]] = []

        for i, step in enumerate(steps):
            logger.info("Device %s executing step %d/%d", alias, i + 1, len(steps))
            result = await self._run_one_step(step, device, history)
            results.append(result)

            if not result.get("success", False):
                fail_mode = step.get("fail_mode", "continue")
                if fail_mode == "stop":
                    logger.warning("Step %d failed, stopping pipeline", i + 1)
                    break

        return {"alias": alias, "steps": results, "history": history}

    async def _run_one_step(
        self,
        step: Dict[str, Any],
        device: AndroidDevice,
        history: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        """执行单个步骤"""
        prompt = str(step.get("prompt") or "")
        step_type = str(step.get("type") or "ACTION").upper()
        rounds = 0
        last_result: Dict[str, Any] = {}

        while rounds < self.max_rounds:
            rounds += 1

            # 获取当前 UI 状态
            activity, simplified_ui = await asyncio.to_thread(
                self._get_ui_state, device
            )

            # 调用 LLM 规划
            llm_output = await asyncio.to_thread(
                self.agent.plan_next_action,
                user_goal=prompt,
                activity=activity,
                simplified_ui=simplified_ui,
            )

            action = llm_output.get("action", {})
            action_type = (action.get("type") or "").upper()

            # 环路检测与恢复
            overridden_action = await asyncio.to_thread(
                maybe_override_action, history, activity, action
            )
            if overridden_action != action:
                logger.info("Loop detected, overriding action to BACK")

            # 执行动作
            exec_success = await asyncio.to_thread(
                execute_action, device, overridden_action
            )

            # 记录历史
            step_record = {
                "round": rounds,
                "activity": activity,
                "action": overridden_action,
                "llm_output": llm_output,
                "exec_success": exec_success,
            }
            history.append(step_record)
            last_result = step_record

            # 判断是否完成
            if overridden_action.get("type") == "FINISH":
                last_result["finished"] = True
                last_result["success"] = True
                return last_result

            if step_type == "ASSERT":
                assert_result = llm_output.get("assert_result")
                if assert_result is not None:
                    last_result["finished"] = True
                    last_result["success"] = bool(assert_result)
                    return last_result

            if exec_success:
                finish_actions = {"CLICK_TEXT", "CLICK_ID", "CLICK_BOUNDS", "INPUT_TEXT"}
                if overridden_action.get("type") in finish_actions:
                    last_result["finished"] = True
                    last_result["success"] = True
                    return last_result

        last_result["finished"] = True
        last_result["success"] = False
        last_result["error"] = "max_react_rounds exceeded"
        return last_result

    @staticmethod
    def _get_ui_state(device: AndroidDevice) -> tuple[str, List[Dict[str, Any]]]:
        """获取并解析当前 UI 状态"""
        xml = device.get_ui_hierarchy()
        pruned = get_simplified_ui(xml)
        activity = device.get_current_activity()
        return activity, pruned
