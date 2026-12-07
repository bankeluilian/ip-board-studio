import type { ModuleDefinition, ModuleInstance, ModuleSlot } from '@/schemas/module';
import type { Theme } from '@/schemas/project';
import { createId } from '@/utils/id';
import { BRANDING_MODULES } from './branding';
import { CHARACTER_MODULES } from './character';
import { CUSTOM_MODULES } from './custom';
import { EXPRESSION_MODULES } from './expression';
import { MERCHANDISE_MODULES } from './merchandise';
import { NARRATIVE_MODULES } from './narrative';
import { PROFILE_MODULES } from './profile';
import { VISUAL_MODULES } from './visual';

export { MODULE_CATEGORIES, type ModuleCategoryMeta } from './categories';

export const MODULE_CATALOG: ModuleDefinition[] = [
  ...CHARACTER_MODULES,
  ...PROFILE_MODULES,
  ...VISUAL_MODULES,
  ...EXPRESSION_MODULES,
  ...NARRATIVE_MODULES,
  ...MERCHANDISE_MODULES,
  ...BRANDING_MODULES,
  ...CUSTOM_MODULES,
];

export const MODULE_DEFINITION_MAP = new Map<string, ModuleDefinition>(
  MODULE_CATALOG.map((item) => [item.id, item]),
);

export function getModuleDefinition(definitionId: string): ModuleDefinition | undefined {
  return MODULE_DEFINITION_MAP.get(definitionId);
}

export function instantiateModule(
  def: ModuleDefinition,
  xMm: number,
  yMm: number,
  theme: Theme,
  zIndex = 0,
  overrides: Partial<ModuleInstance> = {},
): ModuleInstance {
  const slots: ModuleSlot[] = def.slots.map((slot) => {
    const id = createId('slot');
    if (slot.type === 'text') {
      return {
        ...slot,
        id,
        fontFamily: slot.fontFamily || theme.bodyFont,
        color: slot.color === '#2B2D31' ? theme.textColor : slot.color,
      };
    }
    return { ...slot, id };
  });

  return {
    id: createId('mod'),
    definitionId: def.id,
    category: def.category,
    name: def.name,
    subtitle: def.englishName,
    xMm,
    yMm,
    widthMm: def.defaultWidthMm,
    heightMm: def.defaultHeightMm,
    rotation: 0,
    zIndex,
    locked: false,
    visible: true,
    importance: def.importance,
    internalLayout: def.internalLayout,
    internalPaddingMm: 4,
    internalGapMm: 3,
    showHeader: def.showHeader ?? true,
    showSlotLabels: def.showSlotLabels ?? true,
    slots,
    style: {
      backgroundColor: theme.surfaceColor,
      borderColor: theme.borderColor,
      borderWidthMm: theme.borderWidthMm,
      borderRadiusMm: theme.borderRadiusMm,
      shadowEnabled: false,
      shadowBlur: 6,
      shadowOpacity: 0.08,
      opacity: 1,
      titleColor: theme.primaryColor,
      titleFontFamily: theme.titleFont,
      titleFontSizePt: 10.5,
      accentColor: theme.accentColor,
      headerStyle: theme.titleStyle,
    },
    ...overrides,
  };
}
