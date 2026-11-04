import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CircleAlert, Plus, UserRoundPlus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { ROUTES } from '@/app/router/paths';
import { MoneyInput } from '@/components/shared/MoneyInput';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ClientFormDialog } from '@/features/clients/components/ClientFormDialog';
import { extraOptionKeys, extraOptionsApi } from '@/features/extra-options/api/extra-options.api';
import { hallKeys, hallsApi } from '@/features/halls/api/halls.api';
import { menuApi, menuKeys } from '@/features/menu/api/menu.api';
import { usePermissions } from '@/hooks/use-permissions';
import { toApiError } from '@/lib/api-error';
import { errorMessage } from '@/lib/error-message';
import { formatDateTime, formatTime, inAppZone, zonedIso } from '@/lib/format';
import { amountToInput, formatAmount, toSum } from '@/lib/money';
import { eventKeys, eventsApi } from '../api/events.api';
import { bookingTotal } from '../lib/event-totals';
import { EVENT_TYPES, type EventDetail, TABLE_CAPACITIES } from '../types/event.types';
import { ClientCombobox, type ClientOption } from './ClientCombobox';

interface ExtraDraft {
  key: string;
  extraOptionId: string | null;
  name: string;
  price: string;
}

/** Radix Select bo'sh qiymatni qabul qilmaydi — "stol turi ko'rsatilmagan" uchun belgi. */
const NO_TABLE = 'none';

const schema = z
  .object({
    clientId: z.string().min(1, 'validation.clientRequired'),
    hallId: z.string().min(1, 'validation.hallRequired'),
    type: z.enum(EVENT_TYPES),
    title: z.string().trim().max(120, 'validation.titleMax'),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'validation.dateRequired'),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, 'validation.timeRequired'),
    endTime: z.string().regex(/^\d{2}:\d{2}$/, 'validation.timeRequired'),
    guestCount: z.string().regex(/^[1-9]\d{0,4}$/, 'validation.guestCount'),
    /** Paket summasi (so'm) — forma maydoni; yuborishda state bilan sinxron. */
    packageAmount: z.string(),
    /** To'y narxi shu paketdan olinadi. */
    menuPackageId: z.string().min(1, 'validation.menuPackageRequired'),
    /** Bo'sh satr — stol turi ko'rsatilmagan. */
    tableCapacity: z.enum(['', '10', '12']),
    firstDish: z.string().trim().max(120, 'validation.titleMax'),
    secondDish: z.string().trim().max(120, 'validation.titleMax'),
    note: z.string().trim().max(2000, 'validation.noteMax'),
  })
  .refine((values) => values.startTime !== values.endTime, {
    path: ['endTime'],
    message: 'validation.timeRange',
  });
type Values = z.infer<typeof schema>;

interface BusyInfo {
  number?: number;
  clientName?: string;
  startAt?: string;
  endAt?: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Berilsa — tahrirlash. */
  event?: EventDetail;
  /** Yangi bron uchun boshlang'ich sana (kalendardan), `YYYY-MM-DD`. */
  defaultDate?: string;
  onSaved: (event: EventDetail) => void;
}

const emptyValues = (date: string): Values => ({
  clientId: '',
  hallId: '',
  type: 'WEDDING',
  title: '',
  date,
  startTime: '18:00',
  endTime: '23:00',
  guestCount: '',
  packageAmount: '',
  menuPackageId: '',
  tableCapacity: '',
  firstDish: '',
  secondDish: '',
  note: '',
});

