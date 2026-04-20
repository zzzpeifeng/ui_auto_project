"""
API Schemas - Pydantic 请求/响应模型
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class DeviceInfo(BaseModel):
    """设备信息"""
    serialNo: str = Field(..., description="设备序列号")


class ExecuteRequest(BaseModel):
    """任务执行请求"""
    executionId: str = Field(..., description="执行 ID")
    tasks: Dict[str, List[Dict[str, Any]]] = Field(default_factory=dict, description="任务定义")
    devices: Dict[str, DeviceInfo] = Field(default_factory=dict, description="设备配置")


class ExecuteResponse(BaseModel):
    """任务执行响应"""
    ok: bool
    result: Optional[Dict[str, Any]] = None
    error: Optional[str] = None


class HealthResponse(BaseModel):
    """健康检查响应"""
    status: str = "ok"
    version: str = "0.2.0"
