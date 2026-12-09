import { ArrowRight, LayoutTemplate } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { GENERATION_IMAGE_TYPES, readGenerationImage } from '@/engine/generation';
import { BUILTIN_TEMPLATES } from '@/modules/presets/templates';
import { useEditorStore } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';

export function StartBoardModal({ onClose }: { onClose: () => void }) {
  const createProject = useProjectStore((state) => state.createGenerationProject);
  const customTemplates = useProjectStore((state) => state.customTemplates);
  const setRoute = useEditorStore((state) => state.setRoute);
  const clearSelection = useEditorStore((state) => state.clearSelection);
  const [source, setSource] = useState(BUILTIN_TEMPLATES[0].id);
  const [reference, setReference] = useState<File>();
  const [character, setCharacter] = useState<File>();
  const [name, setName] = useState('');
  const [theme, setTheme] = useState('');
  const [characterName, setCharacterName] = useState('');
  const [copy, setCopy] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const templates = [...BUILTIN_TEMPLATES, ...customTemplates];
  const useExternal = source === 'external';
  const template = templates.find((item) => item.id === source) ?? BUILTIN_TEMPLATES[0];

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (useExternal && !reference) {
      setError('请上传一张版式参考图。');
      return;
    }
    setSubmitting(true);
    try {
      const layoutReference = useExternal && reference ? await readGenerationImage(reference) : undefined;
      const characterReference = character ? await readGenerationImage(character) : undefined;
      const project = await createProject({
        template,
        projectName: name,
        theme,
        characterName,
        copy,
        layoutReference,
        characterReference,
      });
      if (!project) {
        setError('项目暂未创建，请确认当前项目已保存后重试。');
        return;
      }
      clearSelection();
      setRoute('export');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '项目创建失败，请重试。');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !submitting) onClose(); }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <LayoutTemplate className="size-5 text-[var(--accent-text)]" aria-hidden="true" />
            开始制作展板
          </DialogTitle>
          <DialogDescription>选定版式。已有 IP 和文案可以带入，留空部分交给生图模型创作。</DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => void submit(event)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-xs font-medium">
              项目名称
              <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="新 IP 展板" disabled={submitting} />
            </label>
            <label className="grid gap-1.5 text-xs font-medium">
              设计主题（选填）
              <Input value={theme} onChange={(event) => setTheme(event.target.value)} placeholder="例如 海港灯船与文旅吉祥物" disabled={submitting} />
            </label>
          </div>

          <div className="grid gap-1.5">
            <label htmlFor="generation-layout" className="text-xs font-medium">展板版式</label>
            <Select value={source} onValueChange={setSource} disabled={submitting}>
              <SelectTrigger id="generation-layout"><SelectValue /></SelectTrigger>
              <SelectContent>
                {templates.map((item, index) => (
                  <SelectItem key={item.id} value={item.id}>
                    {index === 0 ? '完整 IP 设计展板（推荐）' : `${item.name} · ${item.category}`}
                  </SelectItem>
                ))}
                <SelectItem value="external">上传我的版式参考图</SelectItem>
              </SelectContent>
            </Select>
            {useExternal ? (
              <label className="grid gap-1.5 text-xs text-[var(--text-secondary)]">
                原图的分区、槽位和画幅作为生图依据
                <Input type="file" accept={GENERATION_IMAGE_TYPES} aria-label="上传版式参考图" disabled={submitting}
                  onChange={(event) => setReference(event.target.files?.[0])} />
                {reference && <span className="break-all">{reference.name}</span>}
              </label>
            ) : (
              <p className="text-xs text-[var(--text-muted)]">{template.widthMm} × {template.heightMm} mm · {template.description}</p>
            )}
          </div>

          <div className="grid gap-3 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-xs font-medium">
              角色参考图（选填）
              <Input type="file" accept={GENERATION_IMAGE_TYPES} disabled={submitting}
                onChange={(event) => setCharacter(event.target.files?.[0])} />
            </label>
            <label className="grid gap-1.5 text-xs font-medium">
              角色名称（选填）
              <Input value={characterName} onChange={(event) => setCharacterName(event.target.value)} placeholder="留空可由模型命名" disabled={submitting} />
            </label>
          </div>
          <label className="grid gap-1.5 text-xs font-medium">
            已有文案（选填）
            <Textarea value={copy} onChange={(event) => setCopy(event.target.value)} disabled={submitting}
              className="min-h-20" placeholder="粘贴需要原样上板的标题、角色档案或设计说明" />
          </label>

          {error && <p role="alert" className="text-sm text-[var(--danger)]">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>取消</Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? '正在准备' : '准备生图材料'}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
