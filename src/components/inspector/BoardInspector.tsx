import { ChevronDown, Paintbrush, PanelTop } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CommitInput, CommitNumberField } from '@/components/ui/CommitInput';
import { FontSelect } from '@/components/ui/FontSelect';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { BUILTIN_THEMES } from '@/modules/presets/templates';
import type { Board, DecorativeStyle } from '@/schemas/board';
import type { HeaderStyle } from '@/schemas/module';
import type { Project } from '@/schemas/project';
import { useProjectStore } from '@/store/projectStore';
import { BOARD_SIZE_PRESETS, type BoardSizePreset } from '@/utils/units';

interface BoardInspectorProps {
  project: Project;
  board: Board;
}

export function BoardInspector({ project, board }: BoardInspectorProps) {
  const updateBoardSettings = useProjectStore((s) => s.updateBoardSettings);
  const updateBoardSize = useProjectStore((s) => s.updateBoardSize);
  const updateTheme = useProjectStore((s) => s.updateTheme);
  const updateIpProfile = useProjectStore((s) => s.updateIpProfile);
  const applyThemeToAllBoards = useProjectStore((s) => s.applyThemeToAllBoards);

  const theme = project.theme;

  return (
    <ScrollArea className="h-full">
      <div className="divide-y divide-[var(--border-default)]">
        {/* Selection Header */}
        <div className="flex items-center gap-2.5 px-3.5 py-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[6px] bg-[var(--accent-soft)] text-[var(--accent)]">
            <PanelTop className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <strong className="block truncate text-xs font-bold text-[var(--text-primary)]">
              {board.title}
            </strong>
            <small className="text-[12px] text-[var(--text-muted)] studio-tabular">
              展板画布 · {board.widthMm}×{board.heightMm}mm · {board.dpi} DPI
            </small>
          </div>
        </div>

        {/* Section 1: 展板设置 */}
        <details className="inspector-details" open>
          <summary className="flex h-10 cursor-pointer items-center justify-between px-3.5 text-xs font-semibold text-[var(--text-primary)]">
            <span>展板设置与尺寸</span>
            <ChevronDown className="chevron-icon h-3.5 w-3.5 text-[var(--text-muted)] transition-transform" />
          </summary>
          <div className="space-y-2.5 px-3.5 pb-3.5">
            <div className="space-y-1">
              <span className="text-[12px] text-[var(--text-secondary)]">画布预设规格</span>
              <Select
                value={board.sizePreset}
                onValueChange={(val) => updateBoardSize(val as BoardSizePreset)}
              >
                <SelectTrigger className="bg-[var(--surface-raised)]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.values(BOARD_SIZE_PRESETS).map((spec) => (
                    <SelectItem key={spec.id} value={spec.id}>
                      {spec.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <CommitNumberField
                label="宽"
                value={board.widthMm}
                min={50}
                max={2000}
                step={1}
                onCommit={(w) => updateBoardSize('CUSTOM', w, board.heightMm)}
              />
              <CommitNumberField
                label="高"
                value={board.heightMm}
                min={50}
                max={2000}
                step={1}
                onCommit={(h) => updateBoardSize('CUSTOM', board.widthMm, h)}
              />
              <CommitNumberField
                label="边距"
                value={board.safeMarginMm}
                min={0}
                max={50}
                step={1}
                onCommit={(safeMarginMm) =>
                  updateBoardSettings({ safeMarginMm })
                }
              />
              <CommitNumberField
                label="网格"
                value={board.gridSpacingMm}
                min={1}
                max={30}
                step={1}
                onCommit={(gridSpacingMm) =>
                  updateBoardSettings({ gridSpacingMm })
                }
              />
              <CommitNumberField
                label="出血"
                value={board.bleedMm}
                min={0}
                max={15}
                step={0.5}
                onCommit={(bleedMm) => updateBoardSettings({ bleedMm })}
              />
              <div className="flex h-8 items-center justify-between rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-raised)] px-2">
                <span className="text-[12px] text-[var(--text-muted)]">裁切线</span>
                <Switch
                  checked={board.showCropMarks}
                  onCheckedChange={(v) =>
                    updateBoardSettings({ showCropMarks: v })
                  }
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <span className="text-[12px] text-[var(--text-secondary)]">画布底色</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={board.backgroundColor}
                  onChange={(e) =>
                    updateBoardSettings(
                      { backgroundColor: e.target.value },
                      true,
                    )
                  }
                  className="h-6 w-7 cursor-pointer rounded border border-[var(--border-default)] bg-white p-0.5"
                />
                <CommitInput
                  value={board.backgroundColor}
                  onCommit={(backgroundColor) =>
                    updateBoardSettings({ backgroundColor })
                  }
                  className="h-6 w-20 font-mono text-[12px]"
                />
              </div>
            </div>
          </div>
        </details>

        {/* Section 2: 顶栏与装饰线 */}
        <details className="inspector-details" open>
          <summary className="flex h-10 cursor-pointer items-center justify-between px-3.5 text-xs font-semibold text-[var(--text-primary)]">
            <span>展板顶栏与装饰</span>
            <ChevronDown className="chevron-icon h-3.5 w-3.5 text-[var(--text-muted)] transition-transform" />
          </summary>
          <div className="space-y-2 px-3.5 pb-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-[var(--text-secondary)]">显示展板抬头</span>
              <Switch
                checked={board.showBoardHeader}
                onCheckedChange={(v) =>
                  updateBoardSettings({ showBoardHeader: v })
                }
              />
            </div>

            {board.showBoardHeader && (
              <>
                <div>
                  <span className="text-[12px] text-[var(--text-muted)]">主标题</span>
                  <CommitInput
                    value={board.headerTitle}
                    onCommit={(headerTitle) =>
                      updateBoardSettings({ headerTitle })
                    }
                  />
                </div>
                <div>
                  <span className="text-[12px] text-[var(--text-muted)]">副标题</span>
                  <CommitInput
                    value={board.headerSubtitle}
                    onCommit={(headerSubtitle) =>
                      updateBoardSettings({ headerSubtitle })
                    }
                  />
                </div>
              </>
            )}

            <div>
              <span className="text-[12px] text-[var(--text-muted)]">画布装饰风格</span>
              <Select
                value={board.decorativeStyle}
                onValueChange={(val) =>
                  updateBoardSettings({ decorativeStyle: val as DecorativeStyle })
                }
              >
                <SelectTrigger className="bg-[var(--surface-raised)]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="editorial-lines">杂志分割线</SelectItem>
                  <SelectItem value="corner-ticks">角标定位线</SelectItem>
                  <SelectItem value="tech-grid">科技标尺网</SelectItem>
                  <SelectItem value="guochao-frame">国潮细框线</SelectItem>
                  <SelectItem value="none">无装饰元素</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </details>

        {/* Section 3: IP 核心档案 */}
        <details className="inspector-details">
          <summary className="flex h-10 cursor-pointer items-center justify-between px-3.5 text-xs font-semibold text-[var(--text-primary)]">
            <span>IP 核心档案（跨页同步）</span>
            <ChevronDown className="chevron-icon h-3.5 w-3.5 text-[var(--text-muted)] transition-transform" />
          </summary>
          <div className="space-y-2 px-3.5 pb-3.5">
            <div>
              <span className="text-[12px] text-[var(--text-muted)]">角色中文名</span>
              <CommitInput
                value={project.ipProfile.characterName}
                onCommit={(characterName) => updateIpProfile({ characterName })}
              />
            </div>
            <div>
              <span className="text-[12px] text-[var(--text-muted)]">角色英文名</span>
              <CommitInput
                value={project.ipProfile.englishName}
                onCommit={(englishName) => updateIpProfile({ englishName })}
              />
            </div>
            <div>
              <span className="text-[12px] text-[var(--text-muted)]">身份定位</span>
              <CommitInput
                value={project.ipProfile.identity}
                onCommit={(identity) => updateIpProfile({ identity })}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="xs"
              className="w-full"
              onClick={() => updateIpProfile({}, true)}
            >
              同步角色名称与身份到全部档案模块
            </Button>
          </div>
        </details>

        {/* Section 4: 全局视觉规范 */}
        <details className="inspector-details" open>
          <summary className="flex h-10 cursor-pointer items-center justify-between px-3.5 text-xs font-semibold text-[var(--text-primary)]">
            <span>全局视觉规范（{BUILTIN_THEMES.length} 套主题）</span>
            <ChevronDown className="chevron-icon h-3.5 w-3.5 text-[var(--text-muted)] transition-transform" />
          </summary>
          <div className="space-y-2.5 px-3.5 pb-4">
            <Select
              value=""
              onValueChange={(themeId) => {
                const found = BUILTIN_THEMES.find((t) => t.id === themeId);
                if (found) updateTheme({ ...found, id: theme.id }, false);
              }}
            >
              <SelectTrigger className="bg-[var(--surface-raised)]">
                <SelectValue placeholder={theme.name} />
              </SelectTrigger>
              <SelectContent>
                {BUILTIN_THEMES.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <span className="text-[12px] text-[var(--text-muted)]">全局背景色</span>
                <div className="mt-0.5 flex items-center gap-1">
                  <input
                    type="color"
                    value={theme.backgroundColor}
                    onChange={(e) =>
                      updateTheme({ backgroundColor: e.target.value }, false, true)
                    }
                    className="h-6 w-6 shrink-0 cursor-pointer rounded border border-[var(--border-default)] bg-white p-0.5"
                  />
                  <Input
                    value={theme.backgroundColor}
                    onChange={(e) =>
                      updateTheme({ backgroundColor: e.target.value }, false, true)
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
                    value={theme.accentColor}
                    onChange={(e) =>
                      updateTheme({ accentColor: e.target.value }, false, true)
                    }
                    className="h-6 w-6 shrink-0 cursor-pointer rounded border border-[var(--border-default)] bg-white p-0.5"
                  />
                  <Input
                    value={theme.accentColor}
                    onChange={(e) =>
                      updateTheme({ accentColor: e.target.value }, false, true)
                    }
                    className="h-6 font-mono text-[12px]"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <div>
                <span className="text-[12px] text-[var(--text-muted)]">标题字体</span>
                <FontSelect
                  value={theme.titleFont}
                  onChange={(titleFont) => updateTheme({ titleFont })}
                  sampleText={board.headerTitle}
                  weight="700"
                  ariaLabel="标题字体"
                  className="mt-0.5 h-7 bg-[var(--surface-raised)]"
                />
              </div>
              <div>
                <span className="text-[12px] text-[var(--text-muted)]">标题样式</span>
                <Select
                  value={theme.titleStyle}
                  onValueChange={(v) =>
                    updateTheme({ titleStyle: v as HeaderStyle })
                  }
                >
                  <SelectTrigger className="mt-0.5 h-7 bg-[var(--surface-raised)]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bar">竖条强调</SelectItem>
                    <SelectItem value="pill">色块标签</SelectItem>
                    <SelectItem value="underline">底线分割</SelectItem>
                    <SelectItem value="minimal">极简纯文字</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <span className="text-[12px] text-[var(--text-muted)]">正文字体</span>
              <FontSelect
                value={theme.bodyFont}
                onChange={(bodyFont) => updateTheme({ bodyFont })}
                sampleText={board.headerSubtitle}
                weight="400"
                ariaLabel="正文字体"
                className="mt-0.5 h-7 bg-[var(--surface-raised)]"
              />
            </div>

            <CommitNumberField
              label="统一圆角"
              value={theme.borderRadiusMm}
              min={0}
              max={20}
              step={0.5}
              onCommit={(borderRadiusMm) => updateTheme({ borderRadiusMm })}
            />

            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={() => applyThemeToAllBoards()}
            >
              <Paintbrush className="h-3.5 w-3.5" />
              应用规范到全部展板 ({project.boards.length} 页)
            </Button>
          </div>
        </details>
      </div>
    </ScrollArea>
  );
}
