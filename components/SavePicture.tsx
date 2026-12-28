'use client';

import { useEffect, useState, type ComponentProps, type ComponentType } from 'react';

type Sheet = ComponentType<ComponentProps<typeof import('./SavePictureSheet').default>>;

/**
 * Keep the picture, fetched when it is first wanted. The sheet brings the
 * whole of the deep's drawing with it (lib/ocean/picture), and the log sheet
 * that offers it is on every screen, so a static import put that drawing in
 * every page's JavaScript.
 */
export const loadSavePicture = () => import('./SavePictureSheet');

export default function SavePicture(props: ComponentProps<Sheet>) {
  const [Loaded, setLoaded] = useState<Sheet | null>(null);
  // A load that failed (no network) is tried again on the next opening,
  // rather than thrown into the page's error screen.
  useEffect(() => {
    if (Loaded) return;
    let gone = false;
    loadSavePicture()
      .then((module) => {
        if (!gone) setLoaded(() => module.default);
      })
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [Loaded, props.open]);
  return Loaded ? <Loaded {...props} /> : null;
}
