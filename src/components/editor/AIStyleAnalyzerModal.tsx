import { Paintbrush, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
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
import type { StyleAnalysisResult } from '@/services/aiInterfaces';
import { aiStyleAnalyzerService } from '@/services/aiStyleAnalyzer';
import { useProjectStore } from '@/store/projectStore';
import { readImageFileAsDataUrl } from '@/utils/image';

interface AIStyleAnalyzerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AIStyleAnalyzerModal({
  open,
  onOpenChange,
}: AIStyleAnalyzerModalProps) {
  const updateTheme = useProjectStore((s) => s.updateTheme);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<StyleAnalysisResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setAnalyzing(true);
    try {
      const parsed = await readImageFileAsDataUrl(file);
      setPreviewUrl(parsed.dataUrl);
      const res = await aiStyleAnalyzerService.analyzeReferenceBoard(
        parsed.dataUrl,
        file.name,
      );
      setAnalysis(res);
    } finally {
      setAnalyzing(false);
    }
  };

  const applyTheme = (allBoards: boolean) => {
    if (!analysis) return;
    updateTheme(analysis.suggestedTheme, allBoards);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <DialogTitle>AI 展板风格提取与分析</DialogTitle>
            <Badge variant="accent">像素提取 + 模拟风格推导</Badge>
          </div>
          <DialogDescription>
            上传任意参考展板图像，自动提取背景主色、强调色、留白比例与标题风格并转换为可编辑视觉规范。
          </DialogDescription>
        </DialogHeader>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleUpload}
        />

        <div className="space-y-3">
          <div
            onClick={() => fileRef.current?.click()}
            className="flex cursor-pointer items-center justify-center gap-3 rounded-[6px] border border-dashed border-[var(--border-strong)] bg-[var(--surface-panel)] p-4 hover:border-[var(--accent)]"
          >
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="参考展板"
                className="h-24 w-auto rounded border border-[var(--border-default)] object-contain"
              />
            ) : (
              <Upload className="h-5 w-5 text-[var(--text-muted)]" />
            )}
            <div className="text-left">
              <div className="text-xs font-medium text-[var(--text-primary)]">
                {analyzing
                  ? '正在提取参考展板视觉规范...'
                  : previewUrl
                    ? '点击更换参考展板图片'
                    : '点击上传参考展板图片（PNG / JPG）'}
              </div>
              <p className="text-[12px] text-[var(--text-muted)]">
                本地通过 HTML5 Canvas 像素聚类分析色板、画幅比例与留白占比
              </p>
            </div>
          </div>

          {analysis && (
            <div className="space-y-2.5 rounded-[6px] border border-[var(--border-default)] bg-white p-3 text-xs">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <span className="text-[12px] text-[var(--text-muted)]">背景主色</span>
                  <div className="mt-0.5 flex items-center gap-1">
                    <input
                      type="color"
                      value={analysis.suggestedTheme.backgroundColor}
                      onChange={(e) =>
                        setAnalysis({
                          ...analysis,
                          suggestedTheme: {
                            ...analysis.suggestedTheme,
                            backgroundColor: e.target.value,
                          },
                        })
                      }
                      className="h-6 w-6 rounded border border-[var(--border-default)] p-0.5"
                    />
                    <Input
                      value={analysis.suggestedTheme.backgroundColor}
                      onChange={(e) =>
                        setAnalysis({
                          ...analysis,
                          suggestedTheme: {
                            ...analysis.suggestedTheme,
                            backgroundColor: e.target.value,
                          },
                        })
                      }
                      className="h-6 font-mono text-[12px]"
                    />
                  </div>
                </div>
                <div>
                  <span className="text-[12px] text-[var(--text-muted)]">品牌强调色</span>
                  <div className="mt-0.5 flex items-center gap-1">
                    <input
                      type="color"
                      value={analysis.suggestedTheme.accentColor}
                      onChange={(e) =>
                        setAnalysis({
                          ...analysis,
                          suggestedTheme: {
                            ...analysis.suggestedTheme,
                            accentColor: e.target.value,
                          },
                        })
                      }
                      className="h-6 w-6 rounded border border-[var(--border-default)] p-0.5"
                    />
                    <Input
                      value={analysis.suggestedTheme.accentColor}
                      onChange={(e) =>
                        setAnalysis({
                          ...analysis,
                          suggestedTheme: {
                            ...analysis.suggestedTheme,
                            accentColor: e.target.value,
                          },
                        })
                      }
                      className="h-6 font-mono text-[12px]"
                    />
                  </div>
                </div>
                <div>
                  <span className="text-[12px] text-[var(--text-muted)]">主文字色</span>
                  <div className="mt-0.5 flex items-center gap-1">
                    <input
                      type="color"
                      value={analysis.suggestedTheme.primaryColor}
                      onChange={(e) =>
                        setAnalysis({
                          ...analysis,
                          suggestedTheme: {
                            ...analysis.suggestedTheme,
                            primaryColor: e.target.value,
                            textColor: e.target.value,
                          },
                        })
                      }
                      className="h-6 w-6 rounded border border-[var(--border-default)] p-0.5"
                    />
                    <Input
                      value={analysis.suggestedTheme.primaryColor}
                      onChange={(e) =>
                        setAnalysis({
                          ...analysis,
                          suggestedTheme: {
                            ...analysis.suggestedTheme,
                            primaryColor: e.target.value,
                            textColor: e.target.value,
                          },
                        })
                      }
                      className="h-6 font-mono text-[12px]"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-default)] pt-2 text-[12px] text-[var(--text-secondary)]">
                <div>
                  <span className="font-medium text-[var(--text-primary)]">留白估算：</span>
                  {Math.round(analysis.whitespaceRatio * 100)}%
                </div>
                <div>
                  <span className="font-medium text-[var(--text-primary)]">标题形式：</span>
                  {analysis.titleStyleSummary}
                </div>
                <div className="col-span-2">
                  <span className="font-medium text-[var(--text-primary)]">版式与比例：</span>
                  {analysis.layoutSummary}
                </div>
                <div className="col-span-2">
                  <span className="font-medium text-[var(--text-primary)]">字体与装饰：</span>
                  {analysis.fontStyleSummary} · {analysis.decorationSummary}
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              关闭
            </Button>
            {analysis && (
              <>
                <Button variant="secondary" onClick={() => applyTheme(false)}>
                  应用到当前展板
                </Button>
                <Button onClick={() => applyTheme(true)}>
                  <Paintbrush className="h-3.5 w-3.5" />
                  应用到全部系列展板
                </Button>
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
