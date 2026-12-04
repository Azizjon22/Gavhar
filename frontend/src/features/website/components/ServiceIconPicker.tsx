import {
  CakeSlice,
  Camera,
  Car,
  Flower2,
  Heart,
  Landmark,
  Lightbulb,
  type LucideIcon,
  Mic,
  Music,
  SquareParking,
  Star,
  UtensilsCrossed,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { SERVICE_ICONS, type ServiceIcon } from '../api/website.api';

/** Saytdagi bilan bir xil ikonkalar (website/src/components/icons.tsx). */
const SERVICE_ICON_COMPONENTS: Record<ServiceIcon, LucideIcon> = {
  hall: Landmark,
  dish: UtensilsCrossed,
  camera: Camera,
  music: Music,
  light: Lightbulb,
  flower: Flower2,
  car: Car,
  cake: CakeSlice,
  mic: Mic,
  ring: Heart,
  parking: SquareParking,
  star: Star,
};

export function ServiceIconPicker({
  value,
  onChange,
}: {
  value: ServiceIcon;
  onChange: (icon: ServiceIcon) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-2">
      <p className="text-sm font-medium">{t('website.features.icon')}</p>
      <div
        className="flex flex-wrap gap-1.5"
        role="radiogroup"
        aria-label={t('website.features.icon')}
      >
        {SERVICE_ICONS.map((icon) => {
          const Icon = SERVICE_ICON_COMPONENTS[icon];
          const active = icon === value;
          return (
            <button
              key={icon}
              type="button"
              role="radio"
              aria-checked={active}
              title={t(`website.features.icons.${icon}`)}
              aria-label={t(`website.features.icons.${icon}`)}
              onClick={() => onChange(icon)}
              className={cn(
                'grid size-10 place-items-center rounded-xl border transition-colors disabled:opacity-50',
                active
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground',
              )}
            >
              <Icon className="size-[18px]" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
