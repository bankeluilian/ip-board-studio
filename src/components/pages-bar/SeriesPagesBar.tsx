import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Edit2,
  Layers2,
  Paintbrush,
  Plus,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import type { Board } from '@/schemas/board';
import { useEditorStore } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';

function BoardThumbnail({ board }: { board: Board }) {
  return (
    <span
      aria-hidden="true"
      className="relative block h-full shrink-0 overflow-hidden border border-[var(--border-strong)]"
      style={{
        aspectRatio: `${board.widthMm} / ${board.heightMm}`,
        background: board.backgroundColor,
      }}
    >
      {board.modules
        .filter((m) => m.visible)
        .map((m) => (
          <i
            key={m.id}
            className="absolute block overflow-hidden rounded-[4px] border"
            style={{
              width: `${(m.widthMm / board.widthMm) * 100}%`,
              height: `${(m.heightMm / board.heightMm) * 100}%`,
              left: `${(m.xMm / board.widthMm) * 100}%`,
              top: `${(m.yMm / board.heightMm) * 100}%`,
              background:
                m.importance === 'hero'
                  ? m.style.accentColor
                  : m.style.backgroundColor,
              opacity: m.importance === 'hero' ? 0.35 : 1,
              borderColor:
                m.importance === 'hero'
                  ? m.style.accentColor
                  : m.style.borderColor,
            }}
          />
        ))}
    </span>
  );
}

interface SortableBoardCardProps {
  board: Board;
  index: number;
  isActive: boolean;
  canDelete: boolean;
  onSelect: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onRename: () => void;
}

function SortableBoardCard({
  board,
  index,
  isActive,
  canDelete,
  onSelect,
  onDuplicate,
  onDelete,
  onRename,
}: SortableBoardCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: board.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onSelect}
      className={`group relative flex h-[46px] max-w-[198px] shrink-0 cursor-pointer items-center gap-2 rounded-[6px] border px-2 py-1 text-left transition-colors ${
        isActive
          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
          : 'border-[var(--border-default)] bg-[var(--surface-raised)] hover:border-[var(--accent-border)]'
      }`}
    >
      <BoardThumbnail board={board} />
      <div className="min-w-0 flex-1 leading-tight">
        <small className="block text-[11px] font-semibold tracking-wider text-[var(--text-muted)]">
          PAGE {String(index + 1).padStart(2, '0')}
        </small>
        <strong className="block truncate text-[11.5px] font-semibold text-[var(--text-primary)]">
          {board.title}
        </strong>
      </div>

      <div
        className="flex items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onRename}
          className="rounded p-0.5 text-[var(--text-secondary)] hover:bg-black/5"
          title="重命名展板"
        >
          <Edit2 className="h-2.5 w-2.5" />
        </button>
        <button
          type="button"
          onClick={onDuplicate}
          className="rounded p-0.5 text-[var(--text-secondary)] hover:bg-black/5"
          title="复制展板"
        >
          <Copy className="h-2.5 w-2.5" />
        </button>
        {canDelete && (
          <button
            type="button"
            onClick={onDelete}
            className="rounded p-0.5 text-[var(--danger)] hover:bg-black/5"
            title="删除展板"
          >
            <Trash2 className="h-2.5 w-2.5" />
          </button>
        )}
      </div>
    </div>
  );
}

