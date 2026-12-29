import { Children, ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, Trash2, X } from 'lucide-react';

interface SelectOption {
  value: string;
  label: string;
}

interface SelectChangeEvent {
  target: { value: string };
}

interface SelectProps {
  value?: string;
  onChange?: (event: SelectChangeEvent) => void;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

export function Select({ value = '', onChange, disabled = false, className = '', children }: SelectProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; width: number; top?: number; bottom?: number; maxHeight: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const options = Children.toArray(children).flatMap((child) => {
    if (typeof child !== 'object' || child === null || !('props' in child)) return [];
    const props = child.props as { value?: string; children?: ReactNode };
    return [{ value: props.value ?? '', label: String(props.children ?? '') }];
  });
  const selected = options.find((option) => option.value === value);
  const selectedIndex = options.findIndex((option) => option.value === value);

  // The listbox is rendered in a portal so it is never clipped by a modal/card.
  function updatePosition() {
    const el = buttonRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const margin = 8;
    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const openUp = spaceBelow < Math.min(256, spaceAbove);
    setPos({
      left: rect.left,
      width: rect.width,
      ...(openUp ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
      maxHeight: Math.max(96, Math.min(256, openUp ? spaceAbove : spaceBelow)),
    });
  }

  useLayoutEffect(() => {
    if (open) updatePosition();
    else setPos(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const closeOnOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || listRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onViewportChange = () => updatePosition();
    document.addEventListener('mousedown', closeOnOutside);
    window.addEventListener('scroll', onViewportChange, true);
    window.addEventListener('resize', onViewportChange);
    return () => {
      document.removeEventListener('mousedown', closeOnOutside);
      window.removeEventListener('scroll', onViewportChange, true);
      window.removeEventListener('resize', onViewportChange);
    };
  }, [open]);

  function choose(option: SelectOption) {
    onChange?.({ target: { value: option.value } });
    setOpen(false);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (event.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setOpen((current) => !current);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      const nextIndex = Math.min(Math.max(selectedIndex + direction, 0), options.length - 1);
      const next = options[nextIndex];
      if (next) choose(next);
    }
  }

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={handleKeyDown}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border bg-white px-3 py-2 text-left text-sm transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:bg-slate-900 ${
          open
            ? 'border-indigo-500 ring-2 ring-indigo-500/20 dark:border-indigo-400'
            : 'border-slate-300 dark:border-slate-700'
        } ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:border-indigo-400 dark:hover:border-indigo-500'}`}
      >
        <span className={`truncate ${selected ? 'text-slate-800 dark:text-slate-200' : 'text-slate-400 dark:text-slate-500'}`}>
          {selected?.label ?? 'Selecione...'}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180 text-indigo-500' : ''}`} />
      </button>

      {open && !disabled && pos && createPortal(
        <div
          ref={listRef}
          role="listbox"
          style={{ position: 'fixed', left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxHeight }}
          className="z-[100] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10 dark:border-slate-700 dark:bg-slate-900 dark:shadow-black/30"
        >
          {options.map((option, index) => {
            const isSelected = option.value === value;
            const isPlaceholder = index === 0 && option.value === '';
            return (
              <button
                type="button"
                role="option"
                aria-selected={isSelected}
                key={`${option.value}-${index}`}
                onClick={() => choose(option)}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                  isSelected
                    ? 'bg-indigo-50 font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : isPlaceholder
                      ? 'text-slate-400 dark:text-slate-500'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-indigo-300'
                }`}
              >
                <span className="truncate">{option.label}</span>
                {isSelected && <Check className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />}
              </button>
            );
          })}
        </div>,
        document.body,
      )}
    </div>
  );
}

export type ModalTone = 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky' | 'violet';

const MODAL_TONES: Record<ModalTone, { chip: string }> = {
  indigo: { chip: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400' },
  emerald: { chip: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400' },
  amber: { chip: 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400' },
  rose: { chip: 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400' },
  sky: { chip: 'bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400' },
  violet: { chip: 'bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400' },
};

export function Modal({ open, onClose, title, description, icon, tone = 'indigo', wide = false, extraWide = false, children }: {
  open: boolean; onClose: () => void; title: string;
  description?: string; icon?: ReactNode; tone?: ModalTone; wide?: boolean; extraWide?: boolean; children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;
  const colors = MODAL_TONES[tone];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm animate-fade-in" onClick={onClose} />
      <div className={`card relative w-full ${extraWide ? 'max-w-4xl' : wide ? 'max-w-2xl' : 'max-w-lg'} max-h-[90vh] overflow-y-auto rounded-3xl shadow-2xl shadow-slate-950/30 ring-1 ring-slate-900/5 dark:ring-white/10 animate-modal-in !p-0`}>
        <div className="p-6">
          <div className="flex items-start justify-between gap-3 mb-5">
            <div className="flex items-start gap-3 min-w-0">
              {icon && (
                <span className={`p-2.5 rounded-2xl shrink-0 ${colors.chip}`}>
                  {icon}
                </span>
              )}
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 leading-tight">{title}</h3>
                {description && <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{description}</p>}
              </div>
            </div>
            <button
              onClick={onClose}
              aria-label="Fechar"
              className="group p-2 -mr-1 -mt-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors shrink-0"
            >
              <X className="w-4 h-4 transition-transform duration-200 group-hover:rotate-90" />
            </button>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

/** Personalized replacement for the browser's native confirm() on destructive actions. */
export function ConfirmModal({ open, title, message, confirmLabel = 'Excluir', onCancel, onConfirm }: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} description={message} tone="rose" icon={<Trash2 className="w-5 h-5" />}>
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onCancel} className="btn-secondary">Cancelar</button>
        <button type="button" onClick={onConfirm} className="btn-danger">
          <Trash2 className="w-4 h-4" /> {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function ProgressBar({ pct, color = '#6366f1', className = '' }: { pct: number; color?: string; className?: string }) {
  return (
    <div className={`h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden ${className}`}>
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${Math.min(100, Math.max(0, pct))}%`, backgroundColor: color }}
      />
    </div>
  );
}

export function EmptyState({ icon, title, description }: { icon: ReactNode; title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 mb-3">{icon}</div>
      <p className="font-medium text-slate-600 dark:text-slate-300">{title}</p>
      <p className="text-sm text-slate-400 dark:text-slate-500 mt-1 max-w-sm">{description}</p>
    </div>
  );
}

export function StatCard({ icon, label, value, sub, accent = 'indigo' }: {
  icon: ReactNode; label: string; value: string; sub?: string; accent?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky';
}) {
  const accents: Record<string, string> = {
    indigo: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400',
    emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400',
    amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400',
    rose: 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400',
    sky: 'bg-sky-50 text-sky-600 dark:bg-sky-950/50 dark:text-sky-400',
  };
  return (
    <div className="card p-5 flex items-start gap-4">
      <div className={`p-2.5 rounded-xl ${accents[accent]}`}>{icon}</div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
        <p className="text-2xl font-bold text-slate-800 dark:text-slate-100 mt-0.5">{value}</p>
        {sub && <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}
