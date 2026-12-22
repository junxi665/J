import { useEffect, useState } from 'react';

/**
 * Detects mobile/touch devices regardless of portrait or landscape orientation
 * so rotating a phone sideways ALWAYS preserves the mobile touch racing HUD.
 */
export function detectTouchMobile(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const noHover = window.matchMedia?.('(hover: none)').matches ?? false;
  const hasTouch = (navigator.maxTouchPoints ?? 0) > 0;
  const mobileAspectShortEdge = Math.min(w, h) <= 680;
  const narrowScreen = w < 768;
  return narrowScreen || ((coarse || noHover || hasTouch) && mobileAspectShortEdge);
}

export function useIsTouchMobile(): { isMobileTouch: boolean; isLandscape: boolean } {
  const [state, setState] = useState<{ isMobileTouch: boolean; isLandscape: boolean }>(() => ({
    isMobileTouch: detectTouchMobile(),
    isLandscape: typeof window !== 'undefined' ? window.innerWidth > window.innerHeight : false,
  }));

  useEffect(() => {
    const update = () => {
      setState({
        isMobileTouch: detectTouchMobile(),
        isLandscape: window.innerWidth > window.innerHeight,
      });
    };
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return state;
}