interface SeriesPagesBarProps {
  boards: Board[];
  activeBoardId: string;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function SeriesPagesBar({
  boards,
  activeBoardId,
  collapsed = false,
  onToggleCollapse,
}: SeriesPagesBarProps) {
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const setActiveBoard = useProjectStore((s) => s.setActiveBoard);
  const addBoard = useProjectStore((s) => s.addBoard);
  const duplicateBoard = useProjectStore((s) => s.duplicateBoard);
  const deleteBoard = useProjectStore((s) => s.deleteBoard);
  const renameBoard = useProjectStore((s) => s.renameBoard);
  const reorderBoards = useProjectStore((s) => s.reorderBoards);
  const applyThemeToAllBoards = useProjectStore((s) => s.applyThemeToAllBoards);

  const [editingBoard, setEditingBoard] = useState<Board | null>(null);
  const [titleInput, setTitleInput] = useState('');
  const [roleInput, setRoleInput] = useState('');
  const [syncNotice, setSyncNotice] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const activeBoard =
    boards.find((b) => b.id === activeBoardId) ?? boards[0];

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = boards.findIndex((b) => b.id === active.id);
    const newIndex = boards.findIndex((b) => b.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const nextOrder = arrayMove(
      boards.map((b) => b.id),
      oldIndex,
      newIndex,
    );
    reorderBoards(nextOrder);
  };

  return (
    <div className="shrink-0">
      {collapsed ? (
        /* Collapsed: a 32px strip of page chips. Keeps switching pages cheap
           without spending 109px of vertical space on the canvas. */
        <div className="flex h-8 items-center gap-2 border-t border-[var(--border-default)] bg-[var(--surface-panel)] px-3">
          <strong className="text-xs font-semibold text-[var(--text-primary)]">
            系列展板
          </strong>
          <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
            {boards.map((board, index) => {
              const active = board.id === activeBoardId;
              return (
                <button
                  key={board.id}
                  type="button"
                  onClick={() => {
                    clearSelection();
                    setActiveBoard(board.id);
                  }}
                  title={board.title}
                  className={`shrink-0 rounded px-2 py-0.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {String(index + 1).padStart(2, '0')}
                  <span className="ml-1.5 max-w-[140px] truncate align-bottom">
                    {board.title}
                  </span>
                </button>
              );
            })}
          </div>
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="展开系列展板（`）"
              aria-label="展开系列展板"
              className="shrink-0 rounded p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-sunken)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
          )}
        </div>
      ) : (
        <div className="border-t border-[var(--border-default)] bg-[var(--surface-panel)] px-3.5 py-1.5">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <strong className="text-xs font-semibold text-[var(--text-primary)]">
                系列展板
              </strong>
              <small className="text-[12px] text-[var(--text-muted)] studio-tabular">
                {boards.length} 页
              </small>
              {syncNotice && (
                <span className="text-[12px] text-[var(--success)]">
                  已同步全局规范至全部页面
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                variant="ghost"
                size="xs"
                onClick={() => {
                  applyThemeToAllBoards();
                  setSyncNotice(true);
                  setTimeout(() => setSyncNotice(false), 2400);
                }}
                title="将当前全局色彩、字体与标题样式应用到全系列全部展板"
              >
                <Paintbrush className="h-3 w-3" />
                同步全局风格
              </Button>
              <Button
                variant="outline"
                size="xs"
                onClick={() => {
                  clearSelection();
                  addBoard();
                }}
              >
                <Plus className="h-3 w-3" />
                新增展板
              </Button>
              {onToggleCollapse && (
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  title="收起系列展板（`）"
                  aria-label="收起系列展板"
                  className="rounded p-1 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-sunken)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={boards.map((b) => b.id)}
              strategy={horizontalListSortingStrategy}
            >
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {boards.map((board, index) => (
                  <SortableBoardCard
                    key={board.id}
                    board={board}
                    index={index}
                    isActive={board.id === activeBoardId}
                    canDelete={boards.length > 1}
                    onSelect={() => {
                      clearSelection();
                      setActiveBoard(board.id);
                    }}
                    onDuplicate={() => {
                      clearSelection();
                      duplicateBoard(board.id);
                    }}
                    onDelete={() => {
                      clearSelection();
                      deleteBoard(board.id);
                    }}
                    onRename={() => {
                      setEditingBoard(board);
                      setTitleInput(board.title);
                      setRoleInput(board.role);
                    }}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        </div>
      )}

      {/* Reference-style thin workspace status footer */}
      {activeBoard && (
        <div className="flex h-[26px] items-center justify-between gap-2 border-t border-[var(--border-default)] bg-[var(--surface-sunken)] px-3 text-xs text-[var(--text-muted)] studio-tabular">
          <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
            <Layers2 className="h-3 w-3" />
            {activeBoard.modules.length} 个模块
          </span>
          <span className="min-w-0 truncate">
            <span className="hidden sm:inline">尺寸单位 mm · 安全</span>
            边距 {activeBoard.safeMarginMm} mm · 网格 {activeBoard.gridSpacingMm} mm
          </span>
        </div>
      )}

      <Dialog
        open={Boolean(editingBoard)}
        onOpenChange={(open) => !open && setEditingBoard(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>编辑展板页面信息</DialogTitle>
            <DialogDescription>
              修改系列展板中的当前页面标题与内容定位角色。
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (editingBoard) {
                renameBoard(editingBoard.id, titleInput, roleInput);
                setEditingBoard(null);
              }
            }}
          >
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-primary)]">
                展板名称
              </label>
              <Input
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="例如：03 · 文创产品开发"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-primary)]">
                展板定位角色
              </label>
              <Input
                value={roleInput}
                onChange={(e) => setRoleInput(e.target.value)}
                placeholder="例如：IP 基础形象 / 文创产品 / 品牌应用"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingBoard(null)}
              >
                取消
              </Button>
              <Button type="submit">确认保存</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
