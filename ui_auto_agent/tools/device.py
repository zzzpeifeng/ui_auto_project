"""
AndroidDevice - Android 设备封装工具
"""
from __future__ import annotations

import time
from typing import Optional

from core.logger import get_logger

logger = get_logger(__name__)


class AndroidDevice:
    """
    Android 设备封装类

    提供设备连接、状态检查、安全点击、安全输入等操作
    """

    def __init__(self, serial: Optional[str] = None) -> None:
        """
        初始化设备连接

        Args:
            serial: 设备序列号，如果为 None 则连接默认设备
        """
        import uiautomator2 as u2

        self.d = u2.connect(serial) if serial else u2.connect()

    def is_device_ready(self) -> bool:
        """快速健康检查，验证设备连接是否正常"""
        try:
            _ = self.d.info
            return True
        except Exception:
            return False

    def get_current_activity(self) -> str:
        """获取当前界面的 Activity 名称"""
        try:
            info = self.d.info
            return info.get("currentPackageName", "")
        except Exception:
            return ""

    def get_ui_hierarchy(self) -> str:
        """获取当前界面的 XML 层级结构"""
        return self.d.dump_hierarchy()

    def safe_click(
        self,
        *,
        text: Optional[str] = None,
        resource_id: Optional[str] = None,
        timeout: float = 5.0,
    ) -> bool:
        """安全点击元素，先检查元素是否存在"""
        selector = None
        if text:
            selector = self.d(text=text)
        elif resource_id:
            selector = self.d(resourceId=resource_id)
        else:
            raise ValueError("safe_click requires either 'text' or 'resource_id'")

        if not selector.exists(timeout=timeout):
            logger.warning("Element not found: text=%s, resource_id=%s", text, resource_id)
            return False

        selector.click()
        time.sleep(0.5)
        return True

    def safe_input(
        self,
        value: str,
        *,
        text: Optional[str] = None,
        resource_id: Optional[str] = None,
        clear_first: bool = True,
        timeout: float = 5.0,
    ) -> bool:
        """安全输入文本，先检查元素是否存在"""
        selector = None
        if text:
            selector = self.d(text=text)
        elif resource_id:
            selector = self.d(resourceId=resource_id)
        else:
            raise ValueError("safe_input requires either 'text' or 'resource_id'")

        if not selector.exists(timeout=timeout):
            logger.warning("Input element not found: text=%s, resource_id=%s", text, resource_id)
            return False

        selector.click()
        if clear_first:
            selector.clear_text()
        selector.set_text(value)
        time.sleep(0.5)
        return True

    def press_key(self, key: str) -> None:
        """按下指定按键"""
        self.d.press(key)
        time.sleep(0.5)

    def swipe(
        self,
        x1: int,
        y1: int,
        x2: int,
        y2: int,
        duration: float = 0.2,
    ) -> None:
        """执行滑动操作"""
        self.d.swipe(x1, y1, x2, y2, duration)
        time.sleep(0.5)

    def screenshot(self) -> bytes:
        """截取当前屏幕"""
        return self.d.screenshot()
