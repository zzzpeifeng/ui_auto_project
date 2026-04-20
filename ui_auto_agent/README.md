# UI Auto Agent

基于 LLM 的 Android UI 自动化测试框架，支持**被动服务模式**和**主动消费模式**。

## 架构

```
ui_auto_agent/
├── api/           # 接口层 - FastAPI 路由
├── agents/         # Agent 层 - LLM 交互
├── tools/         # 工具层 - 设备操作
├── services/      # 服务层 - 业务编排
├── prompts/       # 提示词层
├── core/          # 核心配置
├── consumer/      # 任务消费模块 (主动拉取模式)
├── cli/           # CLI 入口
└── docs/          # 文档
```

## 运行模式

### 模式 1: 服务模式 (Server)

后端主动调用 Agent，Agent 需要暴露 HTTP 端口。

```bash
python -m main server
```

### 模式 2: 消费模式 (Consumer) ⭐ 推荐

Agent 主动拉取后端任务，**无需暴露端口，天然穿透 NAT/防火墙**。

```bash
# 配置后端地址
export BACKEND_URL=http://your-server:3000

# 启动消费端
python -m main consumer

# 指定参数
python -m main consumer --backend-url http://your-server:3000 --agent-id my_pc
```

详细文档: [docs/CONSUMER_MODE.md](docs/CONSUMER_MODE.md)

### 模式 3: CLI 模式

命令行交互执行单个任务。

```bash
python -m main cli
```

## 快速开始

### 1. 安装依赖

```bash
pip install -r requirements.txt
```

### 2. 配置

创建 `.env` 文件：

```env
# DeepSeek API
AI_API_KEY=your_api_key
AI_BASE_URL=https://api.deepseek.com
LLM_MODEL=deepseek-chat

# 消费模式配置
BACKEND_URL=http://localhost:3000
AGENT_ID=my_pc_agent
```

### 3. 启动消费端

```bash
python -m main consumer
```

### 4. 创建任务

在后端 API 创建任务：

```bash
curl -X POST http://localhost:3000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"caseId": 1}'
```

## API 端点

### 消费端 (后端)

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/tasks/poll` | Agent 长轮询获取任务 |
| POST | `/api/tasks/:id/complete` | Agent 完成任务 |
| POST | `/api/tasks/:id/heartbeat` | Agent 心跳 |

### 服务端 (Agent 本地)

```bash
# 健康检查
curl http://localhost:8001/health

# 执行任务 (服务模式)
curl -X POST http://localhost:8001/execute \
  -H "Content-Type: application/json" \
  -d @examples/simple_task.json
```

## 任务格式

```json
{
  "executionId": "唯一ID",
  "tasks": {
    "设备别名": [
      {
        "type": "ACTION | ASSERT",
        "prompt": "任务描述",
        "fail_mode": "continue | stop"
      }
    ]
  },
  "devices": {
    "设备别名": {
      "serialNo": "设备序列号"
    }
  }
}
```

## 网络架构

```
消费模式 (推荐):
┌─────────┐                        ┌─────────┐
│  Agent  │ ◄────── 长轮询 ────────│ Backend │
│ (本地)  │ ──── 任务执行 ────────►│         │
└─────────┘ ──── 结果上报 ────────►└─────────┘

服务模式:
┌─────────┐      HTTP 请求       ┌─────────┐
│ Backend │ ──────────────────► │  Agent  │
└─────────┘  (需公网IP/端口)     └─────────┘
```
