import { useEffect, useState } from 'react';

const imageCache = new Map<string, HTMLImageElement>();

export function useKonvaImage(url?: string): HTMLImageElement | undefined {
  const [loadedMap, setLoadedMap] = useState<{
    url: string;
    image: HTMLImageElement;
  } | null>(null);

  const cached = url ? imageCache.get(url) : undefined;

  useEffect(() => {
    if (!url) return;
    const hit = imageCache.get(url);
    if (hit && hit.complete) return;

    let cancelled = false;
    const img = new window.Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      imageCache.set(url, img);
      if (!cancelled) {
        setLoadedMap({ url, image: img });
      }
    };
    img.src = url;

    return () => {
      cancelled = true;
    };
  }, [url]);

  if (!url) return undefined;
  if (cached && cached.complete) return cached;
  if (loadedMap && loadedMap.url === url) return loadedMap.image;
  return undefined;
}
