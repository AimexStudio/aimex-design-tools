import type { Timestamp } from 'firebase/firestore';

export type HotspotType = 'link' | 'page' | 'popup';

/** A clickable area on a page. Position and size are % of the page, so they hold at any size. */
export interface Hotspot {
  id: string;
  type: HotspotType;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  /** type "link": the URL to open. */
  href?: string;
  /** type "page": 1-based page number to jump to. */
  page?: number;
}

export interface FlipbookPage {
  src: string;
  thumb: string;
  path: string;
  thumbPath: string;
  /** Page text from the PDF, used as a hidden text layer for search engines and screen readers. */
  text: string;
  hotspots: Hotspot[];
}

export type FlipbookStatus = 'live' | 'unpublished';

export interface Flipbook {
  id: string;
  title: string;
  client: string;
  status: FlipbookStatus;
  pageCount: number;
  pageWidth: number;
  pageHeight: number;
  accent: string;
  stage: string;
  allowDownload: boolean;
  /** GHL (or any) form embed URL shown when a "Form popup" area is clicked. */
  popupUrl: string;
  pdfName: string;
  pdfBytes: number;
  pdfPath: string;
  pdfUrl: string;
  pages: FlipbookPage[];
  createdBy: { uid: string; name: string; email: string };
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

/** What the public viewer reads (Storage: flipbooks/{id}/book.json). Nothing private goes here. */
export interface PublicManifest {
  v: 1;
  id: string;
  status: FlipbookStatus;
  title?: string;
  pageWidth?: number;
  pageHeight?: number;
  accent?: string;
  stage?: string;
  download?: string;
  popupUrl?: string;
  pages?: { src: string; thumb: string; text: string; hotspots: Omit<Hotspot, 'id'>[] }[];
}

export const LIMITS = {
  maxPdfBytes: 100 * 1024 * 1024,
  maxPages: 200,
  pageWidthPx: 1600,
  thumbWidthPx: 240,
  maxTextPerPage: 2500,
} as const;

export const DEFAULTS = {
  accent: '#3d5afe',
  stage: '#ece9e3',
} as const;
