import * as React from 'react';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useEditorStore } from '@/store/editorStore';
import {
  FONT_GROUP_LABELS,
  FONT_REGISTRY,
  getFontDefinition,
  getFontStack,
  isSystemFontAvailable,
  loadFont,
  type FontDefinition,
  type FontGroup,
} from '@/services/fonts';

const GROUP_ORDER: FontGroup[] = [
  'cjk-sans',
  'cjk-serif',
  'cjk-display',
  'latin-sans',
  'latin-serif',
  'latin-mono',
  'system',
];

export interface FontSelectProps {
  value: string;
  onChange: (family: string) => void;
  /** Text used to preload the right subsets and to render the preview. */
  sampleText?: string;
  weight?: string;
  className?: string;
  ariaLabel?: string;
}

function groupFonts(): Array<{ group: FontGroup; fonts: FontDefinition[] }> {
  return GROUP_ORDER.map((group) => ({
    group,
    fonts: FONT_REGISTRY.filter((f) => f.group === group),
  })).filter((entry) => entry.fonts.length > 0);
}

const GROUPED_FONTS = groupFonts();

/**
 * Font picker with bundled families, live previews and availability hints.
 *
 * Bundled fonts are loaded only when the dropdown opens, and sequentially, so
 * opening the picker never blocks on ~7 MB of CJK subsets at once.
 */
export function FontSelect({
  value,
  onChange,
  sampleText,
  weight = '400',
  className,
  ariaLabel,
}: FontSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [loadedFamilies, setLoadedFamilies] = React.useState<Set<string>>(
    () => new Set(),
  );
  const bumpFontEpoch = useEditorStore((s) => s.bumpFontEpoch);

  const current = getFontDefinition(value);

  // Warm the selected font so the trigger label renders in the real face.
  React.useEffect(() => {
    if (!current || current.kind !== 'builtin') return;
    let cancelled = false;
    void loadFont({ family: current.family, text: sampleText, weight }).then((ok) => {
      if (cancelled || !ok) return;
      setLoadedFamilies((prev) => new Set(prev).add(current.family));
      bumpFontEpoch();
    });
    return () => {
      cancelled = true;
    };
  }, [current, sampleText, weight, bumpFontEpoch]);

  // Load dropdown previews one family at a time when opened.
  React.useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const run = async () => {
      for (const def of FONT_REGISTRY) {
        if (cancelled) return;
        if (def.kind !== 'builtin') continue;
        const ok = await loadFont({ family: def.family, text: def.preview });
        if (cancelled) return;
        if (ok) {
          setLoadedFamilies((prev) => new Set(prev).add(def.family));
          bumpFontEpoch();
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [open, bumpFontEpoch]);

  const handleChange = (family: string) => {
    onChange(family);
    const def = getFontDefinition(family);
    if (def?.kind === 'builtin') {
      void loadFont({ family, text: sampleText, weight }).then((ok) => {
        if (!ok) return;
        setLoadedFamilies((prev) => new Set(prev).add(family));
        bumpFontEpoch();
      });
    } else {
      bumpFontEpoch();
    }
  };

  return (
    <Select
      value={value}
      open={open}
      onOpenChange={setOpen}
      onValueChange={handleChange}
    >
      <SelectTrigger className={className} aria-label={ariaLabel}>
        <SelectValue>
          <span style={{ fontFamily: getFontStack(value) }}>
            {current?.label ?? value}
          </span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent className="max-h-80 min-w-[15rem]">
        {GROUPED_FONTS.map(({ group, fonts }) => (
          <SelectGroup key={group}>
            <SelectLabel className="px-2 py-1 text-[12px] text-[var(--text-muted)]">
              {FONT_GROUP_LABELS[group]}
            </SelectLabel>
            {fonts.map((def) => {
              const unavailable =
                def.kind === 'system' && !isSystemFontAvailable(def.family);
              const ready = def.kind === 'builtin' && loadedFamilies.has(def.family);
              return (
                <SelectItem key={def.family} value={def.family} disabled={unavailable}>
                  <span className="flex w-full items-baseline justify-between gap-3">
                    <span
                      className="truncate text-[12px]"
                      style={{ fontFamily: getFontStack(def.family) }}
                    >
                      {def.preview}
                    </span>
                    <span className="shrink-0 text-[12px] text-[var(--text-muted)]">
                      {unavailable
                        ? '本机未安装'
                        : def.kind === 'builtin'
                          ? ready
                            ? def.label.split(' ')[0]
                            : '加载中…'
                          : def.label}
                    </span>
                  </span>
                </SelectItem>
              );
            })}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
