import { useState } from 'react';
import { CopyField } from '@/components/CopyField';
import { env } from '@/lib/env';
import { embedUrl } from './api';
import type { Flipbook } from './types';

type Kind = 'script' | 'iframe' | 'link';

export function embedSnippets(
  b: Pick<Flipbook, 'id' | 'title' | 'pageWidth' | 'pageHeight'>,
): Record<Kind, string> {
  const url = embedUrl(b.id);
  const safeTitle = b.title.replace(/"/g, '&quot;');
  // A two-page spread plus the toolbar.
  const ratio = `${b.pageWidth * 2} / ${Math.round(b.pageHeight * 1.2)}`;
  return {
    script: `<div data-aimex-flipbook="${b.id}"></div>\n<script src="${env.embedOrigin}/embed.js" async></script>`,
    iframe: `<iframe src="${url}" title="${safeTitle}" style="width:100%;aspect-ratio:${ratio};border:0" allow="fullscreen" loading="lazy"></iframe>`,
    link: url,
  };
}

const help: Record<Kind, string> = {
  script:
    'Best for GoHighLevel and most sites. Sizes itself to the page and sends page views and clicks to the site’s GA4, Tag Manager or Meta Pixel. In GHL, add a Custom JS/HTML element and paste this in.',
  iframe: 'For site builders that block scripts. Fixed proportions, no analytics forwarding.',
  link: 'A full-screen page for emails, WhatsApp or social posts.',
};

export function EmbedPanel({ book }: { book: Flipbook }) {
  const [kind, setKind] = useState<Kind>('script');
  const snippets = embedSnippets(book);
  const labels: Record<Kind, string> = { script: 'Embed code', iframe: 'Iframe', link: 'Link' };
  return (
    <section className="card" aria-labelledby="embed-title">
      <div className="card__head">
        <h2 className="card__title" id="embed-title">
          Embed on a website
        </h2>
      </div>
      <div className="card__body fb-stack">
        {book.status !== 'live' && (
          <p className="notice notice--warning">
            This flipbook is unpublished. Embeds show a “not available” message until you publish it again.
          </p>
        )}
        <div className="segmented" role="group" aria-label="Embed type">
          {(Object.keys(labels) as Kind[]).map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
              {labels[k]}
            </button>
          ))}
        </div>
        <CopyField value={snippets[kind]} label={labels[kind]} />
        <p className="field__hint">{help[kind]}</p>
      </div>
    </section>
  );
}
