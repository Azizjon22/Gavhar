import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ellipsis, Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { MoneyInput } from '@/components/shared/MoneyInput';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { errorMessage } from '@/lib/error-message';
import { amountToInput, formatAmount } from '@/lib/money';
import { extraOptionKeys, extraOptionsApi } from '../api/extra-options.api';
import type { ExtraOption } from '../types/extra-option.types';

type DialogState =
  { type: 'form'; option?: ExtraOption } | { type: 'delete'; option: ExtraOption } | null;

export function ExtraOptionsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState<DialogState>(null);

  const listQuery = useQuery({
    queryKey: extraOptionKeys.list,
    queryFn: extraOptionsApi.list,
  });

  const deleteMutation = useMutation({
    mutationFn: (option: ExtraOption) => extraOptionsApi.remove(option.id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: extraOptionKeys.all });
      toast.success(t('extraOptions.toast.deleted'));
      setDialog(null);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const options = listQuery.data ?? [];

  return (
    <div className="grid gap-6">
      <PageHeader
        title={t('extraOptions.title')}
        description={t('extraOptions.description')}
        actions={
          <Button onClick={() => setDialog({ type: 'form' })}>
            <Plus />
            {t('extraOptions.new')}
          </Button>
        }
      />

      {listQuery.isError ? (
        <ErrorState error={listQuery.error} onRetry={() => void listQuery.refetch()} />
      ) : !listQuery.isLoading && options.length === 0 ? (
        <EmptyState
          title={t('extraOptions.empty.title')}
          description={t('extraOptions.empty.text')}
          action={
            <Button onClick={() => setDialog({ type: 'form' })}>
              <Plus />
              {t('extraOptions.new')}
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y">
            {(listQuery.isLoading ? Array.from({ length: 3 }, () => null) : options).map(
              (option, index) =>
                option ? (
                  <li key={option.id} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{option.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {option.defaultPrice
                          ? `${formatAmount(option.defaultPrice)} ${t('common.currency')}`
                          : t('extraOptions.noDefaultPrice')}
                      </p>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t('extraOptions.actionsLabel', { name: option.name })}
                        >
                          <Ellipsis />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onSelect={() => setDialog({ type: 'form', option })}>
                          <Pencil />
                          {t('common.edit')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          onSelect={() => setDialog({ type: 'delete', option })}
                        >
                          <Trash2 />
                          {t('common.delete')}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </li>
                ) : (
                  <li key={`skel-${index}`} className="h-16 animate-pulse bg-muted/40" />
                ),
            )}
          </ul>
        </Card>
      )}

      <ExtraOptionFormDialog
        open={dialog?.type === 'form'}
        option={dialog?.type === 'form' ? dialog.option : undefined}
        onOpenChange={(open) => !open && setDialog(null)}
        onSaved={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog?.type === 'delete'}
        onOpenChange={(open) => !open && setDialog(null)}
        title={t('extraOptions.confirm.deleteTitle')}
        description={t('extraOptions.confirm.deleteText', {
          name: dialog?.type === 'delete' ? dialog.option.name : '',
        })}
        confirmLabel={t('common.delete')}
        variant="destructive"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (dialog?.type === 'delete') deleteMutation.mutate(dialog.option);
        }}
      />
    </div>
  );
}

function ExtraOptionFormDialog({
  open,
  option,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  option?: ExtraOption;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [defaultPrice, setDefaultPrice] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(option?.name ?? '');
    setDefaultPrice(option?.defaultPrice ? amountToInput(option.defaultPrice) : '');
    setSubmitted(false);
  }, [open, option]);

  const nameValid = name.trim().length >= 2;
  const priceValid = defaultPrice === '' || /^[1-9]\d{0,12}$/.test(defaultPrice);

  const mutation = useMutation({
    mutationFn: () => {
      const body = {
        name: name.trim(),
        defaultPrice: defaultPrice || null,
      };
      return option ? extraOptionsApi.update(option.id, body) : extraOptionsApi.create(body);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: extraOptionKeys.all });
      toast.success(t(option ? 'extraOptions.toast.updated' : 'extraOptions.toast.created'));
      onSaved();
      onOpenChange(false);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !mutation.isPending && onOpenChange(next)}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>
            {t(option ? 'extraOptions.form.editTitle' : 'extraOptions.form.createTitle')}
          </DialogTitle>
          <DialogDescription>{t('extraOptions.form.description')}</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(true);
            if (!nameValid || !priceValid) return;
            mutation.mutate();
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor="extra-option-name">{t('extraOptions.form.name')}</Label>
            <Input
              id="extra-option-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={t('extraOptions.form.namePlaceholder')}
              maxLength={120}
            />
            {submitted && !nameValid && (
              <p role="alert" className="text-xs font-medium text-destructive">
                {t('extraOptions.form.nameRequired')}
              </p>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="extra-option-price">
              {t('extraOptions.form.defaultPrice')}{' '}
              <span className="font-normal text-muted-foreground">({t('common.optional')})</span>
            </Label>
            <MoneyInput id="extra-option-price" value={defaultPrice} onChange={setDefaultPrice} />
            {submitted && !priceValid && (
              <p role="alert" className="text-xs font-medium text-destructive">
                {t('validation.amount')}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={mutation.isPending}
            >
              {t('common.cancel')}
            </Button>
            <Button type="submit" loading={mutation.isPending}>
              {t('common.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
