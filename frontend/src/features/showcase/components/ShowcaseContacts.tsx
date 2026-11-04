import { Phone } from 'lucide-react';
import { useBrand } from '@/features/settings/api/brand.api';
import { formatPhone } from '@/lib/phone';
import { cn } from '@/lib/utils';

/** Taqdimot pastidagi qo'ng'iroq raqamlari — Profil → Brend'da o'zgartiriladi. */
export function ShowcaseContacts({ className }: { className?: string }) {
  const { phones } = useBrand();
  if (phones.length === 0) return null;
  return (
    <div className={cn('flex flex-wrap items-center justify-center gap-x-6 gap-y-2', className)}>
      {phones.map((phone) => (
        <a
          key={phone}
          href={`tel:${phone}`}
          className="inline-flex items-center gap-2 rounded-full text-base font-medium text-gold-light outline-none hover:text-white focus-visible:ring-[3px] focus-visible:ring-gold/50"
        >
          <Phone className="size-4" />
          <span className="tabular">{formatPhone(phone)}</span>
        </a>
      ))}
    </div>
  );
}
