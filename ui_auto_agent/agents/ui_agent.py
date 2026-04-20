"""
UIAutoAgent - UI 自动化 Agent 实现
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from openai import OpenAI

from core.config import settings
from core.logger import get_logger
from prompts import get_system_prompt

logger = get_logger(__name__)


class UIAutoAgent:
    """
    统一的 UI 自动化 Agent，整合 LLM 交互和任务规划

    Attributes:
        client: OpenAI API 客户端实例
        model: 使用的 LLM 模型名称
        system_prompt: 系统提示词内容
    """

    def __init__(
        self,
        api_key: Optional[str] = None,
        model: Optional[str] = None,
        base_url: Optional[str] = None,
    ) -> None:
        """
        初始化 UIAutoAgent

        Args:
            api_key: API 密钥，默认为 settings.ai_api_key
            model: LLM 模型名称，默认为 settings.llm_model
            base_url: API 基础 URL，默认为 settings.ai_base_url
        """
        api_key = api_key or settings.ai_api_key
        if not api_key:
            raise ValueError("api_key is required (set ai_api_key in .env)")

        client_kwargs: Dict[str, Any] = {"api_key": api_key}
        if base_url:
            client_kwargs["base_url"] = base_url
        elif settings.ai_base_url:
            client_kwargs["base_url"] = settings.ai_base_url

        self.client = OpenAI(**client_kwargs)
        self.model = model or settings.llm_model
        self.system_prompt = get_system_prompt()

    def build_user_prompt(
        self,
        user_goal: str,
        activity: str,
        simplified_ui: List[Dict[str, Any]],
        history: Optional[List[Dict[str, Any]]] = None,
    ) -> str:
        """
        构建发送给 LLM 的用户提示词

        Args:
            user_goal: 用户的任务目标
            activity: 当前界面的 Activity 名称
            simplified_ui: 简化后的 UI 树
            history: 最近的操作历史

        Returns:
            JSON 格式的提示词字符串
        """
        history = history or []
        payload = {
            "user_goal": user_goal,
            "activity": activity,
            "recent_history": history[-5:] if history else [],
            "simplified_ui": simplified_ui,
        }
        return json.dumps(payload, ensure_ascii=False, indent=2)

    def plan_next_action(
        self,
        user_goal: str,
        activity: str,
        simplified_ui: List[Dict[str, Any]],
        history: Optional[List[Dict[str, Any]]] = None,
        temperature: float = 0.2,
    ) -> Dict[str, Any]:
        """
        调用 LLM 规划下一步操作

        Args:
            user_goal: 用户的任务目标
            activity: 当前界面的 Activity 名称
            simplified_ui: 简化后的 UI 树
            history: 最近的操作历史
            temperature: LLM 温度参数

        Returns:
            LLM 返回的动作字典
        """
        user_prompt = self.build_user_prompt(
            user_goal=user_goal,
            activity=activity,
            simplified_ui=simplified_ui,
            history=history,
        )

        response = self.client.chat.completions.create(
            model=self.model,
            temperature=temperature,
            response_format={"type": "json_object"},
            messages=[
                {"role": "system", "content": self.system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        )

        content = response.choices[0].message.content or "{}"
        return self.parse_action(content)

    def parse_action(self, raw_json: str) -> Dict[str, Any]:
        """
        解析 LLM 返回的 JSON 动作

        Args:
            raw_json: LLM 返回的原始 JSON 字符串

        Returns:
            解析后的动作字典
        """
        try:
            action_data = json.loads(raw_json)
        except json.JSONDecodeError as exc:
            raise ValueError(f"LLM did not return valid JSON: {exc}") from exc

        if "action" not in action_data:
            raise ValueError("Invalid action payload: missing 'action' field")

        action = action_data.get("action", {})
        if isinstance(action, str):
            action = {"type": action, "params": {}}
            action_data["action"] = action

        if not isinstance(action, dict) or "type" not in action:
            raise ValueError("Invalid action payload: missing action.type")

        if "params" not in action or not isinstance(action.get("params"), dict):
            action["params"] = {}
            action_data["action"] = action

        return action_data
