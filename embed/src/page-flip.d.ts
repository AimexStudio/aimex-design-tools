// page-flip 2.0.7 ships no type definitions. Only the parts the viewer uses.
declare module 'page-flip/dist/js/page-flip.module.js' {
  export interface FlipSetting {
    width: number;
    height: number;
    size?: 'fixed' | 'stretch';
    minWidth?: number;
    maxWidth?: number;
    minHeight?: number;
    maxHeight?: number;
    showCover?: boolean;
    usePortrait?: boolean;
    mobileScrollSupport?: boolean;
    maxShadowOpacity?: number;
    flippingTime?: number;
    drawShadow?: boolean;
    clickEventForward?: boolean;
  }
  export class PageFlip {
    constructor(el: HTMLElement, setting: FlipSetting);
    loadFromHTML(items: NodeListOf<HTMLElement> | HTMLElement[]): void;
    on(
      event: 'flip' | 'changeOrientation' | 'changeState' | 'init',
      cb: (e: { data: unknown }) => void,
    ): this;
    flipNext(corner?: 'top' | 'bottom'): void;
    flipPrev(corner?: 'top' | 'bottom'): void;
    flip(page: number, corner?: 'top' | 'bottom'): void;
    turnToPage(page: number): void;
    getCurrentPageIndex(): number;
    getPageCount(): number;
    getOrientation(): 'portrait' | 'landscape';
    update(): void;
    destroy(): void;
  }
}
