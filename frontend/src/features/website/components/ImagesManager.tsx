import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { errorMessage } from '@/lib/error-message';
import { cn } from '@/lib/utils';
import {
  type ImageSlot,
  MAX_IMAGES,
  type WebsiteImage,
  type WebsiteOverview,
  websiteApi,
  websiteKeys,
} from '../api/website.api';

const FIELD: Record<ImageSlot, 'heroImages' | 'aboutImages'> = {
  HERO: 'heroImages',
  ABOUT: 'aboutImages',
};

/** Sayt rasmlari: yuklash (bir nechtasini birdan), tartiblash va o'chirish. Darhol saqlanadi. */
export function ImagesManager({
  slot,
  images,
  canEdit,
}: {
  slot: ImageSlot;
  images: WebsiteImage[];
  canEdit: boolean;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const max = MAX_IMAGES[slot];

  const apply = (next: WebsiteImage[]) =>
    queryClient.setQueryData<WebsiteOverview>(websiteKeys.overview, (old) =>
      old ? { ...old, [FIELD[slot]]: next } : old,
    );

  const remove = useMutation({
    mutationFn: (id: string) => websiteApi.removeImage(id),
    onSuccess: apply,
    onError: (error) => toast.error(errorMessage(error)),
  });
  const reorder = useMutation({
    mutationFn: (ids: string[]) => websiteApi.reorderImages(slot, ids),
    onSuccess: apply,
    onError: (error) => toast.error(errorMessage(error)),
  });

  const upload = async (files: File[]) => {
    const room = Math.max(max - images.length, 0);
    const batch = files.slice(0, room);
    if (files.length > room) toast.warning(t('website.images.limit', { max }));
    for (const [index, file] of batch.entries()) {
      setUploading(batch.length - index);
      try {
        apply(await websiteApi.addImage(slot, file));
      } catch (error) {
        toast.error(errorMessage(error));
        break;
      }
    }
    setUploading(0);
  };

  const move = (index: number, delta: number) => {
    const ids = images.map((image) => image.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target] as string, ids[index] as string];
    reorder.mutate(ids);
  };

  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {images.map((image, index) => (
          <figure
            key={image.id}
            className="group relative aspect-[4/3] overflow-hidden rounded-xl border bg-muted"
          >
            <img src={image.thumbUrl} alt="" className="size-full object-cover" loading="lazy" />
            {index === 0 && (
              <span className="absolute top-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white">
                {t('website.images.first')}
              </span>
            )}
            {canEdit && (
              <figcaption className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-gradient-to-t from-black/70 to-transparent p-2 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                <span className="flex gap-1">
                  <Button
                    size="icon"
                    variant="secondary"
                    className="size-7"
                    aria-label={t('website.images.moveLeft')}
                    disabled={index === 0 || reorder.isPending}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowLeft />
                  </Button>
                  <Button
                    size="icon"
                    variant="secondary"
                    className="size-7"
                    aria-label={t('website.images.moveRight')}
                    disabled={index === images.length - 1 || reorder.isPending}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowRight />
                  </Button>
                </span>
                <Button
                  size="icon"
                  variant="destructive"
                  className="size-7"
                  aria-label={t('website.images.remove')}
                  disabled={remove.isPending}
                  onClick={() => remove.mutate(image.id)}
                >
                  <Trash2 />
                </Button>
              </figcaption>
            )}
          </figure>
        ))}
        {canEdit && images.length < max && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={uploading > 0}
            className={cn(
              'flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground',
              uploading > 0 && 'animate-pulse cursor-wait',
            )}
          >
            <ImagePlus className="size-6" />
            {uploading > 0
              ? t('website.images.uploading', { count: uploading })
              : t('website.images.add')}
          </button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {t('website.images.hint', { count: images.length, max })}
      </p>
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept="image/jpeg,image/png,image/webp,image/avif"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = '';
          if (files.length > 0) void upload(files);
        }}
      />
    </div>
  );
}
