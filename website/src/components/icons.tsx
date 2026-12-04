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
import type { ServiceIcon } from '../api';

/** Admin paneldagi bilan bir xil (frontend/.../ServiceIconPicker.tsx). */
export const SERVICE_ICONS: Record<ServiceIcon, LucideIcon> = {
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
