"""
Recovery - 环路检测与恢复工具

检测两种常见的循环模式:
1. A-B-A-B-A 模式的页面弹跳循环
2. 在同一 Activity 中重复执行相同的失败操作
"""
from __future__ import annotations

from typing import Any, Dict, List


def _action_signature(activity: str, action: Dict[str, Any]) -> str:
    """生成操作的唯一签名"""
    action_type = (action.get("type") or "").upper()
    params = action.get("params", {}) or {}
    return f"{activity}|{action_type}|{params}"


def _detect_loop(history: List[Dict[str, Any]], next_activity: str, next_action: Dict[str, Any]) -> bool:
    """检测是否存在短周期振荡循环"""
    signatures = [
        _action_signature(item.get("activity", "unknown"), item.get("action", {}))
        for item in history[-4:]
    ]
    signatures.append(_action_signature(next_activity, next_action))

    if len(signatures) < 5:
        return False

    a, b, c, d, e = signatures
    if a == c == e and b == d and a != b:
        return True

    if len(history) >= 2:
        last_two = history[-2:]
        if (
            all(not item.get("success", False) for item in last_two)
            and all(item.get("activity") == next_activity for item in last_two)
            and all(
                (item.get("action", {}).get("type", "").upper()) == (next_action.get("type", "").upper())
                for item in last_two
            )
        ):
            return True

    return False


def maybe_override_action(
    history: List[Dict[str, Any]],
    activity: str,
    planned_action: Dict[str, Any],
) -> Dict[str, Any]:
    """
    根据恢复策略对计划的操作进行覆盖

    如果检测到循环模式，强制将操作改为 BACK
    """
    if not _detect_loop(history, activity, planned_action):
        return planned_action
    return {"type": "BACK", "params": {}}
