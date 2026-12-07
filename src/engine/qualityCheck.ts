import { computeModuleSlotRects } from '@/engine/canvas';
import { boxesOverlap } from '@/engine/collision';
import type { Board } from '@/schemas/board';
import type { Asset, Project } from '@/schemas/project';
import { getAssetById } from '@/utils/assetResolver';
import { getRectAabb } from '@/utils/geometry';
import { mmToExportPx, roundMm } from '@/utils/units';

export type QualitySeverity = 'error' | 'warning' | 'info';

export interface QualityIssue {
  id: string;
  severity: QualitySeverity;
  category:
    | 'safe-margin'
    | 'overlap'
    | 'empty-image'
    | 'low-resolution'
    | 'text-overflow'
    | 'series-consistency';
  boardId: string;
  boardTitle: string;
  moduleId?: string;
  moduleName?: string;
  slotId?: string;
  title: string;
  detail: string;
}

export interface QualityReport {
  score: number;
  errorCount: number;
  warningCount: number;
  infoCount: number;
  issues: QualityIssue[];
}

export function runQualityCheck(
  project: Project,
  activeBoard: Board,
  assets: Asset[],
): QualityReport {
  const issues: QualityIssue[] = [];
  const visible = activeBoard.modules.filter((m) => m.visible);
  const m = activeBoard.safeMarginMm;

  // 1. Safe margin check
  for (const mod of visible) {
    const box = getRectAabb(mod);
    if (
      box.minX < m - 0.5 ||
      box.minY < m - 0.5 ||
      box.maxX > activeBoard.widthMm - m + 0.5 ||
      box.maxY > activeBoard.heightMm - m + 0.5
    ) {
      issues.push({
        id: `margin-${mod.id}`,
        severity: 'warning',
        category: 'safe-margin',
        boardId: activeBoard.id,
        boardTitle: activeBoard.title,
        moduleId: mod.id,
        moduleName: mod.name,
        title: `「${mod.name}」超出 ${m}mm 安全边距`,
        detail: `模块当前包围盒 (${roundMm(box.minX)}~${roundMm(box.maxX)}mm, ${roundMm(box.minY)}~${roundMm(box.maxY)}mm) 已触及安全裁切区外。`,
      });
    }
  }

  // 2. Module overlap check
  for (let i = 0; i < visible.length; i++) {
    for (let j = i + 1; j < visible.length; j++) {
      if (boxesOverlap(visible[i], visible[j], 0)) {
        issues.push({
          id: `overlap-${visible[i].id}-${visible[j].id}`,
          severity: 'error',
          category: 'overlap',
          boardId: activeBoard.id,
          boardTitle: activeBoard.title,
          moduleId: visible[i].id,
          moduleName: visible[i].name,
          title: `「${visible[i].name}」与「${visible[j].name}」发生重叠`,
          detail: '建议移动调整或点击顶部「AI 自动布局」自动消解重叠。',
        });
      }
    }
  }

  // 3 & 4 & 5. Per-slot empty image, low resolution, and text overflow checks
  for (const mod of visible) {
    const slotRects = computeModuleSlotRects(mod);
    for (const sr of slotRects) {
      const slot = sr.slot;
      if (slot.type === 'image') {
        const asset = getAssetById(slot.assetId, assets);
        const hasUrl = Boolean(asset?.dataUrl || slot.imageUrl);
        if (!hasUrl) {
          issues.push({
            id: `empty-img-${mod.id}-${slot.id}`,
            severity: 'info',
            category: 'empty-image',
            boardId: activeBoard.id,
            boardTitle: activeBoard.title,
            moduleId: mod.id,
            moduleName: mod.name,
            slotId: slot.id,
            title: `「${mod.name}」图像槽「${slot.label}」未填图`,
            detail: '双击画布图像槽或从左侧「IP 素材库」拖入图片完成填充。',
          });
        } else if (asset && !asset.mimeType.includes('svg')) {
          const reqPxW = mmToExportPx(sr.widthMm, activeBoard.dpi);
          const reqPxH = mmToExportPx(sr.heightMm, activeBoard.dpi);
          if (asset.width < reqPxW * 0.5 || asset.height < reqPxH * 0.5) {
            issues.push({
              id: `low-res-${mod.id}-${slot.id}`,
              severity: 'warning',
              category: 'low-resolution',
              boardId: activeBoard.id,
              boardTitle: activeBoard.title,
              moduleId: mod.id,
              moduleName: mod.name,
              slotId: slot.id,
              title: `「${mod.name}」图片分辨率偏低`,
              detail: `当前素材 ${asset.width}×${asset.height}px，低于 ${activeBoard.dpi} DPI 目标槽位需求 (${reqPxW}×${reqPxH}px) 的 50%，印刷可能出现模糊。`,
            });
          }
        }
      } else if (slot.type === 'text') {
        // Rough readable capacity estimate in mm
        const lineHeightMm = (slot.fontSizePt * 25.4) / 72 * slot.lineHeight;
        const charWidthMm = (slot.fontSizePt * 25.4) / 72 * 0.9;
        const charsPerLine = Math.max(4, Math.floor(sr.widthMm / Math.max(1.5, charWidthMm)));
        const maxLines = Math.max(1, Math.floor((sr.heightMm - 3) / Math.max(2, lineHeightMm)));
        const estLines = Math.ceil(slot.text.length / charsPerLine) + (slot.text.split('\n').length - 1);
        if (estLines > maxLines + 1) {
          issues.push({
            id: `text-ov-${mod.id}-${slot.id}`,
            severity: 'warning',
            category: 'text-overflow',
            boardId: activeBoard.id,
            boardTitle: activeBoard.title,
            moduleId: mod.id,
            moduleName: mod.name,
            slotId: slot.id,
            title: `「${mod.name}」文本槽「${slot.label}」可能截断`,
            detail: `预估需要 ${estLines} 行，当前高度约容纳 ${maxLines} 行，建议拉高模块或调小字号。`,
          });
        }
      }
    }
  }

  // 6. Cross-board series consistency check
  if (project.boards.length > 1) {
    const inconsistent = project.boards.filter(
      (b) =>
        b.backgroundColor.toLowerCase() !== project.theme.backgroundColor.toLowerCase() ||
        b.modules.some(
          (mod) =>
            mod.style.accentColor.toLowerCase() !== project.theme.accentColor.toLowerCase(),
        ),
    );
    if (inconsistent.length > 0) {
      issues.push({
        id: 'series-color-consistency',
        severity: 'warning',
        category: 'series-consistency',
        boardId: inconsistent[0].id,
        boardTitle: inconsistent[0].title,
        title: `检测到 ${inconsistent.length} 页展板与全局规范色彩存在差异`,
        detail: '可在底部点击「应用规范到全部展板」一键统一全系列配色、字体与标题样式。',
      });
    }
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  const infoCount = issues.filter((i) => i.severity === 'info').length;
  const score = Math.max(0, 100 - errorCount * 15 - warningCount * 7 - infoCount * 2);

  return {
    score,
    errorCount,
    warningCount,
    infoCount,
    issues,
  };
}
