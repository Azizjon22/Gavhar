import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, MessageSquareText, Phone, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { ErrorState } from '@/components/shared/ErrorState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { errorMessage } from '@/lib/error-message';
import { formatDate, formatDateTime } from '@/lib/format';
import { formatPhone } from '@/lib/phone';
import { cn } from '@/lib/utils';
import {
  LEAD_STATUSES,
  type LeadStatus,
  type WebsiteLead,
  websiteApi,
  websiteKeys,
} from '../api/website.api';

const STATUS_VARIANT = { NEW: 'gold', CONTACTED: 'default', CLOSED: 'secondary' } as const;

/** Saytdagi formadan kelgan bron so'rovlari: qo'ng'iroq qilish, holat va izoh. */
export function LeadsPanel({ canEdit }: { canEdit: boolean }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<LeadStatus | undefined>();
  const [removing, setRemoving] = useState<WebsiteLead | null>(null);

  const query = useQuery({
    queryKey: websiteKeys.leads(filter),
    queryFn: () => websiteApi.leads(filter),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: websiteKeys.overview });

  const update = useMutation({
    mutationFn: ({ id, ...body }: { id: string; status?: LeadStatus; note?: string }) =>
      websiteApi.updateLead(id, body),
    onSuccess: () => {
      toast.success(t('website.leads.saved'));
      void refresh();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const remove = useMutation({
    mutationFn: (id: string) => websiteApi.removeLead(id),
    onSuccess: () => {
      setRemoving(null);
      toast.success(t('website.leads.removed'));
      void refresh();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        {[undefined, ...LEAD_STATUSES].map((status) => (
          <Button
            key={status ?? 'all'}
            size="sm"
            variant={filter === status ? 'default' : 'outline'}
            onClick={() => setFilter(status)}
          >
            {status ? t(`website.leads.status.${status}`) : t('website.leads.all')}
          </Button>
        ))}
      </div>

      {query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : query.isPending ? (
        <div className="grid gap-3">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-32 rounded-2xl" />
          ))}
        </div>
      ) : query.data.length === 0 ? (
        <EmptyState title={t('website.leads.empty')} description={t('website.leads.emptyHint')} />
      ) : (
        <div className="grid gap-3">
          {query.data.map((lead) => (
            <Card
              key={lead.id}
              className={cn('grid gap-4 p-5', lead.status === 'NEW' && 'border-gold/50')}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="grid gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold">{lead.fullName}</h3>
                    <Badge variant={STATUS_VARIANT[lead.status]}>
                      {t(`website.leads.status.${lead.status}`)}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t('website.leads.received', { date: formatDateTime(lead.createdAt) })}
                  </p>
                </div>
                <Button asChild size="sm">
                  <a href={`tel:${lead.phone}`}>
                    <Phone />
                    <span className="tabular">{formatPhone(lead.phone)}</span>
                  </a>
                </Button>
              </div>

              <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                {lead.eventDate && (
                  <div className="flex items-center gap-2">
                    <CalendarDays className="size-4 text-muted-foreground" />
                    <dt className="sr-only">{t('website.leads.date')}</dt>
                    <dd>{formatDate(lead.eventDate)}</dd>
                  </div>
                )}
                {lead.guestCount && (
                  <div className="flex items-center gap-2">
                    <Users className="size-4 text-muted-foreground" />
                    <dt className="sr-only">{t('website.leads.guests')}</dt>
                    <dd>{t('website.leads.guestCount', { count: lead.guestCount })}</dd>
                  </div>
                )}
              </dl>
              {lead.message && (
                <p className="flex gap-2 rounded-xl bg-muted/60 p-3 text-sm leading-relaxed">
                  <MessageSquareText className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <span className="whitespace-pre-line">{lead.message}</span>
                </p>
              )}

              {canEdit && (
                <div className="grid gap-3 sm:grid-cols-[200px_minmax(0,1fr)_auto] sm:items-start">
                  <Select
                    value={lead.status}
                    onValueChange={(status) =>
                      update.mutate({ id: lead.id, status: status as LeadStatus })
                    }
                  >
                    <SelectTrigger aria-label={t('website.leads.statusLabel')}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {LEAD_STATUSES.map((status) => (
                        <SelectItem key={status} value={status}>
                          {t(`website.leads.status.${status}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Textarea
                    rows={1}
                    defaultValue={lead.note ?? ''}
                    maxLength={1000}
                    placeholder={t('website.leads.notePlaceholder')}
                    aria-label={t('website.leads.note')}
                    onBlur={(event) => {
                      const note = event.target.value.trim();
                      if (note !== (lead.note ?? '')) update.mutate({ id: lead.id, note });
                    }}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('website.leads.remove')}
                    onClick={() => setRemoving(lead)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={t('website.leads.removeTitle')}
        description={t('website.leads.removeText', { name: removing?.fullName ?? '' })}
        confirmLabel={t('common.delete')}
        variant="destructive"
        loading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id)}
      />
    </div>
  );
}
