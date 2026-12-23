import { useState, useRef, useEffect } from 'react';
import { Info } from 'lucide-react';

interface InfoTipProps {
  title?: string;
  text: string;
}

export function InfoTip({ title, text }: InfoTipProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  return (
    <span
      ref={ref}
      className="relative inline-flex items-center align-middle ml-1.5"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="inline-flex items-center justify-center w-4 h-4 rounded-full text-[#7B8798] hover:text-[#648DE5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#648DE5]"
        aria-label={title ? `Explain ${title}` : 'More information'}
      >
        <Info className="w-3.5 h-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-40 w-60 rounded-xl bg-white border border-[#E8EDF5] p-3 text-left text-xs font-normal leading-relaxed text-[#344256] shadow-lg"
        >
          {title && <span className="block font-semibold text-[#344256] mb-1">{title}</span>}
          <span className="text-[#627084]">{text}</span>
        </span>
      )}
    </span>
  );
}
