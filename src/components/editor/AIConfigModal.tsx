import { CheckCircle2, KeyRound, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  loadAIConfig,
  saveAIConfig,
  testRemoteAIConnection,
  type AIConfig,
  type RemoteAIProvider,
} from '@/services/aiConfig';

interface AIConfigModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AIConfigModal({ open, onOpenChange }: AIConfigModalProps) {
  const [config, setConfig] = useState<AIConfig>(() => loadAIConfig());
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveAIConfig(config);
    onOpenChange(false);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testRemoteAIConnection(config);
      setTestResult(res);
    } finally {
      setTesting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <DialogTitle>AI 模型与 BYOK 接口配置</DialogTitle>
            <Badge
              variant={
                config.provider === 'local-simulation' ? 'default' : 'accent'
              }
            >
              {config.provider === 'local-simulation'
                ? '本地模拟模式'
                : '远程 API 模式'}
            </Badge>
          </div>
          <DialogDescription>
            密钥仅保存在您当前浏览器的 localStorage 中；不配置 Key 时，系统自动使用内置规则策划、确定性布局与像素色板引擎。
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-primary)]">
              AI 提供商模式
            </label>
            <Select
              value={config.provider}
              onValueChange={(v) =>
                setConfig({ ...config, provider: v as RemoteAIProvider })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="local-simulation">
                  本地模拟引擎（完全离线可用）
                </SelectItem>
                <SelectItem value="openai-compatible">
                  OpenAI 兼容接口（BYOK）
                </SelectItem>
                <SelectItem value="gemini">Google Gemini API（BYOK）</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {config.provider !== 'local-simulation' && (
            <>
              {config.provider === 'openai-compatible' && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--text-primary)]">
                    API Base URL
                  </label>
                  <Input
                    value={config.baseUrl}
                    onChange={(e) =>
                      setConfig({ ...config, baseUrl: e.target.value })
                    }
                    placeholder="https://api.openai.com/v1"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-primary)]">
                  模型名称
                </label>
                <Input
                  value={config.model}
                  onChange={(e) =>
                    setConfig({ ...config, model: e.target.value })
                  }
                  placeholder={
                    config.provider === 'gemini'
                      ? 'gemini-2.5-flash'
                      : 'gpt-4o-mini'
                  }
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[var(--text-primary)]">
                  API Key
                </label>
                <Input
                  type="password"
                  value={config.apiKey}
                  onChange={(e) =>
                    setConfig({ ...config, apiKey: e.target.value })
                  }
                  placeholder="sk-... / AIza..."
                />
              </div>
            </>
          )}

          {testResult && (
            <div
              className={`flex items-center gap-2 rounded-[6px] border px-2.5 py-2 text-xs ${
                testResult.ok
                  ? 'border-[var(--success)]/30 bg-[var(--success-soft)] text-[var(--success)]'
                  : 'border-[var(--danger)]/30 bg-[var(--danger-soft)] text-[var(--danger)]'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <XCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{testResult.message}</span>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={testing}
              onClick={handleTest}
            >
              <KeyRound className="h-3.5 w-3.5" />
              {testing ? '测试连通中...' : '测试连通性'}
            </Button>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                取消
              </Button>
              <Button type="submit">保存配置</Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
