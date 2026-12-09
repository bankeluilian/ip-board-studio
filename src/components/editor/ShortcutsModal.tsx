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
  ['V / H / Z', '选择工具 / 抓手 / 缩放工具'],
  ['Space + 拖动', '临时切换到抓手'],
  ['Z 后单击 / Alt + 单击', '以鼠标位置放大 / 缩小（Mac 用 Option）'],
  ['Z 后框选', '缩放到框选区域'],
  ['Ctrl / Cmd + 0 / 1', '适应画布 / 100% 缩放'],
  ['+ / −', '以视口中心放大 / 缩小'],
  ['Ctrl / Cmd + G / Shift + G', '编组 / 解组'],
  ['Ctrl / Cmd + [ / ]', '下移 / 上移一层，加 Shift 置底或置顶'],
  ['Ctrl / Cmd + Z', '撤销上一步画布操作'],
  ['Ctrl / Cmd + Shift + Z / Y', '重做操作'],
  ['Ctrl / Cmd + S', '立即保存当前工程至 IndexedDB'],
  ['Ctrl / Cmd + C / V / D', '复制 / 粘贴 / 原位复刻选中模块'],
  ['Delete / Backspace', '删除选中（未锁定）模块'],
  ['方向键 / Shift + 方向键', '移动 1 mm / 按当前网格间距移动'],
  ['Shift + 单击或框选', '增减单个模块，或扩大选区'],
  ['Shift + 旋转', '按 15° 吸附'],
  ['双击文本或空图片槽', '快速编辑文字或上传替换图像'],
  ['右键点击模块', '打开图层、锁定、编组与样式菜单'],
  ['\\', '一键收起 / 展开全部面板，画布占满窗口'],
  ['[ / ]', '单独收起 / 展开左侧库 / 右侧属性面板'],
  ['`', '收起 / 展开底部系列展板条'],
  ['Escape', '清除选区并切回选择工具'],
];

export function ShortcutsModal({ open, onOpenChange }: ShortcutsModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>工作台操作快捷键</DialogTitle>
          <DialogDescription>
            在工作台画布中使用这些快捷键。
          </DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
          {SHORTCUTS.map(([key, desc]) => (
            <div key={key} className="contents">
              <dt className="font-mono text-[12px] font-medium text-[var(--text-primary)]">
                <kbd className="rounded-[4px] border border-[var(--border-default)] bg-[var(--surface-sunken)] px-1.5 py-0.5">
                  {key}
                </kbd>
              </dt>
              <dd className="self-center text-[var(--text-secondary)]">{desc}</dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
