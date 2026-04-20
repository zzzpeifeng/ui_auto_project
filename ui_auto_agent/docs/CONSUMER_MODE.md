# Agent 消费端模式

## 概述

Agent 消费端采用**主动拉取模式 (Pull-based Consumer)**，无需暴露公网端口，天然穿透 NAT/防火墙/内网。

## 工作原理

```
┌─────────┐                        ┌─────────┐
│  Agent  │ ◄────── 长轮询 ────────│ Backend │
│ (本地)  │ ──── 任务执行 ────────►│         │
└─────────┘ ──── 结果上报 ────────►└─────────┘
```

## 快速开始

### 1. 配置

编辑 `.env` 文件：

```bash
# 后端 API 地址
BACKEND_URL=http://your-server:3000

# Agent 标识 (可选，不填自动生成)
AGENT_ID=my_pc_agent
AGENT_NAME=我的电脑

# 轮询配置 (可选)
POLL_TIMEOUT=30
POLL_INTERVAL=5
HEARTBEAT_INTERVAL=30
```

### 2. 启动

```bash
# 基础启动
python -m main consumer

# 指定后端地址
python -m main consumer --backend-url http://your-server:3000

# 指定 Agent 标识
python -m main consumer --agent-id my_pc --agent-name "我的电脑"
```

### 3. 创建任务 (后端 API)

```bash
# 通过后端 API 创建任务
curl -X POST http://your-server:3000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"caseId": 1}'

# 响应
{
  "id": 1,
  "caseId": 1,
  "status": "pending",
  "executionId": "exec_abc123"
}
```

## API 端点

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/tasks/poll` | Agent 长轮询获取任务 |
| POST | `/api/tasks/:id/complete` | Agent 完成任务 |
| POST | `/api/tasks/:id/heartbeat` | Agent 心跳 |
| POST | `/api/tasks` | 创建新任务 |
| GET | `/api/tasks` | 列出最近任务 |
| GET | `/api/tasks/:id` | 获取任务详情 |
| POST | `/api/tasks/:id/abandon` | 废弃任务 |

## 任务状态机

```
pending → running → passed
                  → failed
                  → abandoned (管理员取消)
```

## 心跳机制

- 默认间隔: 30 秒
- 超时时间: 120 秒
- 超时处理: 任务重新放回 `pending` 队列

## 网络可靠性

1. **长轮询超时**: 默认 30 秒，自动重试
2. **指数退避**: 连接失败时 5s → 10s → 20s → 最大 60s
3. **自动重连**: 网络恢复后自动继续轮询

## 多 Agent 支持

多个 Agent 可以同时运行，后端采用**竞争模式**分配任务：

```
Agent A ──poll──► Backend ── task_1 ──► Agent A
Agent B ──poll──► Backend ── task_2 ──► Agent B
Agent A ──poll──► Backend ── (waiting)
```
