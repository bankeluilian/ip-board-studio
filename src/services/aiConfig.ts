export type RemoteAIProvider = 'local-simulation' | 'openai-compatible' | 'gemini';

export interface AIConfig {
  provider: RemoteAIProvider;
  apiKey: string;
  baseUrl: string;
  model: string;
}

const STORAGE_KEY = 'ip-board-studio-ai-config-v1';

const DEFAULT_CONFIG: AIConfig = {
  provider: 'local-simulation',
  apiKey: '',
  baseUrl: 'https://api.openai.com/v1',
  model: 'gpt-4o-mini',
};

export function loadAIConfig(): AIConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONFIG };
    const parsed = JSON.parse(raw) as Partial<AIConfig>;
    return {
      provider: parsed.provider ?? 'local-simulation',
      apiKey: parsed.apiKey ?? '',
      baseUrl: parsed.baseUrl ?? DEFAULT_CONFIG.baseUrl,
      model: parsed.model ?? DEFAULT_CONFIG.model,
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveAIConfig(config: AIConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors in constrained environments
  }
}

export function isRemoteAIActive(config = loadAIConfig()): boolean {
  return config.provider !== 'local-simulation' && config.apiKey.trim().length > 0;
}

export async function testRemoteAIConnection(
  config: AIConfig,
): Promise<{ ok: boolean; message: string }> {
  if (config.provider === 'local-simulation') {
    return { ok: true, message: '当前使用本地离线规则与像素分析引擎（无需 API Key）。' };
  }
  if (!config.apiKey.trim()) {
    return { ok: false, message: '请填写有效的 API Key。' };
  }

  try {
    if (config.provider === 'openai-compatible') {
      const url = `${config.baseUrl.replace(/\/$/, '')}/models`;
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${config.apiKey.trim()}` },
      });
      if (!res.ok) {
        return { ok: false, message: `接口返回状态 ${res.status}，请检查 Base URL 或 API Key。` };
      }
      return { ok: true, message: 'OpenAI 兼容接口连通测试通过。' };
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(config.apiKey.trim())}`;
    const res = await fetch(url);
    if (!res.ok) {
      return { ok: false, message: `Gemini 接口返回状态 ${res.status}，请检查 API Key。` };
    }
    return { ok: true, message: 'Gemini API 连通测试通过。' };
  } catch (err) {
    return {
      ok: false,
      message: `网络请求失败（可能受浏览器 CORS 限制或地址不可达）：${err instanceof Error ? err.message : '未知错误'}`,
    };
  }
}

export async function callRemoteJsonPrompt<T>(
  systemPrompt: string,
  userPrompt: string,
): Promise<T | null> {
  const config = loadAIConfig();
  if (!isRemoteAIActive(config)) return null;

  try {
    if (config.provider === 'openai-compatible') {
      const url = `${config.baseUrl.replace(/\/$/, '')}/chat/completions`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: config.model || 'gpt-4o-mini',
          temperature: 0.4,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = data.choices?.[0]?.message?.content;
      return text ? (JSON.parse(text) as T) : null;
    }

    if (config.provider === 'gemini') {
      const model = config.model || 'gemini-2.5-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.apiKey.trim())}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            { role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] },
          ],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      return text ? (JSON.parse(text) as T) : null;
    }
  } catch {
    return null;
  }
  return null;
}
