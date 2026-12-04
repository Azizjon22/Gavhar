import type { ReactNode } from 'react';
import { useId } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type { Localized } from '../api/website.api';

/** Ikki tilli maydon: o'zbekcha (asosiy) va ruscha (bo'sh bo'lsa saytda o'zbekchasi chiqadi). */
export function LocalizedField({
  label,
  hint,
  value,
  onChange,
  multiline = false,
  rows = 3,
  maxLength,
}: {
  label: string;
  hint?: string;
  value: Localized;
  onChange: (value: Localized) => void;
  multiline?: boolean;
  rows?: number;
  maxLength: number;
}) {
  const id = useId();
  return (
    <div className="grid gap-2">
      <Label htmlFor={`${id}-uz`}>{label}</Label>
      <div className="grid gap-2 md:grid-cols-2">
        {(['uz', 'ru'] as const).map((lang) => {
          const props = {
            id: `${id}-${lang}`,
            value: value[lang],
            maxLength,
            'aria-label': `${label} (${lang.toUpperCase()})`,
          };
          return (
            <div key={lang} className="relative">
              <span className="pointer-events-none absolute top-2.5 right-2.5 z-10 rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                {lang}
              </span>
              {multiline ? (
                <Textarea
                  {...props}
                  rows={rows}
                  className="pr-11"
                  onChange={(event) => onChange({ ...value, [lang]: event.target.value })}
                />
              ) : (
                <Input
                  {...props}
                  className="pr-11"
                  onChange={(event) => onChange({ ...value, [lang]: event.target.value })}
                />
              )}
            </div>
          );
        })}
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function TextField({
  label,
  hint,
  value,
  onChange,
  placeholder,
  maxLength = 500,
  type = 'text',
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  type?: string;
}) {
  const id = useId();
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Yoqish/o'chirish qatori: sarlavha, izoh va belgi. */
export function ToggleRow({
  title,
  description,
  checked,
  onChange,
  disabled,
}: {
  title: string;
  description: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors hover:bg-muted/40',
        checked && 'border-primary/40 bg-primary/5',
        disabled && 'cursor-not-allowed opacity-50',
      )}
    >
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(value) => onChange(value === true)}
        className="mt-0.5"
      />
      <span className="grid gap-1">
        <span className="text-sm font-semibold">{title}</span>
        <span className="text-xs leading-relaxed text-muted-foreground">{description}</span>
      </span>
    </label>
  );
}

/** Tab ichidagi bo'lim sarlavhasi. */
export function SectionTitle({ title, description }: { title: string; description?: string }) {
  return (
    <div className="grid gap-1">
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {description && <p className="text-sm text-muted-foreground">{description}</p>}
    </div>
  );
}
