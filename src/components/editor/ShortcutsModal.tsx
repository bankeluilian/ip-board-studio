import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ShortcutsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const SHORTCUTS: Array<[string, string]> = [
  ['Ctrl / Cmd + Z', '撤销上一步画布操作'],
  ['Ctrl / Cmd + Shift + Z / Y', '重做操作'],
  ['Ctrl / Cmd + S', '立即保存当前工程至 IndexedDB'],
  ['Ctrl / Cmd + C / V / D', '复制 / 粘贴 / 原位复刻选中模块'],
  ['Delete / Backspace', '删除选中（未锁定）模块'],
  ['方向键 / Shift + 方向键', '微调移动 1mm / 网格步进 4mm'],
  ['按住 Space + 拖拽', '抓手平移画布工作区'],
  ['按住 Shift + 旋转 / 缩放', '旋转吸附 15° 倍数 / 框选加减'],
  ['双击文本或空图片槽', '快速编辑文字或上传替换图像'],
  ['右键点击模块', '打开图层、锁定、编组与样式菜单'],
  ['Escape', '取消当前选中状态'],
];

export function ShortcutsModal({ open, onOpenChange }: ShortcutsModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>工作台操作快捷键</DialogTitle>
          <DialogDescription>
            掌握常用快捷键可大幅提升 IP 展板模块化排版效率。
          </DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
          {SHORTCUTS.map(([key, desc]) => (
            <div key={key} className="contents">
              <dt className="font-mono text-[11px] font-medium text-[#252923]">
                <kbd className="rounded-[4px] border border-[#e1ddd3] bg-[#f5f2ea] px-1.5 py-0.5">
                  {key}
                </kbd>
              </dt>
              <dd className="self-center text-[#5a5f56]">{desc}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
