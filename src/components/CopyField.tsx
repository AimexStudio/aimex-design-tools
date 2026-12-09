import { useState } from 'react';
import { Button } from './Button';
import { useToast } from './Toast';

export function CopyField({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const toast = useToast();
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast(`${label} copied`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast('Copy was blocked by the browser. Select the text and copy it manually.', 'error');
    }
  }
  return (
    <div className="copy">
      <pre className="copy__code" aria-label={label} tabIndex={0}>
        {value}
      </pre>
      <Button icon={copied ? 'check' : 'copy'} onClick={copy} aria-label={`Copy ${label.toLowerCase()}`}>
        {copied ? 'Copied' : 'Copy'}
      </Button>
    </div>
  );
}
