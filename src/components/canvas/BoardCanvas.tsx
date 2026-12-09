import { useDndMonitor, useDroppable } from '@dnd-kit/core';
import type Konva from 'konva';
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  ClipboardPaste,
  Copy,
  Group as GroupIcon,
  Lock,
  Paintbrush,
  RotateCcw,
  Scan,
  Trash2,
  Ungroup,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Group, Layer, Line, Rect, Stage, Text, Transformer } from 'react-konva';
import {
  CANVAS_UI_COLORS,
  computeFitZoom,
  computeModuleSlotRects,
  zoomCanvasAt,
} from '@/engine/canvas';
import { boxesOverlap } from '@/engine/collision';
import { ensureBoardFonts } from '@/engine/fontCheck';
import {
  computeSmartSnap,
  snapResizeEdgeMm,
  snapRotationAngle,
} from '@/engine/snap';
import type { Board } from '@/schemas/board';
import type { ModuleDefinition, ModuleInstance } from '@/schemas/module';
import type { Asset, Theme } from '@/schemas/project';
import { getFontStack } from '@/services/fonts';
import { useEditorStore, type CanvasViewRequest } from '@/store/editorStore';
import { useProjectStore } from '@/store/projectStore';
import { getRectAabb, mergeAabbs } from '@/utils/geometry';
import { readImageFileAsDataUrl } from '@/utils/image';
import {
  mmToStagePx,
  ptToStagePx,
  roundMm,
  stagePxToMm,
} from '@/utils/units';
import { ignoresWorkbenchKeys } from '@/utils/workbenchKeys';
import { BoardRulers } from './BoardRulers';
import { ModuleNode } from './ModuleNode';
import { SnapGuidesLayer } from './SnapGuidesLayer';

interface BoardCanvasProps {
  board: Board;
  theme: Theme;
  assets: Asset[];
  onDoubleClickTextSlot: (moduleId: string, slotId: string) => void;
  onDoubleClickEmptyImageSlot: (moduleId: string, slotId: string) => void;
  canvasWrapperRef: React.RefObject<HTMLDivElement | null>;
}

function findHitImageSlot(
  mod: ModuleInstance,
  dropXMm: number,
  dropYMm: number,
): string | null {
  const localX = dropXMm - mod.xMm;
  const localY = dropYMm - mod.yMm;
  const slotRects = computeModuleSlotRects(mod).filter(
    (s) => s.slot.type === 'image',
  );
  if (slotRects.length === 0) return null;
  const exact = slotRects.find(
    (sr) =>
      localX >= sr.xMm &&
      localX <= sr.xMm + sr.widthMm &&
      localY >= sr.yMm &&
      localY <= sr.yMm + sr.heightMm,
  );
  return (exact ?? slotRects[0]).slot.id;
}

