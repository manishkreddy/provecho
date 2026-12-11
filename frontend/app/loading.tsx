import { BrandMark } from '@/components/BrandMark';

/** Shown by Next.js while a page's code loads during navigation. */
export default function Loading() {
  return (
    <div className="flex-1 min-h-[60vh] flex flex-col items-center justify-center gap-4" role="status" aria-live="polite">
      <span className="loader-mark">
        <BrandMark size={48} />
      </span>
      <span className="loader-dots" aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