export function EventFormDialog({ open, onOpenChange, event, defaultDate, onSaved }: Props) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { can, isSuperAdmin } = usePermissions();
  const isEdit = event !== undefined;
  // Narx hamma uchun paketdan olinadi; summani faqat moliya ruxsati borlar ko'radi.
  const showMoney = can('finance:read');

  const [client, setClient] = useState<ClientOption | null>(null);
  const [clientDialogOpen, setClientDialogOpen] = useState(false);
  const [busy, setBusy] = useState<BusyInfo | null>(null);
  const [extras, setExtras] = useState<ExtraDraft[]>([]);
  const [newOptionOpen, setNewOptionOpen] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: emptyValues(''),
  });

  useEffect(() => {
    if (!open) return;
    setBusy(null);
    setClient(event?.client ?? null);
    setExtras(
      (event?.extras ?? []).map((line, index) => ({
        key: line.id ?? `extra-${index}`,
        extraOptionId: line.extraOptionId,
        name: line.name,
        price: amountToInput(line.price),
      })),
    );
    setNewOptionOpen(false);
    setCustomOpen(false);
    form.reset(
      event
        ? {
            clientId: event.client.id,
            hallId: event.hall.id,
            type: event.type,
            title: event.title ?? '',
            date: inAppZone(event.startAt).format('YYYY-MM-DD'),
            startTime: formatTime(event.startAt),
            endTime: formatTime(event.endAt),
            guestCount: String(event.guestCount),
            packageAmount: event.packageAmount ? amountToInput(event.packageAmount) : '',
            menuPackageId: event.menuPackage?.id ?? '',
            tableCapacity:
              event.tableCapacity === 10 ? '10' : event.tableCapacity === 12 ? '12' : '',
            firstDish: event.firstDish ?? '',
            secondDish: event.secondDish ?? '',
            note: event.note ?? '',
          }
        : emptyValues(defaultDate ?? inAppZone().add(1, 'day').format('YYYY-MM-DD')),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, event?.id]);

  const hallsQuery = useQuery({ queryKey: hallKeys.list, queryFn: hallsApi.list, enabled: open });
  // Binoda bitta zal: tanlash yo'q, faol zal o'zi biriktiriladi.
  useEffect(() => {
    if (!open || event) return;
    const hall = (hallsQuery.data ?? []).find((item) => item.status === 'ACTIVE');
    if (hall && form.getValues('hallId') === '') form.setValue('hallId', hall.id);
  }, [open, event, hallsQuery.data, form]);
  const packagesQuery = useQuery({
    queryKey: menuKeys.packages,
    queryFn: menuApi.packages,
    enabled: open && can('menu:read'),
  });
  const catalogQuery = useQuery({
    queryKey: extraOptionKeys.list,
    queryFn: extraOptionsApi.list,
    enabled: open && showMoney,
  });

  // Faol paketlar; bronga avval biriktirilgan paket faol bo'lmasa ham ro'yxatda qoladi
  // (uni qayta tanlash narxni o'zgartirmaydi — bron narxi qotib qolgan).
  const packageOptions = useMemo(() => {
    const active = (packagesQuery.data ?? []).filter((pkg) => pkg.isActive);
    const current = event?.menuPackage;
    if (current?.id && !active.some((pkg) => pkg.id === current.id)) {
      return [{ id: current.id, name: current.name, price: null, guestCount: null }, ...active];
    }
    return active;
  }, [event?.menuPackage, packagesQuery.data]);

  const values = form.watch();
  const halls = hallsQuery.data ?? [];
  const selectedHall = halls.find((hall) => hall.id === values.hallId);
  const guestCount = Number(values.guestCount) || 0;
  const overCapacity = selectedHall !== undefined && guestCount > selectedHall.capacity;
  const endsNextDay = values.endTime !== '' && values.endTime < values.startTime;
  const selectedPackage = packageOptions.find((pkg) => pkg.id === values.menuPackageId);
  /** Summani foydalanuvchi o'zi kiritadi — paket tanlash avtomatik to'ldirmaydi. */
  const packagePrice = values.packageAmount || null;
  const extrasAmount = String(extras.reduce((sum, line) => sum + toSum(line.price), 0));
  const totalPrice = packagePrice
    ? bookingTotal(
        packagePrice,
        extras.map((line) => line.price),
      )
    : null;
  const catalog = catalogQuery.data ?? [];
  const canManageCatalog = can('events:update');

  const toggleCatalogOption = (optionId: string, checked: boolean) => {
    const option = catalog.find((item) => item.id === optionId);
    if (!option) return;
    if (!checked) {
      setExtras((prev) => prev.filter((line) => line.extraOptionId !== optionId));
      return;
    }
    setExtras((prev) => {
      if (prev.some((line) => line.extraOptionId === optionId)) return prev;
      return [
        ...prev,
        {
          key: `opt-${optionId}`,
          extraOptionId: option.id,
          name: option.name,
          price: option.defaultPrice ? amountToInput(option.defaultPrice) : '',
        },
      ];
    });
  };

  const mutation = useMutation({
    mutationFn: (data: Values) => {
      const endDate =
        data.endTime < data.startTime
          ? inAppZone(zonedIso(data.date, '12:00')).add(1, 'day').format('YYYY-MM-DD')
          : data.date;
      const payload = {
        clientId: data.clientId,
        hallId: data.hallId,
        type: data.type,
        title: data.title || null,
        startAt: zonedIso(data.date, data.startTime),
        endAt: zonedIso(endDate, data.endTime),
        guestCount: Number(data.guestCount),
        menuPackageId: data.menuPackageId,
        tableCapacity: data.tableCapacity ? Number(data.tableCapacity) : null,
        // 1- va 2-ovqatni faqat super admin belgilaydi — boshqalar bu maydonlarni yubormaydi.
        ...(isSuperAdmin && {
          firstDish: data.firstDish || null,
          secondDish: data.secondDish || null,
        }),
        note: data.note || null,
        // Pul ko'rinmasa summa/opsiyalarni yubormaymiz — server o'zi hisoblaydi.
        ...(showMoney && {
          packageAmount: data.packageAmount || undefined,
          extras: extras.map((line) => ({
            extraOptionId: line.extraOptionId,
            name: line.name,
            price: line.price || '0',
          })),
        }),
      };
      return event ? eventsApi.update(event.id, payload) : eventsApi.create(payload);
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: eventKeys.all });
      toast.success(t(isEdit ? 'events.toast.updated' : 'events.toast.created'));
      onSaved(saved);
      onOpenChange(false);
    },
    onError: (error) => {
      const apiError = toApiError(error);
      if (apiError.code === 'HALL_BUSY') {
        setBusy((apiError.details as BusyInfo | undefined) ?? {});
        return;
      }
      if (apiError.code === 'GUEST_COUNT_EXCEEDS_CAPACITY') {
        form.setError('guestCount', { message: errorMessage(error) }, { shouldFocus: true });
        return;
      }
      toast.error(errorMessage(error));
    },
  });

  const optional = (
    <span className="font-normal text-muted-foreground">({t('common.optional')})</span>
  );

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => !mutation.isPending && onOpenChange(next)}>
        <DialogContent size="xl">
          <DialogHeader>
            <DialogTitle>
              {isEdit
                ? t('events.form.editTitle', { number: event.number })
                : t('events.form.createTitle')}
            </DialogTitle>
            <DialogDescription>{t('events.form.descriptionByPackage')}</DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form
              onSubmit={form.handleSubmit((formValues) => {
                setBusy(null);
                if (showMoney && !/^[1-9]\d{0,12}$/.test(formValues.packageAmount)) {
                  form.setError(
                    'packageAmount',
                    { message: 'validation.amount' },
                    { shouldFocus: true },
                  );
                  return;
                }
                mutation.mutate(formValues);
              })}
              className={showMoney ? 'grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]' : 'grid gap-6'}
              noValidate
            >
              <div className="grid content-start gap-5">
                <FormField
                  control={form.control}
                  name="clientId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('events.form.client')}</FormLabel>
                      <div className="flex gap-2">
                        <div className="min-w-0 flex-1">
                          <FormControl>
                            <ClientCombobox
                              value={client}
                              onChange={(selected) => {
                                setClient(selected);
                                field.onChange(selected.id);
                              }}
                            />
                          </FormControl>
                        </div>
                        {can('clients:create') && (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="outline"
                                size="icon"
                                aria-label={t('clients.new')}
                                onClick={() => setClientDialogOpen(true)}
                              >
                                <UserRoundPlus />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>{t('clients.new')}</TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid gap-5 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="type"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('events.form.type')}</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger ref={field.ref} onBlur={field.onBlur}>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {EVENT_TYPES.map((type) => (
                              <SelectItem key={type} value={type}>
                                {t(`events.type.${type}`)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>
                          {t('events.form.title')} {optional}
                        </FormLabel>
                        <FormControl>
                          <Input placeholder={t('events.form.titlePlaceholder')} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="guestCount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('events.form.guestCount')}</FormLabel>
                        <FormControl>
                          <Input
                            inputMode="numeric"
                            maxLength={5}
                            placeholder="300"
                            className="tabular text-center"
                            {...field}
                            onChange={(e) => field.onChange(e.target.value.replace(/\D/g, ''))}
                          />
                        </FormControl>
                        {overCapacity && (
                          <p className="text-xs font-medium text-warning">
                            {t('events.form.overCapacity', { capacity: selectedHall.capacity })}
                          </p>
                        )}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {showMoney && (
                    <FormField
                      control={form.control}
                      name="packageAmount"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('events.form.amount')}</FormLabel>
                          <FormControl>
                            <Input
                              inputMode="numeric"
                              autoComplete="off"
                              placeholder="0"
                              className="tabular text-center"
                              value={field.value}
                              onChange={(event) => {
                                field.onChange(
                                  event.target.value
                                    .replace(/\D/g, '')
                                    .replace(/^0+(?=\d)/, '')
                                    .slice(0, 13),
                                );
                              }}
                              onBlur={field.onBlur}
                              name={field.name}
                              ref={field.ref}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                </div>

                <div className="grid gap-5 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]">
                  <FormField
                    control={form.control}
                    name="date"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('events.form.date')}</FormLabel>
                        <FormControl>
                          <Input type="date" className="tabular" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="startTime"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('events.form.startTime')}</FormLabel>
                        <FormControl>
                          <Input type="time" className="tabular" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="endTime"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('events.form.endTime')}</FormLabel>
                        <FormControl>
                          <Input type="time" className="tabular" {...field} />
                        </FormControl>
                        {endsNextDay && (
                          <p className="text-xs text-muted-foreground">
                            {t('events.form.nextDay')}
                          </p>
                        )}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {busy && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-sm text-destructive"
                  >
                    <CircleAlert className="mt-0.5 size-4 shrink-0" />
                    <span>
                      {busy.number
                        ? t('events.form.hallBusyDetails', {
                            number: busy.number,
                            client: busy.clientName,
                            from: formatDateTime(busy.startAt),
                            to: formatTime(busy.endAt),
                          })
                        : t('errors.codes.HALL_BUSY')}
                    </span>
                  </div>
                )}

                <FormField
                  control={form.control}
                  name="menuPackageId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('events.form.menuPackage')}</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger ref={field.ref} onBlur={field.onBlur}>
                            <SelectValue placeholder={t('events.form.menuPackagePlaceholder')} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {packageOptions.map((pkg) => (
                            <SelectItem key={pkg.id} value={pkg.id}>
                              {pkg.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground">
                        {t('events.form.menuPackageHint')}
                      </p>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid gap-5 sm:grid-cols-3">
                  <FormField
                    control={form.control}
                    name="tableCapacity"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('events.form.tableCapacity')}</FormLabel>
                        <Select
                          value={field.value || NO_TABLE}
                          onValueChange={(value) => field.onChange(value === NO_TABLE ? '' : value)}
                        >
                          <FormControl>
                            <SelectTrigger ref={field.ref} onBlur={field.onBlur}>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value={NO_TABLE}>{t('events.form.tableAny')}</SelectItem>
                            {TABLE_CAPACITIES.map((seats) => (
                              <SelectItem key={seats} value={String(seats)}>
                                {t('events.tableSeats', { count: seats })}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  {(['firstDish', 'secondDish'] as const).map((name) => (
                    <FormField
                      key={name}
                      control={form.control}
                      name={name}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            {t(
                              name === 'firstDish'
                                ? 'events.form.firstDish'
                                : 'events.form.secondDish',
                            )}
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder={t('events.form.dishPlaceholder')}
                              disabled={!isSuperAdmin}
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ))}
                </div>
                {!isSuperAdmin && (
                  <p className="-mt-3 text-xs text-muted-foreground">{t('events.form.dishHint')}</p>
                )}

                {showMoney && (
                  <div className="grid gap-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium">{t('events.extras.title')}</p>
                      <div className="flex flex-wrap gap-2">
                        {canManageCatalog && (
                          <Button type="button" variant="outline" size="sm" asChild>
                            <Link to={ROUTES.extraOptions}>{t('events.extras.manage')}</Link>
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setCustomOpen(true)}
                        >
                          <Plus />
                          {t('events.extras.addCustom')}
                        </Button>
                        {canManageCatalog && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setNewOptionOpen(true)}
                          >
                            <Plus />
                            {t('events.extras.addCatalog')}
                          </Button>
                        )}
                      </div>
                    </div>
                    {catalog.length === 0 && extras.length === 0 ? (
                      <p className="text-xs text-muted-foreground">{t('events.extras.empty')}</p>
                    ) : (
                      <ul className="grid gap-2.5">
                        {catalog.map((option) => {
                          const selected = extras.find((line) => line.extraOptionId === option.id);
                          return (
                            <li
                              key={option.id}
                              className="grid gap-2 rounded-xl border px-3 py-2.5 sm:grid-cols-[1fr_140px] sm:items-center"
                            >
                              <label className="flex min-w-0 items-center gap-2.5 text-sm">
                                <Checkbox
                                  checked={Boolean(selected)}
                                  onCheckedChange={(value) =>
                                    toggleCatalogOption(option.id, value === true)
                                  }
                                />
                                <span className="truncate font-medium">{option.name}</span>
                              </label>
                              {selected && (
                                <MoneyInput
                                  value={selected.price}
                                  onChange={(price) =>
                                    setExtras((prev) =>
                                      prev.map((line) =>
                                        line.key === selected.key ? { ...line, price } : line,
                                      ),
                                    )
                                  }
                                  aria-label={t('events.extras.priceLabel', { name: option.name })}
                                />
                              )}
                            </li>
                          );
                        })}
                        {extras
                          .filter(
                            (line) =>
                              !line.extraOptionId ||
                              !catalog.some((option) => option.id === line.extraOptionId),
                          )
                          .map((line) => (
                            <li
                              key={line.key}
                              className="grid gap-2 rounded-xl border px-3 py-2.5 sm:grid-cols-[1fr_140px_auto] sm:items-center"
                            >
                              <span className="truncate text-sm font-medium">{line.name}</span>
                              <MoneyInput
                                value={line.price}
                                onChange={(price) =>
                                  setExtras((prev) =>
                                    prev.map((item) =>
                                      item.key === line.key ? { ...item, price } : item,
                                    ),
                                  )
                                }
                                aria-label={t('events.extras.priceLabel', { name: line.name })}
                              />
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  setExtras((prev) => prev.filter((item) => item.key !== line.key))
                                }
                              >
                                {t('common.remove')}
                              </Button>
                            </li>
                          ))}
                      </ul>
                    )}
                  </div>
                )}

                <FormField
                  control={form.control}
                  name="note"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {t('events.form.note')} {optional}
                      </FormLabel>
                      <FormControl>
                        <Textarea
                          rows={2}
                          placeholder={t('events.form.notePlaceholder')}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <aside className="grid content-start gap-4 lg:sticky lg:top-0">
                {showMoney && (
                  <div className="rounded-2xl border bg-muted/40 p-5">
                    <p className="text-xs font-bold tracking-[0.16em] text-muted-foreground uppercase">
                      {t('events.summary.title')}
                    </p>
                    <dl className="mt-4 grid gap-2.5 text-sm">
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">{t('events.summary.package')}</dt>
                        <dd className="min-w-0 truncate text-right font-medium">
                          {selectedPackage?.name ?? '—'}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">
                          {t('events.summary.packageAmount')}
                        </dt>
                        <dd className="tabular whitespace-nowrap">
                          {packagePrice ? formatAmount(packagePrice) : '—'}
                        </dd>
                      </div>
                      {(extras.length > 0 || toSum(extrasAmount) > 0) && (
                        <div className="grid gap-1.5">
                          <div className="flex justify-between gap-3">
                            <dt className="text-muted-foreground">{t('events.summary.extras')}</dt>
                            <dd className="tabular whitespace-nowrap">
                              {formatAmount(extrasAmount)}
                            </dd>
                          </div>
                          {extras.map((line) => (
                            <div
                              key={line.key}
                              className="flex justify-between gap-3 pl-2 text-xs text-muted-foreground"
                            >
                              <dt className="min-w-0 truncate">{line.name}</dt>
                              <dd className="tabular whitespace-nowrap">
                                {line.price ? formatAmount(line.price) : '—'}
                              </dd>
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="my-1 h-px bg-border" />
                      <div className="flex items-baseline justify-between gap-3">
                        <dt className="font-semibold">{t('events.summary.total')}</dt>
                        <dd className="tabular font-display text-2xl font-semibold whitespace-nowrap text-gold-dark dark:text-gold-light">
                          {totalPrice ? formatAmount(totalPrice) : '—'}
                        </dd>
                      </div>
                      <p className="text-right text-xs text-muted-foreground">
                        {t('common.currency')}
                      </p>
                    </dl>
                    <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                      {t('events.summary.manualAmountHint')}
                    </p>
                  </div>
                )}
                <DialogFooter className="lg:flex-col-reverse lg:[&>button]:w-full">
                  <Button
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                    disabled={mutation.isPending}
                  >
                    {t('common.cancel')}
                  </Button>
                  <Button type="submit" loading={mutation.isPending}>
                    {t(isEdit ? 'common.save' : 'events.form.submit')}
                  </Button>
                </DialogFooter>
              </aside>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <ClientFormDialog
        open={clientDialogOpen}
        onOpenChange={setClientDialogOpen}
        onSaved={(created) => {
          setClient({ id: created.id, fullName: created.fullName, phone: created.phone });
          form.setValue('clientId', created.id, { shouldValidate: true });
        }}
      />

      <QuickExtraDialog
        open={newOptionOpen}
        onOpenChange={setNewOptionOpen}
        mode="catalog"
        onAdd={(draft) => {
          setExtras((prev) => [...prev, draft]);
          void queryClient.invalidateQueries({ queryKey: extraOptionKeys.all });
        }}
      />
      <QuickExtraDialog
        open={customOpen}
        onOpenChange={setCustomOpen}
        mode="custom"
        onAdd={(draft) => setExtras((prev) => [...prev, draft])}
      />
    </>
  );
}

/** Katalogga yangi opsiya yoki bir martalik qator. */
function QuickExtraDialog({
  open,
  onOpenChange,
  mode,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: 'catalog' | 'custom';
  onAdd: (draft: ExtraDraft) => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName('');
    setPrice('');
    setSubmitted(false);
  }, [open]);

  const nameValid = name.trim().length >= 2;
  const priceValid = price === '' || /^[0-9]\d{0,12}$/.test(price);

  const mutation = useMutation({
    mutationFn: () =>
      extraOptionsApi.create({
        name: name.trim(),
        defaultPrice: price || null,
      }),
    onSuccess: (created) => {
      onAdd({
        key: `opt-${created.id}`,
        extraOptionId: created.id,
        name: created.name,
        price: created.defaultPrice ? amountToInput(created.defaultPrice) : price,
      });
      toast.success(t('extraOptions.toast.created'));
      onOpenChange(false);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !mutation.isPending && onOpenChange(next)}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>
            {t(mode === 'catalog' ? 'events.extras.addCatalog' : 'events.extras.addCustom')}
          </DialogTitle>
          <DialogDescription>
            {t(mode === 'catalog' ? 'events.extras.catalogHint' : 'events.extras.customHint')}
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(true);
            if (!nameValid || !priceValid) return;
            if (mode === 'catalog') {
              mutation.mutate();
              return;
            }
            onAdd({
              key: `custom-${Date.now()}`,
              extraOptionId: null,
              name: name.trim(),
              price,
            });
            onOpenChange(false);
          }}
        >
          <div className="grid gap-2">
            <Label htmlFor={`quick-extra-name-${mode}`}>{t('extraOptions.form.name')}</Label>
            <Input
              id={`quick-extra-name-${mode}`}
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={120}
              placeholder={t('extraOptions.form.namePlaceholder')}
            />
            {submitted && !nameValid && (
              <p role="alert" className="text-xs font-medium text-destructive">
                {t('extraOptions.form.nameRequired')}
              </p>
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`quick-extra-price-${mode}`}>
              {t(mode === 'catalog' ? 'extraOptions.form.defaultPrice' : 'events.extras.price')}{' '}
              {mode === 'catalog' && (
                <span className="font-normal text-muted-foreground">({t('common.optional')})</span>
              )}
            </Label>
            <MoneyInput id={`quick-extra-price-${mode}`} value={price} onChange={setPrice} />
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
              {t('common.add')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
