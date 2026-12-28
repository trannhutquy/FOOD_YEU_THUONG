import { useState } from 'react';
import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

const STAR_LABELS = ['Rất tệ', 'Chưa tốt', 'Bình thường', 'Hài lòng', 'Tuyệt vời'];

interface StarRatingInputProps {
  value: number;
  onChange: (rating: number) => void;
  label: string;
  disabled?: boolean;
}

export function StarRatingInput({ value, onChange, label, disabled = false }: StarRatingInputProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const active = hovered ?? value;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="radiogroup"
        aria-label={label}
        className="inline-flex items-center gap-1"
        onMouseLeave={() => setHovered(null)}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= active;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={value === star}
              aria-label={`${label}: ${star} sao`}
              disabled={disabled}
              onClick={() => onChange(star)}
              onMouseEnter={() => setHovered(star)}
              className={cn(
                'inline-flex size-8 cursor-pointer items-center justify-center rounded-md border border-transparent transition-transform outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
                filled ? 'text-brand-turmeric' : 'text-border-strong hover:text-brand-turmeric/70'
              )}
            >
              <Star className={cn('size-5 transition-transform', filled && 'fill-current scale-105')} />
            </button>
          );
        })}
      </div>
      {active >= 1 && active <= 5 && (
        <span className="text-meta font-medium text-muted-foreground">
          {active}/5 · {STAR_LABELS[active - 1]}
        </span>
      )}
    </div>
  );
}

interface StarDisplayProps {
  value: number;
  size?: 'sm' | 'md';
  showValue?: boolean;
}

export function StarDisplay({ value, size = 'sm', showValue = true }: StarDisplayProps) {
  const rounded = Math.round(value);
  return (
    <span className="inline-flex items-center gap-1">
      <span className="inline-flex items-center gap-0.5" aria-label={`${value} trên 5 sao`}>
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={cn(
              size === 'sm' ? 'size-3.5' : 'size-4',
              star <= rounded ? 'fill-brand-turmeric text-brand-turmeric' : 'text-border-strong'
            )}
          />
        ))}
      </span>
      {showValue && (
        <span className="text-meta font-semibold text-foreground">{value.toFixed(1)}</span>
      )}
    </span>
  );
}
