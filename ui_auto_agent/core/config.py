from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# `env_file=".env"` 相对的是进程 CWD，从其它目录启动会读不到；固定为 agent 包根目录下的 .env
_AGENT_ROOT = Path(__file__).resolve().parent.parent
_DEFAULT_ENV_FILE = _AGENT_ROOT / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=_DEFAULT_ENV_FILE,
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # DeepSeek / OpenAI API 配置
    # Pydantic 自动映射：ai_api_key -> AI_API_KEY (或 DEEPSEEK_KEY)
    ai_api_key: str = ""
    ai_base_url: str = "https://api.deepseek.com"
    llm_model: str = "deepseek-chat"

    # 服务配置
    agent_host: str = "0.0.0.0"
    agent_port: int = 8001
    max_react_rounds: int = 12
    xml_text_max_len: int = 200

    # === 新增: 后端连接配置 (消费模式) ===
    backend_url: str = "http://localhost:3000"

    # Agent 标识
    agent_id: str = ""
    agent_name: str = "UI_Auto_Agent"

    # 轮询配置
    poll_timeout: int = 30       # 长轮询超时(秒)
    poll_interval: int = 5       # 无任务重试间隔(秒)
    heartbeat_interval: int = 30 # 心跳间隔(秒)
    heartbeat_timeout: int = 120  # 心跳超时(秒)，超过此时间无心跳视为断开

    def get_openai_config(self) -> tuple[str, str, str]:
        """获取兼容格式的配置（供旧代码使用）"""
        return self.ai_api_key, self.ai_base_url, self.llm_model


settings = Settings()
