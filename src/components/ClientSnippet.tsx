"use client";

import { useRef, useState } from "react";
import { AGENTS, agentFile, type AgentId, type McpServer } from "@/lib/mcp-snippet";

const STEPS: Record<AgentId, string[]> = {
  universal: [
    "Откройте настройки MCP вашего агента.",
    "Если он принимает общий формат mcpServers, вставьте блок целиком. Если серверы уже есть, добавьте только запись ladvoy-… внутрь mcpServers и не затирайте файл.",
    "Перезапустите агента. Он спрашивает память от вашего имени.",
  ],
  cursor: [
    "Settings → MCP → New MCP server, либо файл .cursor/mcp.json.",
    "Вставьте блок. Если в файле уже есть серверы, добавьте запись внутрь mcpServers.",
    "Перезапустите Cursor.",
  ],
  chatgpt: [
    "Нужно приложение ChatGPT на компьютере, не сайт. Settings → MCP servers → Add server → STDIO.",
    "Либо допишите блок в ~/.codex/config.toml. Тем же файлом пользуются Codex и расширение. Если серверы уже есть, добавьте таблицы, не затирая файл.",
    "Нажмите Restart. В чате команда /mcp показывает, подключился ли сервер. Сайт chatgpt.com этот файл не читает.",
  ],
  claude: [
    "Меню Claude → Settings → Developer → Edit Config. На Windows это %APPDATA%\\Claude\\claude_desktop_config.json.",
    "Вставьте блок. Если серверы уже есть, добавьте запись внутрь mcpServers.",
    "Полностью закройте Claude Desktop и откройте снова.",
  ],
  zcode: [
    "Settings → MCP → New, вкладка JSON. Туда можно вставить и этот фрагмент, и общий блок mcpServers.",
    "Либо допишите mcp.servers в ~/.zcode/cli/config.json для всех проектов или в .zcode/config.json проекта.",
    "В уже открытой задаче отправьте /reload.",
  ],
  hermes: [
    "Откройте ~/.hermes/config.yaml.",
    "Добавьте блок mcp_servers. Если ключ уже есть, допишите только сервер ladvoy-… и не затирайте остальные.",
    "В сессии выполните /reload-mcp или начните новый чат.",
  ],
  openclaw: [
    "Control UI → Settings → MCP → Add server → Stdio. Имя, команда и аргументы берутся из блока.",
    "Либо допишите mcp.servers в конфиг OpenClaw.",
    "Проверка: openclaw mcp doctor и имя сервера с флагом --probe.",
  ],
  opencode: [
    "Файл ~/.config/opencode/opencode.json для всех проектов или opencode.json в проекте.",
    "Допишите mcp.servers. Команда здесь — один массив, переменные лежат в environment.",
    "Новый сеанс подхватит сервер сам.",
  ],
  kimi: [
    "Kimi Code: ~/.kimi-code/mcp.json. Команда kimi: ~/.kimi/mcp.json. В TUI есть /mcp-config.",
    "Вставьте блок. Если серверы уже есть, добавьте запись внутрь mcpServers.",
    "Новый сеанс подхватит сервер. /mcp показывает статус.",
  ],
  minimax: [
    "В MiniMax Code откройте MCP Servers, режим JSON, либо файл ~/.minimax/mcp.json.",
    "Вставьте блок. Если серверы уже есть, добавьте запись внутрь mcpServers.",
    "Включите сервер в списке. Новый сеанс подхватит его.",
  ],
};

export function ClientSnippet({ server }: { server: McpServer }) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [agent, setAgent] = useState<AgentId>("universal");
  const [copied, setCopied] = useState(false);
  const file = agentFile(agent, server);

  return (
    <div className="snippet">
      <label htmlFor="agent">Агент</label>
      <select
        id="agent"
        value={agent}
        onChange={(event) => {
          setAgent(event.target.value as AgentId);
          setCopied(false);
        }}
      >
        {AGENTS.map((item) => (
          <option key={item.id} value={item.id}>
            {item.label}
          </option>
        ))}
      </select>
      <ol className="steps">
        {STEPS[agent].map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <textarea ref={area} readOnly rows={18} spellCheck={false} value={file.text} aria-label="Блок для клиента" />
      <p>
        <button
          className="primary"
          type="button"
          onClick={async () => {
            let ok = false;
            try {
              await navigator.clipboard.writeText(file.text);
              ok = true;
            } catch {
              const el = area.current;
              if (el) {
                el.focus();
                el.select();
                ok = document.execCommand("copy");
              }
            }
            if (ok) setCopied(true);
          }}
        >
          {copied ? "Скопировано" : "Скопировать"}
        </button>{" "}
        <button type="button" onClick={() => download(file.filename, file.text)}>
          Скачать
        </button>
      </p>
    </div>
  );
}

function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
