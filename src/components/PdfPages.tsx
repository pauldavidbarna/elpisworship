import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

// Renders every page of a PDF as a canvas sized to fit the viewer: a whole page fits the
// screen on desktop (no zoomed-in sheet), and pages fill the width on phones. Browser PDF
// viewers ignore fit hints inconsistently (Chrome zooms FitH to full width, iOS Safari
// shows native size), so we draw the pages ourselves everywhere.
const PdfPages = ({ url, title }: { url: string; title: string }) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.floor(entry.contentRect.width);
      const height = Math.floor(entry.contentRect.height);
      // Ignore tiny changes (e.g. the iOS toolbar collapsing) to avoid needless re-renders.
      setSize((prev) => (Math.abs(prev.width - width) > 8 || Math.abs(prev.height - height) > 8 ? { width, height } : prev));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    const { width, height } = size;
    if (!el || !width || !height) return;
    let cancelled = false;
    let destroy: (() => void) | undefined;

    (async () => {
      try {
        const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
        pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
        const task = pdfjs.getDocument({ url });
        destroy = () => task.destroy();
        const doc = await task.promise;
        if (cancelled) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 3);
        for (let n = 1; n <= doc.numPages; n++) {
          const page = await doc.getPage(n);
          if (cancelled) return;
          const base = page.getViewport({ scale: 1 });
          // Whole page on screen: the narrower of "fill the width" and "fill the height".
          const gutter = width >= 640 ? 32 : 0;
          const cssWidth = Math.floor(Math.min(width - gutter, (height - gutter) * (base.width / base.height)));
          const viewport = page.getViewport({ scale: (cssWidth / base.width) * dpr });
          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          canvas.style.width = `${cssWidth}px`;
          canvas.style.maxWidth = '100%';
          canvas.style.display = 'block';
          canvas.style.margin = '0 auto';
          canvas.style.background = '#fff';
          canvas.setAttribute('aria-label', `${title} — ${n}/${doc.numPages}`);
          await page.render({ canvas, viewport }).promise;
          if (cancelled) return;
          // Show the first page as soon as it's ready instead of waiting for all of them.
          if (n === 1) {
            el.replaceChildren(canvas);
            setStatus('ready');
          } else {
            el.appendChild(canvas);
          }
        }
      } catch (e) {
        if (!cancelled) {
          console.error(e);
          setStatus('error');
        }
      }
    })();

    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [url, size, title]);

  return (
    <div ref={scrollRef} className="h-full overflow-y-auto overscroll-contain bg-neutral-800" data-lenis-prevent>
      {status === 'loading' && (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-white/60" />
        </div>
      )}
      {status === 'error' && (
        <p className="text-center text-white/70 py-16 px-4">
          <a href={url} target="_blank" rel="noopener noreferrer" className="underline">{title}.pdf</a>
        </p>
      )}
      <div ref={containerRef} className="space-y-4 sm:py-4" />
    </div>
  );
};

export default PdfPages;
