'use client';

import { useEffect } from 'react';

const MESSAGE = 'Perubahan belum disimpan. Tetap tinggalkan?';

/** Bertanya dulu saat pengguna membuka tautan lain atau menutup tab. */
export function useUnsavedWarning(isDirty: boolean) {
  useEffect(() => {
    if (!isDirty) {
      return;
    }

    function handleClick(event: MouseEvent) {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      const opensElsewhere = event.ctrlKey || event.metaKey || event.shiftKey;
      if (link && !opensElsewhere && !window.confirm(MESSAGE)) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    function handleUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }

    // Tahap capture berjalan sebelum Next.js sempat berpindah halaman.
    document.addEventListener('click', handleClick, { capture: true });
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      document.removeEventListener('click', handleClick, { capture: true });
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, [isDirty]);
}
