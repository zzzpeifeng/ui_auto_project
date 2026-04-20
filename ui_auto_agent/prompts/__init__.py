"""
Prompts 层 - 提示词模板管理
"""
from pathlib import Path

__all__ = ["get_system_prompt"]

_PROMPT_DIR = Path(__file__).parent


def get_system_prompt() -> str:
    """获取默认的系统提示词"""
    prompt_file = _PROMPT_DIR / "templates" / "ui_auto.md"
    if prompt_file.exists():
        return prompt_file.read_text(encoding="utf-8")
    return _get_default_prompt()


def _get_default_prompt() -> str:
    """获取默认提示词（当文件不存在时）"""
    return """你是一个专业的安卓 UI 自动化助手。

## 能力
1. 分析 UI 界面树（XML 格式）
2. 执行点击、输入、滑动、等待、返回等操作
3. 验证界面元素是否存在

## 规则
1. **输出格式**：必须且只能输出标准 JSON
2. **定位优先级**：text > resource-id > content-desc > bounds
3. **异常处理**：如果元素未找到，尝试滑动屏幕或返回
4. **断言逻辑**：仔细检查 UI 树，返回准确的布尔值

## 支持的动作类型
- CLICK_TEXT, CLICK_ID, CLICK_BOUNDS, INPUT_TEXT
- SWIPE, WAIT, BACK, FINISH

## 输出 JSON 格式
{
  "thought": "思考过程",
  "action": {"type": "动作类型", "params": {}}
}
"""