export function BoardCanvas({
  board,
  theme,
  assets,
  onDoubleClickTextSlot,
  onDoubleClickEmptyImageSlot,
  canvasWrapperRef,
}: BoardCanvasProps) {
  const { setNodeRef: setDropRef, isOver } = useDroppable({
    id: 'board-canvas-dropzone',
  });

  const selectedModuleIds = useEditorStore((s) => s.selectedModuleIds);
  const activeSlotId = useEditorStore((s) => s.activeSlotId);
  const zoom = useEditorStore((s) => s.zoom);
  const panX = useEditorStore((s) => s.panX);
  const panY = useEditorStore((s) => s.panY);
  const showRulers = useEditorStore((s) => s.showRulers);
  const snapGuides = useEditorStore((s) => s.snapGuides);
  const spacingGuides = useEditorStore((s) => s.spacingGuides);
  const canvasTool = useEditorStore((s) => s.canvasTool);
  const viewRequest = useEditorStore((s) => s.viewRequest);
  const alignmentTarget = useEditorStore((s) => s.alignmentTarget);
  const fontEpoch = useEditorStore((s) => s.fontEpoch);
  const styleClipboard = useEditorStore((s) => s.styleClipboard);

  const selectModules = useEditorStore((s) => s.selectModules);
  const toggleModuleSelection = useEditorStore((s) => s.toggleModuleSelection);
  const clearSelection = useEditorStore((s) => s.clearSelection);
  const setActiveSlotId = useEditorStore((s) => s.setActiveSlotId);
  const setCanvasView = useEditorStore((s) => s.setCanvasView);
  const setPan = useEditorStore((s) => s.setPan);
  const setGuides = useEditorStore((s) => s.setGuides);
  const clearGuides = useEditorStore((s) => s.clearGuides);
  const setStyleClipboard = useEditorStore((s) => s.setStyleClipboard);
  const bumpFontEpoch = useEditorStore((s) => s.bumpFontEpoch);

  const updateModulesBatch = useProjectStore((s) => s.updateModulesBatch);
  const updateModule = useProjectStore((s) => s.updateModule);
  const addModuleFromDefinition = useProjectStore(
    (s) => s.addModuleFromDefinition,
  );
  const updateModuleSlot = useProjectStore((s) => s.updateModuleSlot);
  const addAsset = useProjectStore((s) => s.addAsset);
  const reorderZIndex = useProjectStore((s) => s.reorderZIndex);
  const toggleLockModules = useProjectStore((s) => s.toggleLockModules);
  const groupModules = useProjectStore((s) => s.groupModules);
  const ungroupModules = useProjectStore((s) => s.ungroupModules);
  const duplicateModules = useProjectStore((s) => s.duplicateModules);
  const deleteModules = useProjectStore((s) => s.deleteModules);

  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [spacePressed, setSpacePressed] = useState(false);
  const panModeActive = canvasTool === 'hand' || spacePressed;
  const zoomToolActive = canvasTool === 'zoom' && !panModeActive;
  const [cursorMm, setCursorMm] = useState<{ x: number; y: number } | null>(
    null,
  );
  const [liveHud, setLiveHud] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{
    moduleId: string;
    x: number;
    y: number;
  } | null>(null);
  const [marquee, setMarquee] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);

  const stageRef = useRef<Konva.Stage | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const nodeRefs = useRef<Map<string, Konva.Group>>(new Map());
  const multiDragStartRef = useRef<{
    leaderId: string;
    leaderStartX: number;
    leaderStartY: number;
    others: Array<{
      id: string;
      startX: number;
      startY: number;
      wPx: number;
      hPx: number;
    }>;
  } | null>(null);
  const marqueeStartRef = useRef<{
    x: number;
    y: number;
    selectedIds: string[];
    zooming: boolean;
    zoomOut: boolean;
  } | null>(null);
  const previousViewRef = useRef<{
    boardKey: string;
    width: number;
    height: number;
    request: CanvasViewRequest | null;
  } | null>(null);

  const registerNode = useCallback((id: string, node: Konva.Group | null) => {
    if (node) nodeRefs.current.set(id, node);
    else nodeRefs.current.delete(id);
  }, []);

  const boardWpx = mmToStagePx(board.widthMm);
  const boardHpx = mmToStagePx(board.heightMm);

  const fitCanvasRect = useCallback((rect: { x: number; y: number; width: number; height: number }, maxZoom = 8) => {
    const nextZoom = computeFitZoom(
      rect.width,
      rect.height,
      viewport.width,
      viewport.height,
      1,
      54,
      maxZoom,
    );
    setCanvasView({
      zoom: nextZoom,
      panX: viewport.width / 2 - (rect.x + rect.width / 2) * nextZoom,
      panY: viewport.height / 2 - (rect.y + rect.height / 2) * nextZoom,
    });
  }, [viewport, setCanvasView]);

  useEffect(() => {
    const el = canvasWrapperRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 50 && rect.height > 50) {
        setViewport((size) => size.width === rect.width && size.height === rect.height
          ? size
          : { width: rect.width, height: rect.height });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [canvasWrapperRef]);

  useEffect(() => {
    if (!viewport.width || !viewport.height) return;
    const boardKey = `${board.id}:${board.widthMm}:${board.heightMm}`;
    const previous = previousViewRef.current;
    previousViewRef.current = { boardKey, ...viewport, request: viewRequest };
    const nextRequest = previous?.request !== viewRequest ? viewRequest : null;

    if (!previous || previous.boardKey !== boardKey || nextRequest?.type === 'fit') {
      fitCanvasRect({ x: 0, y: 0, width: boardWpx, height: boardHpx }, 1.5);
      return;
    }

    const editor = useEditorStore.getState();
    if (nextRequest?.type === 'zoom') {
      setCanvasView(zoomCanvasAt(editor, nextRequest.zoom, { x: viewport.width / 2, y: viewport.height / 2 }));
    } else if (nextRequest?.type === 'selection') {
      const box = mergeAabbs(board.modules.filter((mod) => mod.visible && editor.selectedModuleIds.includes(mod.id)).map(getRectAabb));
      if (box) {
        fitCanvasRect({ x: mmToStagePx(box.minX), y: mmToStagePx(box.minY), width: mmToStagePx(box.width), height: mmToStagePx(box.height) });
      }
    } else if (previous.width !== viewport.width || previous.height !== viewport.height) {
      setPan(editor.panX + (viewport.width - previous.width) / 2, editor.panY + (viewport.height - previous.height) / 2);
    }
  }, [board, boardHpx, boardWpx, fitCanvasRect, setCanvasView, setPan, viewport, viewRequest]);

  // Load bundled fonts referenced by the active board on open / text edit so
  // Konva never stays stuck on fallback faces until FontSelect is opened.
  const boardFontSignature = useMemo(() => {
    const parts = [
      board.id,
      board.showBoardHeader ? `${theme.titleFont}:${board.headerTitle}|${theme.bodyFont}:${board.headerSubtitle}` : '',
    ];
    for (const mod of board.modules) {
      if (!mod.visible) continue;
      parts.push(`${mod.style.titleFontFamily}:${mod.name}`);
      for (const slot of mod.slots) {
        if (slot.type === 'text') {
          parts.push(`${slot.fontFamily}:${slot.fontWeight}:${slot.text}`);
        } else if (slot.type === 'image') {
          parts.push(slot.caption || slot.label);
        } else if (slot.type === 'swatch') {
          parts.push(`${slot.name}${slot.cmyk ?? ''}${slot.usage ?? ''}`);
        }
      }
    }
    return parts.join('\u0000');
  }, [board, theme]);

  useEffect(() => {
    if (typeof document === 'undefined' || !document.fonts) return;
    let cancelled = false;
    void ensureBoardFonts(board, theme).then(() => {
      if (!cancelled) bumpFontEpoch();
    });
    return () => {
      cancelled = true;
    };
    // Depend on the extracted text/font signature so dragging or resizing modules
    // never re-triggers font loading.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardFontSignature, bumpFontEpoch]);

  // A web font finishing its load does not change any props, so Konva would
  // keep the fallback glyphs on screen until the next interaction.
  useEffect(() => {
    if (fontEpoch === 0) return;
    stageRef.current?.draw();
  }, [fontEpoch]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.altKey || e.ctrlKey || e.metaKey || ignoresWorkbenchKeys(e)) return;
      if (e.target instanceof HTMLElement && e.target.closest('button, a[href]')) return;
      e.preventDefault();
      setSpacePressed(true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePressed(false);
    };
    const closeMenu = () => setContextMenu(null);
    const releaseTemporaryTools = () => {
      setSpacePressed(false);
      marqueeStartRef.current = null;
      setMarquee(null);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('click', closeMenu);
    window.addEventListener('blur', releaseTemporaryTools);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('click', closeMenu);
      window.removeEventListener('blur', releaseTemporaryTools);
    };
  }, []);

  useEffect(() => {
    const tr = transformerRef.current;
    if (!tr) return;
    const nodes = (panModeActive || zoomToolActive ? [] : selectedModuleIds)
      .map((id) => {
        const mod = board.modules.find((m) => m.id === id);
        if (!mod || mod.locked || !mod.visible) return null;
        return nodeRefs.current.get(id) ?? null;
      })
      .filter((n): n is Konva.Group => Boolean(n));
    tr.nodes(nodes);
    tr.getLayer()?.batchDraw();
  }, [selectedModuleIds, board.modules, panModeActive, zoomToolActive]);

  // Handle dnd-kit drops for BOTH catalog modules and IP Asset Library items!
  useDndMonitor({
    onDragEnd: ({ active, over, delta, activatorEvent }) => {
      if (over?.id !== 'board-canvas-dropzone') return;
      const data = active.data.current as
        | { type?: string; definition?: ModuleDefinition; asset?: Asset }
        | undefined;
      if (!data) return;

      const wrapperRect = canvasWrapperRef.current?.getBoundingClientRect();
      let clientX: number | undefined;
      let clientY: number | undefined;
      if (
        activatorEvent &&
        'clientX' in activatorEvent &&
        'clientY' in activatorEvent
      ) {
        clientX = Number(activatorEvent.clientX) + delta.x;
        clientY = Number(activatorEvent.clientY) + delta.y;
      }

      const dropXMm =
        wrapperRect && clientX !== undefined
          ? stagePxToMm((clientX - wrapperRect.left - panX) / zoom)
          : board.widthMm / 2;
      const dropYMm =
        wrapperRect && clientY !== undefined
          ? stagePxToMm((clientY - wrapperRect.top - panY) / zoom)
          : board.heightMm / 2;

      if (data.type === 'catalog-module' && data.definition) {
        const def = data.definition;
        const snap = computeSmartSnap({
          movingRect: {
            xMm: dropXMm - def.defaultWidthMm / 2,
            yMm: dropYMm - def.defaultHeightMm / 2,
            widthMm: def.defaultWidthMm,
            heightMm: def.defaultHeightMm,
          },
          otherRects: board.modules.filter((m) => m.visible),
          board,
          zoom,
          screenThresholdPx: 10,
        });
        const created = addModuleFromDefinition(def.id, snap.xMm, snap.yMm);
        if (created) selectModules([created.id]);
      } else if (data.type === 'asset-item' && data.asset) {
        const asset = data.asset;
        const hitModule = [...board.modules]
          .sort((a, b) => b.zIndex - a.zIndex)
          .find(
            (m) =>
              m.visible &&
              !m.locked &&
              dropXMm >= m.xMm &&
              dropXMm <= m.xMm + m.widthMm &&
              dropYMm >= m.yMm &&
              dropYMm <= m.yMm + m.heightMm,
          );

        if (hitModule) {
          const targetSlotId = findHitImageSlot(hitModule, dropXMm, dropYMm);
          if (targetSlotId) {
            updateModuleSlot(hitModule.id, targetSlotId, {
              assetId: asset.id,
            });
            selectModules([hitModule.id]);
            setActiveSlotId(targetSlotId);
            return;
          }
        }

        const created = addModuleFromDefinition(
          'custom_image',
          roundMm(dropXMm - 45, 1),
          roundMm(dropYMm - 45, 1),
        );
        if (created) {
          const imgSlot = created.slots.find((s) => s.type === 'image');
          if (imgSlot) {
            updateModuleSlot(created.id, imgSlot.id, { assetId: asset.id });
            setActiveSlotId(imgSlot.id);
          }
          selectModules([created.id]);
        }
      }
    },
  });

  const sortedModules = useMemo(
    () => [...board.modules].sort((a, b) => a.zIndex - b.zIndex),
    [board.modules],
  );

  const gridLines = useMemo(() => {
    if (!board.showGrid || board.gridSpacingMm < 1) return [];
    const lines: Array<{ points: number[]; major: boolean }> = [];
    const step = board.gridSpacingMm;
    for (let x = step; x < board.widthMm; x += step) {
      const px = mmToStagePx(x);
      lines.push({
        points: [px, 0, px, boardHpx],
        major: Math.round(x) % 20 === 0,
      });
    }
    for (let y = step; y < board.heightMm; y += step) {
      const py = mmToStagePx(y);
      lines.push({
        points: [0, py, boardWpx, py],
        major: Math.round(y) % 20 === 0,
      });
    }
    return lines;
  }, [
    board.showGrid,
    board.gridSpacingMm,
    board.widthMm,
    board.heightMm,
    boardWpx,
    boardHpx,
  ]);

  const handleModuleSelect = useCallback(
    (
      mod: ModuleInstance,
      e: Konva.KonvaEventObject<MouseEvent | TouchEvent>,
    ) => {
      const shift = 'shiftKey' in e.evt ? e.evt.shiftKey : false;
      if (mod.groupId && !shift) {
        const groupIds = board.modules
          .filter((m) => m.visible && m.groupId === mod.groupId)
          .map((m) => m.id);
        selectModules(groupIds);
        return;
      }
      if (shift) {
        toggleModuleSelection(mod.id);
      } else if (!selectedModuleIds.includes(mod.id)) {
        selectModules([mod.id]);
      }
    },
    [board.modules, selectedModuleIds, selectModules, toggleModuleSelection],
  );

  const handleDragStart = useCallback(
    (mod: ModuleInstance, e: Konva.KonvaEventObject<DragEvent>) => {
      const node = e.target;
      const activeIds = selectedModuleIds.includes(mod.id)
        ? selectedModuleIds
        : [mod.id];

      const others = activeIds
        .filter((id) => id !== mod.id)
        .map((id) => {
          const otherMod = board.modules.find((m) => m.id === id);
          const otherNode = nodeRefs.current.get(id);
          if (!otherMod || !otherNode || otherMod.locked) return null;
          return {
            id,
            startX: otherNode.x(),
            startY: otherNode.y(),
            wPx: mmToStagePx(otherMod.widthMm),
            hPx: mmToStagePx(otherMod.heightMm),
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      multiDragStartRef.current = {
        leaderId: mod.id,
        leaderStartX: node.x(),
        leaderStartY: node.y(),
        others,
      };
    },
    [board.modules, selectedModuleIds],
  );

  const handleDragMove = useCallback(
    (mod: ModuleInstance, e: Konva.KonvaEventObject<DragEvent>) => {
      const node = e.target;
      const wPx = mmToStagePx(mod.widthMm);
      const hPx = mmToStagePx(mod.heightMm);
      const rawXMm = stagePxToMm(node.x() - wPx / 2);
      const rawYMm = stagePxToMm(node.y() - hPx / 2);

      const draggingIds = new Set(
        selectedModuleIds.includes(mod.id) ? selectedModuleIds : [mod.id],
      );
      const otherRects = board.modules
        .filter((m) => !draggingIds.has(m.id) && m.visible)
        .map((m) => ({
          xMm: m.xMm,
          yMm: m.yMm,
          widthMm: m.widthMm,
          heightMm: m.heightMm,
          rotation: m.rotation,
        }));

      const snap = computeSmartSnap({
        movingRect: {
          xMm: rawXMm,
          yMm: rawYMm,
          widthMm: mod.widthMm,
          heightMm: mod.heightMm,
          rotation: mod.rotation,
        },
        otherRects,
        board,
        zoom,
        screenThresholdPx: 8,
      });

      const snappedNodeX = mmToStagePx(snap.xMm) + wPx / 2;
      const snappedNodeY = mmToStagePx(snap.yMm) + hPx / 2;
      node.position({ x: snappedNodeX, y: snappedNodeY });
      setGuides(snap.guides, snap.spacingGuides);
      setLiveHud(`X ${roundMm(snap.xMm, 1)}mm · Y ${roundMm(snap.yMm, 1)}mm`);

      const dragState = multiDragStartRef.current;
      if (
        dragState &&
        dragState.leaderId === mod.id &&
        dragState.others.length > 0
      ) {
        const dx = snappedNodeX - dragState.leaderStartX;
        const dy = snappedNodeY - dragState.leaderStartY;
        for (const other of dragState.others) {
          const otherNode = nodeRefs.current.get(other.id);
          if (otherNode) {
            otherNode.position({ x: other.startX + dx, y: other.startY + dy });
          }
        }
      }
    },
    [board, selectedModuleIds, zoom, setGuides],
  );

  const handleDragEnd = useCallback(
    (mod: ModuleInstance, e: Konva.KonvaEventObject<DragEvent>) => {
      clearGuides();
      setLiveHud(null);
      const node = e.target;
      const wPx = mmToStagePx(mod.widthMm);
      const hPx = mmToStagePx(mod.heightMm);
      const updates: Array<{ id: string; patch: Partial<ModuleInstance> }> = [
        {
          id: mod.id,
          patch: {
            xMm: roundMm(stagePxToMm(node.x() - wPx / 2), 1),
            yMm: roundMm(stagePxToMm(node.y() - hPx / 2), 1),
          },
        },
      ];

      const dragState = multiDragStartRef.current;
      if (dragState && dragState.leaderId === mod.id) {
        for (const other of dragState.others) {
          const otherNode = nodeRefs.current.get(other.id);
          if (otherNode) {
            updates.push({
              id: other.id,
              patch: {
                xMm: roundMm(stagePxToMm(otherNode.x() - other.wPx / 2), 1),
                yMm: roundMm(stagePxToMm(otherNode.y() - other.hPx / 2), 1),
              },
            });
          }
        }
      }
      multiDragStartRef.current = null;
      updateModulesBatch(updates);
    },
    [clearGuides, updateModulesBatch],
  );

  const handleTransform = useCallback(
    (mod: ModuleInstance, e: Konva.KonvaEventObject<Event>) => {
      const node =
        nodeRefs.current.get(mod.id) ?? (e.target as unknown as Konva.Group);
      const shiftHeld =
        'evt' in e && e.evt && 'shiftKey' in e.evt
          ? Boolean((e.evt as MouseEvent).shiftKey)
          : false;

      if (Math.abs(node.rotation() - mod.rotation) > 0.2) {
        const snappedRot = snapRotationAngle(node.rotation(), shiftHeld);
        node.rotation(snappedRot);
      }

      const wMm = roundMm(stagePxToMm(node.width() * node.scaleX()), 1);
      const hMm = roundMm(stagePxToMm(node.height() * node.scaleY()), 1);
      const rightEdgeMm = roundMm(stagePxToMm(node.x()) + wMm / 2, 1);
      const bottomEdgeMm = roundMm(stagePxToMm(node.y()) + hMm / 2, 1);

      const otherRects = board.modules.filter((m) => m.id !== mod.id && m.visible);
      const snapX = snapResizeEdgeMm({
        valueMm: rightEdgeMm,
        axis: 'x',
        otherRects,
        board,
        zoom,
      });
      const snapY = snapResizeEdgeMm({
        valueMm: bottomEdgeMm,
        axis: 'y',
        otherRects,
        board,
        zoom,
      });

      const guides = [snapX.guide, snapY.guide].filter(
        (g): g is NonNullable<typeof g> => Boolean(g),
      );
      setGuides(guides, []);
      setLiveHud(
        `W ${wMm} × H ${hMm}mm · ${roundMm(node.rotation(), 0)}°`,
      );
    },
    [board, zoom, setGuides],
  );

  const handleTransformEnd = useCallback(
    (mod: ModuleInstance, e: Konva.KonvaEventObject<Event>) => {
      clearGuides();
      setLiveHud(null);
      const node =
        nodeRefs.current.get(mod.id) ?? (e.target as unknown as Konva.Group);
      const scaleX = node.scaleX();
      const scaleY = node.scaleY();
      node.scaleX(1);
      node.scaleY(1);

      const newW = Math.max(12, roundMm(stagePxToMm(node.width() * scaleX), 1));
      const newH = Math.max(12, roundMm(stagePxToMm(node.height() * scaleY), 1));
      const newX = roundMm(stagePxToMm(node.x()) - newW / 2, 1);
      const newY = roundMm(stagePxToMm(node.y()) - newH / 2, 1);
      const newRot = roundMm(node.rotation(), 1);

      updateModulesBatch([
        {
          id: mod.id,
          patch: {
            xMm: newX,
            yMm: newY,
            widthMm: newW,
            heightMm: newH,
            rotation: newRot,
          },
        },
      ]);
    },
    [clearGuides, updateModulesBatch],
  );

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const pointer = stageRef.current?.getPointerPosition();
    if (!pointer || !e.evt.deltaY) return;
    const view = useEditorStore.getState();
    setCanvasView(zoomCanvasAt(view, view.zoom * (e.evt.deltaY > 0 ? 1 / 1.12 : 1.12), pointer));
  };

  const syncStagePan = (e: Konva.KonvaEventObject<DragEvent>) => {
    if (e.target === stageRef.current) setPan(e.target.x(), e.target.y());
  };

  const handleStageMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
    setContextMenu(null);
    if (e.evt.button !== 0) return;
    canvasWrapperRef.current?.focus({ preventScroll: true });
    if (panModeActive) return;
    const target = e.target;
    const clickedEmpty =
      target === stageRef.current || target.name() === 'board-paper-bg';
    if (!clickedEmpty && !zoomToolActive) return;
    const stage = stageRef.current;
    if (!stage) return;
    const pos = stage.getPointerPosition();
    if (!pos) return;
    const stageX = (pos.x - panX) / zoom;
    const stageY = (pos.y - panY) / zoom;
    const baseSelection = e.evt.shiftKey ? selectedModuleIds : [];
    if (!zoomToolActive && !e.evt.shiftKey) clearSelection();
    marqueeStartRef.current = {
      x: stageX,
      y: stageY,
      selectedIds: baseSelection,
      zooming: zoomToolActive,
      zoomOut: e.evt.altKey,
    };
    setMarquee({ x: stageX, y: stageY, width: 0, height: 0 });
  };

  const handleStageMouseMove = () => {
    const stage = stageRef.current;
    const pos = stage?.getPointerPosition();
    if (pos) {
      setCursorMm({
        x: roundMm(stagePxToMm((pos.x - panX) / zoom), 1),
        y: roundMm(stagePxToMm((pos.y - panY) / zoom), 1),
      });
    }

    const start = marqueeStartRef.current;
    if (!start || !pos) return;
    const curX = (pos.x - panX) / zoom;
    const curY = (pos.y - panY) / zoom;
    setMarquee({
      x: Math.min(start.x, curX),
      y: Math.min(start.y, curY),
      width: Math.abs(curX - start.x),
      height: Math.abs(curY - start.y),
    });
  };

  const handleStageMouseUp = () => {
    const start = marqueeStartRef.current;
    if (!start) return;
    marqueeStartRef.current = null;
    setMarquee(null);
    if (panModeActive) return;
    const pointer = stageRef.current?.getPointerPosition();
    if (!pointer) return;
    const x = (pointer.x - panX) / zoom;
    const y = (pointer.y - panY) / zoom;
    const rect = { x: Math.min(start.x, x), y: Math.min(start.y, y), width: Math.abs(x - start.x), height: Math.abs(y - start.y) };
    const drawn = rect.width * zoom > 5 && rect.height * zoom > 5;

    if (start.zooming) {
      if (drawn && !start.zoomOut) {
        fitCanvasRect(rect);
      } else {
        const view = useEditorStore.getState();
        setCanvasView(zoomCanvasAt(view, view.zoom * (start.zoomOut ? 1 / 1.35 : 1.35), pointer));
      }
    } else if (drawn) {
      const boxMm = {
        xMm: stagePxToMm(rect.x),
        yMm: stagePxToMm(rect.y),
        widthMm: stagePxToMm(rect.width),
        heightMm: stagePxToMm(rect.height),
      };
      const hits = board.modules
        .filter((m) => m.visible && boxesOverlap(m, boxMm, 0))
        .map((m) => m.id);
      selectModules([...new Set([...start.selectedIds, ...hits])]);
    }
  };

  const handleNativeFileDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    const files = Array.from(e.dataTransfer.files).filter((f) =>
      f.type.startsWith('image/'),
    );
    if (files.length === 0) return;
    e.preventDefault();

    const wrapperRect = canvasWrapperRef.current?.getBoundingClientRect();
    if (!wrapperRect) return;
    const dropXMm = stagePxToMm((e.clientX - wrapperRect.left - panX) / zoom);
    const dropYMm = stagePxToMm((e.clientY - wrapperRect.top - panY) / zoom);

    const file = files[0];
    const parsed = await readImageFileAsDataUrl(file);
    const asset = await addAsset({
      name: file.name,
      category: 'general',
      mimeType: parsed.mimeType,
      width: parsed.width,
      height: parsed.height,
      dataUrl: parsed.dataUrl,
    });
    if (!asset) return;

    const hitModule = [...board.modules]
      .sort((a, b) => b.zIndex - a.zIndex)
      .find(
        (m) =>
          m.visible &&
          !m.locked &&
          dropXMm >= m.xMm &&
          dropXMm <= m.xMm + m.widthMm &&
          dropYMm >= m.yMm &&
          dropYMm <= m.yMm + m.heightMm,
      );

    if (hitModule) {
      const targetSlotId = findHitImageSlot(hitModule, dropXMm, dropYMm);
      if (targetSlotId) {
        updateModuleSlot(hitModule.id, targetSlotId, { assetId: asset.id });
        selectModules([hitModule.id]);
        setActiveSlotId(targetSlotId);
        return;
      }
    }

    const created = addModuleFromDefinition(
      'custom_image',
      roundMm(dropXMm - 45, 1),
      roundMm(dropYMm - 45, 1),
    );
    if (created) {
      const imgSlot = created.slots.find((s) => s.type === 'image');
      if (imgSlot) {
        updateModuleSlot(created.id, imgSlot.id, { assetId: asset.id });
        setActiveSlotId(imgSlot.id);
      }
      selectModules([created.id]);
    }
  };

  const marginPx = mmToStagePx(board.safeMarginMm);
  const bleedPx = mmToStagePx(board.bleedMm);
  const contextMod = contextMenu
    ? board.modules.find((m) => m.id === contextMenu.moduleId)
    : undefined;

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[var(--surface-sunken)]">
      {/* Reference-style top canvas heading bar */}
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--border-default)] bg-[var(--surface-page)] px-3.5 text-xs">
        <div className="flex items-center gap-2 font-semibold text-[var(--text-secondary)]">
          <Scan className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span>展板画布</span>
        </div>
        <div className="flex items-center gap-2.5 text-[12px] text-[var(--text-muted)] studio-tabular">
          {cursorMm && (
            <>
              <span>
                光标 {cursorMm.x}, {cursorMm.y} mm
              </span>
              <span className="h-1 w-1 rounded-full bg-[var(--text-muted)]" />
            </>
          )}
          <span>
            {roundMm(board.widthMm)} × {roundMm(board.heightMm)} mm
          </span>
          <span className="h-1 w-1 rounded-full bg-[var(--text-muted)]" />
          <span>{board.dpi} DPI</span>
          {board.bleedMm > 0 && (
            <>
              <span className="h-1 w-1 rounded-full bg-[var(--text-muted)]" />
              <span className="text-[var(--accent)]">出血 +{board.bleedMm}mm</span>
            </>
          )}
        </div>
      </div>

      {/* Canvas Viewport with Dotted Drafting Mat & Rulers */}
      <div
        ref={(el) => {
          setDropRef(el);
          canvasWrapperRef.current = el;
        }}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) e.preventDefault();
        }}
        onDrop={handleNativeFileDrop}
        tabIndex={0}
        aria-label="展板画布操作区"
        onMouseLeave={() => {
          setCursorMm(null);
          marqueeStartRef.current = null;
          setMarquee(null);
        }}
        className={`canvas-drafting-mat relative min-h-0 flex-1 overflow-hidden select-none outline-none ${
          panModeActive ? 'cursor-grab active:cursor-grabbing' : zoomToolActive ? 'cursor-zoom-in' : 'cursor-default'
        } ${isOver ? 'ring-2 ring-inset ring-[var(--accent)]/60' : ''}`}
      >
        {showRulers && (
          <BoardRulers
            zoom={zoom}
            panX={panX}
            panY={panY}
            width={viewport.width}
            height={viewport.height}
            cursorMm={cursorMm}
          />
        )}

        {/* Paper title pill positioned cleanly ABOVE paper edge */}
        <div
          className="pointer-events-none absolute z-10 flex items-center gap-1.5 text-[12px] font-semibold text-[var(--text-secondary)]"
          style={{
            left: Math.max(32, panX),
            top: Math.max(22, panY - 21),
          }}
        >
          <span className="h-1.5 w-1.5 rounded-[4px] bg-[var(--success)]" />
          <span className="truncate max-w-[280px]">{board.title}</span>
          {panModeActive && (
            <span className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[12px] text-[var(--accent-text)]">
              抓手平移中
            </span>
          )}
        </div>

        <Stage
          ref={stageRef}
          width={viewport.width}
          height={viewport.height}
          scaleX={zoom}
          scaleY={zoom}
          x={panX}
          y={panY}
          draggable={panModeActive}
          onDragMove={syncStagePan}
          onDragEnd={syncStagePan}
          onWheel={handleWheel}
          onMouseDown={handleStageMouseDown}
          onMouseMove={handleStageMouseMove}
          onMouseUp={handleStageMouseUp}
          onTap={() => {
            const pointer = stageRef.current?.getPointerPosition();
            if (!zoomToolActive || !pointer) return;
            const view = useEditorStore.getState();
            setCanvasView(zoomCanvasAt(view, view.zoom * 1.35, pointer));
          }}
        >
          <Layer>
            {/* Optional Print Bleed Outer Sheet */}
            {board.bleedMm > 0 && (
              <Rect
                listening={false}
                x={-bleedPx}
                y={-bleedPx}
                width={boardWpx + bleedPx * 2}
                height={boardHpx + bleedPx * 2}
                fill={board.backgroundColor}
                stroke="#C6463C"
                strokeOpacity={0.4}
                strokeWidth={0.8 / Math.max(zoom, 0.3)}
                dash={[4 / Math.max(zoom, 0.3), 3 / Math.max(zoom, 0.3)]}
              />
            )}

            {/* Main Trim Paper */}
            <Rect
              name="board-paper-bg"
              x={0}
              y={0}
              width={boardWpx}
              height={boardHpx}
              fill={board.backgroundColor}
              shadowColor={CANVAS_UI_COLORS.ink}
              shadowBlur={24}
              shadowOpacity={0.14}
              shadowOffsetY={6}
            />

            {/* Decorative styles */}
            {board.decorativeStyle === 'guochao-frame' && (
              <Rect
                listening={false}
                x={marginPx * 0.5}
                y={marginPx * 0.5}
                width={boardWpx - marginPx}
                height={boardHpx - marginPx}
                stroke={theme.accentColor}
                strokeWidth={1.2}
                opacity={0.45}
              />
            )}

            {board.decorativeStyle === 'corner-ticks' && (
              <Group listening={false} opacity={0.55}>
                {[
                  [marginPx, marginPx, marginPx + 14, marginPx, marginPx, marginPx + 14],
                  [boardWpx - marginPx, marginPx, boardWpx - marginPx - 14, marginPx, boardWpx - marginPx, marginPx + 14],
                  [marginPx, boardHpx - marginPx, marginPx + 14, boardHpx - marginPx, marginPx, boardHpx - marginPx - 14],
                  [boardWpx - marginPx, boardHpx - marginPx, boardWpx - marginPx - 14, boardHpx - marginPx, boardWpx - marginPx, boardHpx - marginPx - 14],
                ].map((pts, i) => (
                  <Group key={i}>
                    <Line points={[pts[0], pts[1], pts[2], pts[3]]} stroke={theme.primaryColor} strokeWidth={1.2} />
                    <Line points={[pts[0], pts[1], pts[4], pts[5]]} stroke={theme.primaryColor} strokeWidth={1.2} />
                  </Group>
                ))}
              </Group>
            )}

            {/* Tech-grid persistent background */}
            {board.decorativeStyle === 'tech-grid' && (
              <Group listening={false}>
                {Array.from(
                  { length: Math.floor(board.widthMm / 20) },
                  (_, i) => {
                    const px = mmToStagePx((i + 1) * 20);
                    return (
                      <Line
                        key={`tx-${i}`}
                        points={[px, 0, px, boardHpx]}
                        stroke="rgba(53,109,158,0.12)"
                        strokeWidth={0.6}
                      />
                    );
                  },
                )}
                {Array.from(
                  { length: Math.floor(board.heightMm / 20) },
                  (_, i) => {
                    const py = mmToStagePx((i + 1) * 20);
                    return (
                      <Line
                        key={`ty-${i}`}
                        points={[0, py, boardWpx, py]}
                        stroke="rgba(53,109,158,0.12)"
                        strokeWidth={0.6}
                      />
                    );
                  },
                )}
              </Group>
            )}

            {/* Interactive Grid lines */}
            {gridLines.map((line, i) => (
              <Line
                key={i}
                listening={false}
                points={line.points}
                stroke={
                  line.major ? 'rgba(92,121,109,0.19)' : 'rgba(92,121,109,0.08)'
                }
                strokeWidth={0.6 / Math.max(zoom, 0.3)}
              />
            ))}

            {/* Safe Margin */}
            {board.showSafeMargin && board.safeMarginMm > 0 && (
              <Rect
                listening={false}
                x={marginPx}
                y={marginPx}
                width={Math.max(10, boardWpx - marginPx * 2)}
                height={Math.max(10, boardHpx - marginPx * 2)}
                stroke={CANVAS_UI_COLORS.muted}
                strokeOpacity={0.48}
                strokeWidth={1 / Math.max(zoom, 0.3)}
                dash={[5 / Math.max(zoom, 0.3), 4 / Math.max(zoom, 0.3)]}
              />
            )}

            {/* Print Crop Marks Preview */}
            {board.showCropMarks && board.bleedMm > 0 && (
              <Group listening={false}>
                {[
                  [0, -bleedPx, 0, -bleedPx * 0.2],
                  [-bleedPx, 0, -bleedPx * 0.2, 0],
                  [boardWpx, -bleedPx, boardWpx, -bleedPx * 0.2],
                  [boardWpx + bleedPx, 0, boardWpx + bleedPx * 0.2, 0],
                  [0, boardHpx + bleedPx, 0, boardHpx + bleedPx * 0.2],
                  [-bleedPx, boardHpx, -bleedPx * 0.2, boardHpx],
                  [boardWpx, boardHpx + bleedPx, boardWpx, boardHpx + bleedPx * 0.2],
                  [boardWpx + bleedPx, boardHpx, boardWpx + bleedPx * 0.2, boardHpx],
                ].map((pts, idx) => (
                  <Line
                    key={idx}
                    points={pts}
                    stroke={CANVAS_UI_COLORS.ink}
                    strokeWidth={0.8 / Math.max(zoom, 0.3)}
                  />
                ))}
              </Group>
            )}

            {/* Board Header */}
            {board.showBoardHeader && (
              <Group listening={false}>
                <Text
                  x={marginPx + mmToStagePx(1.5)}
                  y={marginPx + mmToStagePx(1.8)}
                  width={boardWpx - marginPx * 2 - mmToStagePx(3)}
                  text={board.headerTitle}
                  fontSize={ptToStagePx(13)}
                  fontStyle="bold"
                  fontFamily={getFontStack(theme.titleFont)}
                  fill={theme.primaryColor}
                />
                <Text
                  x={marginPx + mmToStagePx(1.5)}
                  y={marginPx + mmToStagePx(8.2)}
                  width={boardWpx - marginPx * 2 - mmToStagePx(3)}
                  text={board.headerSubtitle}
                  fontSize={ptToStagePx(7.5)}
                  fontFamily={getFontStack(theme.bodyFont)}
                  fill={theme.mutedTextColor}
                  letterSpacing={1.2}
                />
                {board.decorativeStyle === 'editorial-lines' && (
                  <Line
                    points={[
                      marginPx + mmToStagePx(1.5),
                      marginPx + mmToStagePx(15.5),
                      boardWpx - marginPx - mmToStagePx(1.5),
                      marginPx + mmToStagePx(15.5),
                    ]}
                    stroke={theme.borderColor}
                    strokeWidth={1}
                  />
                )}
              </Group>
            )}
          </Layer>

          {/* Modules & Transformer Layer */}
          <Layer listening={!panModeActive && !zoomToolActive}>
            {sortedModules.map((mod) => (
              <ModuleNode
                key={mod.id}
                module={mod}
                assets={assets}
                isSelected={selectedModuleIds.includes(mod.id)}
                isAlignmentKey={typeof alignmentTarget === 'object' && alignmentTarget?.keyObjectId === mod.id && selectedModuleIds.includes(mod.id)}
                activeSlotId={activeSlotId}
                registerNode={registerNode}
                onSelect={(e) => handleModuleSelect(mod, e)}
                onSlotActivate={(slotId) => setActiveSlotId(slotId)}
                onDragStart={(e) => handleDragStart(mod, e)}
                onDragMove={(e) => handleDragMove(mod, e)}
                onDragEnd={(e) => handleDragEnd(mod, e)}
                onTransform={(e) => handleTransform(mod, e)}
                onTransformEnd={(e) => handleTransformEnd(mod, e)}
                onDoubleClickText={onDoubleClickTextSlot}
                onDoubleClickEmptyImage={onDoubleClickEmptyImageSlot}
                onContextMenu={(moduleId, clientX, clientY) =>
                  setContextMenu({ moduleId, x: clientX, y: clientY })
                }
              />
            ))}

            <Transformer
              ref={transformerRef}
              rotateEnabled
              keepRatio={false}
              borderStroke="#C85F34"
              borderStrokeWidth={1.3}
              anchorFill="#FFFFFF"
              anchorStroke="#C85F34"
              anchorSize={8}
              anchorCornerRadius={2}
              boundBoxFunc={(oldBox, newBox) => {
                const minPx = mmToStagePx(12) * zoom;
                if (
                  Math.abs(newBox.width) < minPx ||
                  Math.abs(newBox.height) < minPx
                ) {
                  return oldBox;
                }
                return newBox;
              }}
            />

          </Layer>

          <Layer listening={false}>
            {marquee && (
              <Rect
                listening={false}
                x={marquee.x}
                y={marquee.y}
                width={marquee.width}
                height={marquee.height}
                fill="rgba(200,95,52,0.08)"
                stroke="#C85F34"
                strokeWidth={1 / Math.max(zoom, 0.3)}
                dash={[4 / Math.max(zoom, 0.3), 3 / Math.max(zoom, 0.3)]}
              />
            )}
          </Layer>

          <SnapGuidesLayer
            guides={snapGuides}
            spacingGuides={spacingGuides}
            zoom={zoom}
          />
        </Stage>

        {/* Live Coordinate / Dimension HUD while dragging or resizing */}
        {liveHud && (
          <div className="pointer-events-none absolute bottom-3 left-8 z-20 rounded-[4px] bg-[var(--text-primary)]/90 px-2.5 py-1 text-[12px] font-medium text-white studio-tabular shadow-sm">
            {liveHud}
          </div>
        )}

        {/* Zoom readout pill */}
        <div className="pointer-events-none absolute bottom-3 right-3 z-10 rounded-[4px] border border-[var(--border-default)] bg-[var(--surface-raised)] px-2 py-0.5 text-[12px] text-[var(--text-secondary)] studio-tabular shadow-xs">
          {Math.round(zoom * 100)}%
        </div>
      </div>

      {/* Right-Click Context Menu */}
      {contextMenu && contextMod && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed z-50 w-48 rounded-[6px] border border-[var(--border-default)] bg-[var(--surface-raised)] p-1 text-xs text-[var(--text-primary)] shadow-lg"
          style={{
            left: Math.min(window.innerWidth - 205, contextMenu.x),
            top: Math.min(window.innerHeight - 310, contextMenu.y),
          }}
        >
          <button
            type="button"
            className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-[var(--surface-sunken)]"
            onClick={() => {
              reorderZIndex([contextMod.id], 'front');
              setContextMenu(null);
            }}
          >
            <ArrowUpToLine className="h-3.5 w-3.5" /> 置于顶层
          </button>
          <button
            type="button"
            className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-[var(--surface-sunken)]"
            onClick={() => {
              reorderZIndex([contextMod.id], 'forward');
              setContextMenu(null);
            }}
          >
            <ArrowUp className="h-3.5 w-3.5" /> 上移一层
          </button>
          <button
            type="button"
            className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-[var(--surface-sunken)]"
            onClick={() => {
              reorderZIndex([contextMod.id], 'backward');
              setContextMenu(null);
            }}
          >
            <ArrowDown className="h-3.5 w-3.5" /> 下移一层
          </button>
          <button
            type="button"
            className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-[var(--surface-sunken)]"
            onClick={() => {
              reorderZIndex([contextMod.id], 'back');
              setContextMenu(null);
            }}
          >
            <ArrowDownToLine className="h-3.5 w-3.5" /> 置于底层
          </button>

          <div className="my-1 h-px bg-[var(--border-default)]" />

          <button
            type="button"
            className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-[var(--surface-sunken)]"
            onClick={() => {
              toggleLockModules([contextMod.id]);
              setContextMenu(null);
            }}
          >
            <Lock className="h-3.5 w-3.5" />
            {contextMod.locked ? '解锁模块' : '锁定模块'}
          </button>

          {selectedModuleIds.length >= 2 && (
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-[var(--surface-sunken)]"
              onClick={() => {
                groupModules(selectedModuleIds);
                setContextMenu(null);
              }}
            >
              <GroupIcon className="h-3.5 w-3.5" /> 编组所选
            </button>
          )}
          {contextMod.groupId && (
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-[var(--surface-sunken)]"
              onClick={() => {
                ungroupModules([contextMod.id]);
                setContextMenu(null);
              }}
            >
              <Ungroup className="h-3.5 w-3.5" /> 解除编组
            </button>
          )}

          <div className="my-1 h-px bg-[var(--border-default)]" />

          <button
            type="button"
            className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-[var(--surface-sunken)]"
            onClick={() => {
              setStyleClipboard(structuredClone(contextMod.style));
              setContextMenu(null);
            }}
          >
            <Paintbrush className="h-3.5 w-3.5" /> 复制模块样式
          </button>
          {styleClipboard && !contextMod.locked && (
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-[var(--surface-sunken)]"
              onClick={() => {
                updateModule(contextMod.id, { style: structuredClone(styleClipboard) });
                setContextMenu(null);
              }}
            >
              <ClipboardPaste className="h-3.5 w-3.5" /> 粘贴模块样式
            </button>
          )}
          {contextMod.slots.some((s) => s.type === 'image') && !contextMod.locked && (
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-[var(--surface-sunken)]"
              onClick={() => {
                updateModule(contextMod.id, {
                  slots: contextMod.slots.map((s) =>
                    s.type === 'image'
                      ? {
                          ...s,
                          scale: 1,
                          offsetX: 0,
                          offsetY: 0,
                          cropX: 0,
                          cropY: 0,
                          cropWidth: 1,
                          cropHeight: 1,
                        }
                      : s,
                  ),
                });
                setContextMenu(null);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" /> 重置图片裁剪与比例
            </button>
          )}

          <div className="my-1 h-px bg-[var(--border-default)]" />

          <button
            type="button"
            className="flex w-full items-center gap-2 rounded px-2 py-1.5 hover:bg-[var(--surface-sunken)]"
            onClick={() => {
              const ids = duplicateModules([contextMod.id]);
              if (ids.length > 0) selectModules(ids);
              setContextMenu(null);
            }}
          >
            <Copy className="h-3.5 w-3.5" /> 复制模块
          </button>
          <button
            type="button"
            disabled={contextMod.locked}
            className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-[var(--danger)] hover:bg-[var(--danger-soft)] disabled:opacity-40"
            onClick={() => {
              deleteModules([contextMod.id]);
              clearSelection();
              setContextMenu(null);
            }}
          >
            <Trash2 className="h-3.5 w-3.5" /> 删除模块
          </button>
        </div>
      )}
    </div>
  );
}
