"""
Agent 路由 - 任务执行端点
"""
from typing import Any, Dict

from fastapi import APIRouter, HTTPException

from api.schemas import ExecuteRequest, ExecuteResponse
from core.logger import get_logger
from services.execution import ExecutionService

logger = get_logger(__name__)
router = APIRouter(prefix="/execute", tags=["Agent"])


@router.post("", response_model=ExecuteResponse)
async def execute_task(body: ExecuteRequest) -> ExecuteResponse:
    """
    执行 UI 自动化任务

    请求体:
        executionId: 执行 ID
        tasks: 任务定义，格式为 {设备别名: [步骤列表]}
        devices: 设备配置，格式为 {设备别名: {serialNo: 序列号}}
    """
    try:
        service = ExecutionService()
        result = await service.execute(
            execution_id=body.executionId,
            tasks=body.tasks,
            devices={k: v.model_dump() for k, v in body.devices.items()},
        )
        return ExecuteResponse(ok=True, result=result)
    except Exception as exc:
        logger.exception("execute failed")
        raise HTTPException(status_code=500, detail=str(exc)) from exc
