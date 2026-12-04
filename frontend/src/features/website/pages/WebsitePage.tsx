import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Plus, Save, Trash2, Undo2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ROUTES } from '@/app/router/paths';
import { ErrorState } from '@/components/shared/ErrorState';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { usePermissions } from '@/hooks/use-permissions';
import { env } from '@/lib/env';
import { errorMessage } from '@/lib/error-message';
import {
  MAX_FAQ,
  MAX_FEATURES,
  MAX_STATS,
  MAX_TESTIMONIALS,
  type WebsiteContent,
  type WebsiteOverview,
  websiteApi,
  websiteKeys,
} from '../api/website.api';
import { ImagesManager } from '../components/ImagesManager';
import { LeadsPanel } from '../components/LeadsPanel';
import { LocationPicker } from '../components/LocationPicker';
import { ServiceIconPicker } from '../components/ServiceIconPicker';
import { LocalizedField, SectionTitle, TextField, ToggleRow } from '../components/fields';

const SECTION_KEYS = [
  'halls',
  'packages',
  'prices',
  'calendar',
  'gallery',
  'testimonials',
  'faq',
  'booking',
  'map',
] as const;

const TABS = ['hero', 'sections', 'contact', 'seo', 'leads'] as const;
type Tab = (typeof TABS)[number];
const empty = () => ({ uz: '', ru: '' });

/**
 * gavhar.uz boshqaruvi: matnlar, rasmlar, bo'limlar, aloqa, SEO va saytdan kelgan
 * so'rovlar. Matnlar bitta "Saqlash" bilan, rasmlar esa darhol saqlanadi.
 */
