"""
ActionExecutor - 规范化动作执行工具

支持的动作类型:
- CLICK_TEXT: 通过文本内容点击元素
- CLICK_ID: 通过 resource-id 点击元素
- CLICK_BOUNDS: 通过坐标范围点击元素
- INPUT_TEXT: 在输入框中输入文本
- SWIPE: 执行屏幕滑动操作
- WAIT: 等待指定秒数
- BACK: 按下返回键
- FINISH: 任务完成
"""
from __future__ import annotations

import re
import time
from typing import TYPE_CHECKING, Any, Dict, Optional, Tuple

if TYPE_CHECKING:
    from tools.device import AndroidDevice


def _parse_bounds_center(bounds: str) -> Optional[Tuple[int, int]]:
    """将 Android bounds 字符串转换为中心点坐标"""
    match = re.match(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", bounds or "")
    if not match:
        return None
    x1, y1, x2, y2 = map(int, match.groups())
    return (x1 + x2) // 2, (y1 + y2) // 2


def _get_resource_id(params: Dict[str, Any]) -> Optional[str]:
    """规范化 resource id 键名"""
    for key in ("resource_id", "resource-id", "resourceId"):
        value = params.get(key)
        if value:
            return str(value)
    return None


def execute_action(device: "AndroidDevice", action: Dict[str, Any]) -> bool:
    """
    执行指定的 Android UI 自动化操作

    Args:
        device: Android 设备实例
        action: 动作字典，格式为 {"type": "...", "params": {...}}

    Returns:
        操作是否成功执行
    """
    action_type = (action.get("type") or "").upper()
    params = action.get("params", {}) or {}

    handlers = {
        "CLICK_TEXT": lambda: device.safe_click(text=params.get("text")),
        "CLICK_ID": lambda: device.safe_click(resource_id=_get_resource_id(params)),
        "CLICK_BOUNDS": lambda: _handle_click_bounds(device, params),
        "INPUT_TEXT": lambda: _handle_input(device, params),
        "SWIPE": lambda: _handle_swipe(device, params),
        "WAIT": lambda: _handle_wait(params),
        "BACK": lambda: (device.press_key("back") or True),
        "HOME": lambda: (device.press_key("home") or True),
        "FINISH": lambda: True,
    }

    handler = handlers.get(action_type)
    if not handler:
        return False
    return handler()


def _handle_click_bounds(device: "AndroidDevice", params: Dict[str, Any]) -> bool:
    center = _parse_bounds_center(params.get("bounds", ""))
    if not center:
        return False
    device.d.click(center[0], center[1])
    time.sleep(0.5)
    return True


def _handle_input(device: "AndroidDevice", params: Dict[str, Any]) -> bool:
    value = params.get("value", "")
    resource_id = _get_resource_id(params)
    if resource_id:
        return device.safe_input(value=value, resource_id=resource_id)
    text = params.get("text")
    if text:
        return device.safe_input(value=value, text=text)
    return False


def _handle_swipe(device: "AndroidDevice", params: Dict[str, Any]) -> bool:
    device.d.swipe(
        params.get("x1", 500),
        params.get("y1", 1600),
        params.get("x2", 500),
        params.get("y2", 400),
        params.get("duration", 0.2),
    )
    time.sleep(0.5)
    return True


def _handle_wait(params: Dict[str, Any]) -> bool:
    time.sleep(float(params.get("seconds", 1)))
    return True