export function WebsitePage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const canEdit = can('website:update');
  const [params, setParams] = useSearchParams();
  const tab: Tab = TABS.includes(params.get('tab') as Tab) ? (params.get('tab') as Tab) : 'hero';

  const query = useQuery({ queryKey: websiteKeys.overview, queryFn: websiteApi.overview });
  const [draft, setDraft] = useState<WebsiteContent | null>(null);
  const saved = query.data?.content;
  useEffect(() => {
    if (saved) setDraft(structuredClone(saved));
  }, [saved]);
  const dirty = useMemo(
    () => draft !== null && saved !== undefined && JSON.stringify(draft) !== JSON.stringify(saved),
    [draft, saved],
  );

  const save = useMutation({
    mutationFn: (content: WebsiteContent) => websiteApi.saveContent(content),
    onSuccess: (content) => {
      queryClient.setQueryData<WebsiteOverview>(websiteKeys.overview, (old) =>
        old ? { ...old, content } : old,
      );
      toast.success(t('website.saved'));
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const patch = (update: (content: WebsiteContent) => void) =>
    setDraft((current) => {
      if (!current) return current;
      const next = structuredClone(current);
      update(next);
      return next;
    });

  const header = (
    <PageHeader
      title={t('website.title')}
      description={t('website.description')}
      actions={
        <Button variant="outline" asChild>
          <a href={env.siteUrl} target="_blank" rel="noreferrer">
            <ExternalLink />
            {t('website.open')}
          </a>
        </Button>
      }
    />
  );

  if (query.isError) {
    return (
      <>
        {header}
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      </>
    );
  }
  if (!query.data || !draft) {
    return (
      <>
        {header}
        <Skeleton className="h-12 w-full max-w-xl rounded-xl" />
        <Skeleton className="mt-6 h-96 rounded-2xl" />
      </>
    );
  }

  const { heroImages, aboutImages, albums, newLeads } = query.data;
  const disabled = !canEdit;

  return (
    <div className="pb-6">
      {header}
      <Tabs value={tab} onValueChange={(value) => setParams({ tab: value }, { replace: true })}>
        <TabsList>
          {TABS.map((key) => (
            <TabsTrigger key={key} value={key}>
              {t(`website.tabs.${key}`)}
              {key === 'leads' && newLeads > 0 && (
                <Badge variant="gold" className="ml-1 px-1.5 py-0 text-[11px]">
                  {newLeads}
                </Badge>
              )}
            </TabsTrigger>
          ))}
        </TabsList>

        <fieldset disabled={disabled} className="contents">
          <TabsContent value="hero" className="grid gap-6">
            <Card className="grid gap-5 p-5 sm:p-6">
              <SectionTitle
                title={t('website.hero.imagesTitle')}
                description={t('website.hero.imagesHint')}
              />
              <ImagesManager slot="HERO" images={heroImages} canEdit={canEdit} />
            </Card>
            <Card className="grid gap-5 p-5 sm:p-6">
              <SectionTitle title={t('website.hero.textTitle')} />
              <LocalizedField
                label={t('website.hero.eyebrow')}
                maxLength={120}
                value={draft.hero.eyebrow}
                onChange={(value) => patch((c) => void (c.hero.eyebrow = value))}
              />
              <LocalizedField
                label={t('website.hero.heading')}
                maxLength={300}
                value={draft.hero.title}
                onChange={(value) => patch((c) => void (c.hero.title = value))}
              />
              <LocalizedField
                label={t('website.hero.subtitle')}
                multiline
                maxLength={300}
                value={draft.hero.subtitle}
                onChange={(value) => patch((c) => void (c.hero.subtitle = value))}
              />
            </Card>
          </TabsContent>

          <TabsContent value="sections" className="grid gap-6">
            <Card className="grid gap-4 p-5 sm:p-6">
              <SectionTitle
                title={t('website.sections.title')}
                description={t('website.sections.hint')}
              />
              <div className="grid gap-3 md:grid-cols-2">
                {SECTION_KEYS.map((key) => (
                  <ToggleRow
                    key={key}
                    title={t(`website.sections.${key}`)}
                    description={t(`website.sections.${key}Hint`)}
                    checked={draft.sections[key]}
                    disabled={disabled || (key === 'prices' && !draft.sections.packages)}
                    onChange={(checked) => patch((c) => void (c.sections[key] = checked))}
                  />
                ))}
              </div>
            </Card>

            {draft.sections.gallery && (
              <Card className="grid gap-4 p-5 sm:p-6">
                <SectionTitle
                  title={t('website.albums.title')}
                  description={t('website.albums.hint')}
                />
                {albums.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    {t('website.albums.empty')}{' '}
                    <Link to={ROUTES.gallery} className="font-medium text-primary underline">
                      {t('nav.gallery')}
                    </Link>
                  </p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {albums.map((album) => {
                      const ids = draft.galleryAlbumIds;
                      const checked = ids.length === 0 || ids.includes(album.id);
                      return (
                        <ToggleRow
                          key={album.id}
                          title={album.title}
                          description={t('website.albums.count', { count: album.itemCount })}
                          checked={checked}
                          onChange={(on) =>
                            patch((c) => {
                              const current =
                                c.galleryAlbumIds.length === 0
                                  ? albums.map((item) => item.id)
                                  : c.galleryAlbumIds;
                              const next = on
                                ? [...current, album.id]
                                : current.filter((id) => id !== album.id);
                              // Hammasi tanlangan bo'lsa — bo'sh ro'yxat (yangi albomlar ham chiqadi).
                              c.galleryAlbumIds = next.length === albums.length ? [] : next;
                            })
                          }
                        />
                      );
                    })}
                  </div>
                )}
              </Card>
            )}

            <Card className="grid gap-5 p-5 sm:p-6">
              <SectionTitle title={t('website.about.title')} />
              <LocalizedField
                label={t('website.about.heading')}
                maxLength={120}
                value={draft.about.title}
                onChange={(value) => patch((c) => void (c.about.title = value))}
              />
              <LocalizedField
                label={t('website.about.text')}
                multiline
                rows={5}
                maxLength={2000}
                value={draft.about.text}
                onChange={(value) => patch((c) => void (c.about.text = value))}
              />
              <div className="grid gap-2">
                <p className="text-sm font-medium">{t('website.about.images')}</p>
                <ImagesManager slot="ABOUT" images={aboutImages} canEdit={canEdit} />
              </div>
            </Card>

            <Card className="grid gap-4 p-5 sm:p-6">
              <SectionTitle
                title={t('website.stats.title')}
                description={t('website.stats.hint')}
              />
              {draft.stats.map((stat, index) => (
                <div
                  key={index}
                  className="grid gap-2 rounded-xl border p-3 sm:grid-cols-[120px_minmax(0,1fr)_auto] sm:items-end"
                >
                  <TextField
                    label={t('website.stats.value')}
                    maxLength={20}
                    placeholder="500+"
                    value={stat.value}
                    onChange={(value) => patch((c) => void (c.stats[index]!.value = value))}
                  />
                  <LocalizedField
                    label={t('website.stats.label')}
                    maxLength={120}
                    value={stat.label}
                    onChange={(value) => patch((c) => void (c.stats[index]!.label = value))}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('common.remove')}
                    onClick={() => patch((c) => void c.stats.splice(index, 1))}
                  >
                    <Trash2 />
                  </Button>
                </div>
              ))}
              {draft.stats.length < MAX_STATS && (
                <Button
                  variant="outline"
                  className="justify-self-start"
                  onClick={() => patch((c) => void c.stats.push({ value: '', label: empty() }))}
                >
                  <Plus />
                  {t('website.stats.add')}
                </Button>
              )}
            </Card>

            <Card className="grid gap-4 p-5 sm:p-6">
              <SectionTitle
                title={t('website.features.title')}
                description={t('website.features.hint')}
              />
              {draft.features.map((feature, index) => (
                <div key={index} className="grid gap-3 rounded-xl border p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                      {t('website.features.item', { number: index + 1 })}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t('common.remove')}
                      onClick={() => patch((c) => void c.features.splice(index, 1))}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                  <ServiceIconPicker
                    value={feature.icon}
                    onChange={(icon) => patch((c) => void (c.features[index]!.icon = icon))}
                  />
                  <LocalizedField
                    label={t('website.features.heading')}
                    maxLength={120}
                    value={feature.title}
                    onChange={(value) => patch((c) => void (c.features[index]!.title = value))}
                  />
                  <LocalizedField
                    label={t('website.features.text')}
                    multiline
                    rows={2}
                    maxLength={300}
                    value={feature.text}
                    onChange={(value) => patch((c) => void (c.features[index]!.text = value))}
                  />
                </div>
              ))}
              {draft.features.length < MAX_FEATURES && (
                <Button
                  variant="outline"
                  className="justify-self-start"
                  onClick={() =>
                    patch(
                      (c) => void c.features.push({ icon: 'star', title: empty(), text: empty() }),
                    )
                  }
                >
                  <Plus />
                  {t('website.features.add')}
                </Button>
              )}
            </Card>

            {draft.sections.testimonials && (
              <Card className="grid gap-4 p-5 sm:p-6">
                <SectionTitle
                  title={t('website.testimonials.title')}
                  description={t('website.testimonials.hint')}
                />
                {draft.testimonials.map((item, index) => (
                  <div key={index} className="grid gap-3 rounded-xl border p-3">
                    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] sm:items-end">
                      <TextField
                        label={t('website.testimonials.name')}
                        maxLength={60}
                        placeholder={t('website.testimonials.namePlaceholder')}
                        value={item.name}
                        onChange={(value) =>
                          patch((c) => void (c.testimonials[index]!.name = value))
                        }
                      />
                      <LocalizedField
                        label={t('website.testimonials.caption')}
                        maxLength={120}
                        value={item.caption}
                        onChange={(value) =>
                          patch((c) => void (c.testimonials[index]!.caption = value))
                        }
                      />
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t('common.remove')}
                        onClick={() => patch((c) => void c.testimonials.splice(index, 1))}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                    <LocalizedField
                      label={t('website.testimonials.text')}
                      multiline
                      rows={3}
                      maxLength={800}
                      value={item.text}
                      onChange={(value) => patch((c) => void (c.testimonials[index]!.text = value))}
                    />
                  </div>
                ))}
                {draft.testimonials.length < MAX_TESTIMONIALS && (
                  <Button
                    variant="outline"
                    className="justify-self-start"
                    onClick={() =>
                      patch(
                        (c) =>
                          void c.testimonials.push({ name: '', caption: empty(), text: empty() }),
                      )
                    }
                  >
                    <Plus />
                    {t('website.testimonials.add')}
                  </Button>
                )}
              </Card>
            )}

            {draft.sections.faq && (
              <Card className="grid gap-4 p-5 sm:p-6">
                <SectionTitle title={t('website.faq.title')} description={t('website.faq.hint')} />
                {draft.faq.map((item, index) => (
                  <div key={index} className="grid gap-3 rounded-xl border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
                        {t('website.faq.item', { number: index + 1 })}
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t('common.remove')}
                        onClick={() => patch((c) => void c.faq.splice(index, 1))}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                    <LocalizedField
                      label={t('website.faq.question')}
                      maxLength={300}
                      value={item.question}
                      onChange={(value) => patch((c) => void (c.faq[index]!.question = value))}
                    />
                    <LocalizedField
                      label={t('website.faq.answer')}
                      multiline
                      rows={3}
                      maxLength={1000}
                      value={item.answer}
                      onChange={(value) => patch((c) => void (c.faq[index]!.answer = value))}
                    />
                  </div>
                ))}
                {draft.faq.length < MAX_FAQ && (
                  <Button
                    variant="outline"
                    className="justify-self-start"
                    onClick={() =>
                      patch((c) => void c.faq.push({ question: empty(), answer: empty() }))
                    }
                  >
                    <Plus />
                    {t('website.faq.add')}
                  </Button>
                )}
              </Card>
            )}
          </TabsContent>

          <TabsContent value="contact" className="grid gap-6">
            <Card className="grid gap-5 p-5 sm:p-6">
              <SectionTitle title={t('website.contact.title')} />
              <p className="rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">
                {t('website.contact.phonesHint')}{' '}
                <Link
                  to={`${ROUTES.profile}?tab=brand`}
                  className="font-medium text-primary underline"
                >
                  {t('website.contact.phonesLink')}
                </Link>
              </p>
              <LocalizedField
                label={t('website.contact.address')}
                multiline
                rows={2}
                maxLength={300}
                value={draft.contact.address}
                onChange={(value) => patch((c) => void (c.contact.address = value))}
              />
              <TextField
                label={t('website.contact.mapUrl')}
                hint={t('website.contact.mapUrlHint')}
                placeholder="https://maps.app.goo.gl/…"
                value={draft.contact.mapUrl}
                onChange={(value) => patch((c) => void (c.contact.mapUrl = value))}
              />
              <LocationPicker
                value={draft.contact.location}
                onChange={(value) => patch((c) => void (c.contact.location = value))}
              />
              <LocalizedField
                label={t('website.contact.hours')}
                maxLength={120}
                value={draft.contact.workingHours}
                onChange={(value) => patch((c) => void (c.contact.workingHours = value))}
              />
              <div className="grid gap-5 md:grid-cols-3">
                <TextField
                  label="Instagram"
                  placeholder="https://instagram.com/gavhar"
                  value={draft.contact.instagram}
                  onChange={(value) => patch((c) => void (c.contact.instagram = value))}
                />
                <TextField
                  label="Telegram"
                  placeholder="https://t.me/gavhar"
                  value={draft.contact.telegram}
                  onChange={(value) => patch((c) => void (c.contact.telegram = value))}
                />
                <TextField
                  label="Email"
                  type="email"
                  maxLength={120}
                  placeholder="info@gavhar.uz"
                  value={draft.contact.email}
                  onChange={(value) => patch((c) => void (c.contact.email = value))}
                />
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="seo" className="grid gap-6">
            <Card className="grid gap-5 p-5 sm:p-6">
              <SectionTitle title={t('website.seo.title')} description={t('website.seo.hint')} />
              <LocalizedField
                label={t('website.seo.pageTitle')}
                hint={t('website.seo.pageTitleHint')}
                maxLength={120}
                value={draft.seo.title}
                onChange={(value) => patch((c) => void (c.seo.title = value))}
              />
              <LocalizedField
                label={t('website.seo.pageDescription')}
                hint={t('website.seo.pageDescriptionHint')}
                multiline
                rows={3}
                maxLength={300}
                value={draft.seo.description}
                onChange={(value) => patch((c) => void (c.seo.description = value))}
              />
              <div className="grid gap-2">
                <p className="text-sm font-medium">{t('website.seo.preview')}</p>
                <div className="grid max-w-2xl gap-1 rounded-xl border bg-card p-4 font-sans">
                  <span className="text-xs text-muted-foreground">
                    {env.siteUrl.replace(/^https?:\/\//, '')}
                  </span>
                  <span className="truncate text-lg text-[#1a0dab] dark:text-[#8ab4f8]">
                    {draft.seo.title.uz || '—'}
                  </span>
                  <span className="line-clamp-2 text-sm text-muted-foreground">
                    {draft.seo.description.uz || '—'}
                  </span>
                </div>
              </div>
            </Card>
          </TabsContent>
        </fieldset>

        <TabsContent value="leads">
          <LeadsPanel canEdit={canEdit} />
        </TabsContent>
      </Tabs>

      {canEdit && dirty && tab !== 'leads' && (
        <div className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mt-6 rounded-2xl border bg-card/95 p-3 shadow-lifted backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <p className="text-sm font-medium">{t('website.unsaved')}</p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                disabled={save.isPending}
                onClick={() => setDraft(structuredClone(query.data.content))}
              >
                <Undo2 />
                {t('website.reset')}
              </Button>
              <Button loading={save.isPending} onClick={() => save.mutate(draft)}>
                <Save />
                {t('common.save')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
