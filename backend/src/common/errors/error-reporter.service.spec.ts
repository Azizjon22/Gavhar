import { AppConfigService } from '@/config/app-config.service';
import { ErrorReporterService, type ErrorReportContext } from './error-reporter.service';

const context: ErrorReportContext = {
  method: 'GET',
  path: '/api/v1/shopping/lists/x/pdf',
  requestId: 'req-1',
  status: 500,
};

function makeConfig(overrides: { enabled: boolean; isTest?: boolean }): AppConfigService {
  return {
    errorAlert: {
      botToken: overrides.enabled ? 'TOKEN' : '',
      chatId: overrides.enabled ? '123' : '',
      enabled: overrides.enabled,
    },
    app: {
      nodeEnv: 'production',
      isTest: overrides.isTest ?? false,
      frontendUrl: 'https://gavhar.example',
      timezone: 'Asia/Tashkent',
    },
  } as unknown as AppConfigService;
}

describe('ErrorReporterService', () => {
  const fetchMock = jest.fn().mockResolvedValue({ ok: true, json: () => Promise.resolve({}) });

  beforeEach(() => {
    fetchMock.mockClear();
    global.fetch = fetchMock;
  });

  it('sozlanmagan bo‘lsa — hech narsa yubormaydi', () => {
    new ErrorReporterService(makeConfig({ enabled: false })).report(new Error('boom'), context);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('test muhitida — yubormaydi', () => {
    new ErrorReporterService(makeConfig({ enabled: true, isTest: true })).report(
      new Error('boom'),
      context,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('yoqilgan bo‘lsa — Telegram sendMessage chaqiradi', async () => {
    new ErrorReporterService(makeConfig({ enabled: true })).report(new Error('boom'), context);
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('/botTOKEN/sendMessage');
    const payload = JSON.parse(init.body as string) as { chat_id: string; text: string };
    expect(payload.chat_id).toBe('123');
    expect(payload.text).toContain('GET /api/v1/shopping/lists/x/pdf');
    expect(payload.text).toContain('Error: boom');
  });

  it('bir xil xato 60s ichida bir marta yuboriladi (throttle)', async () => {
    const reporter = new ErrorReporterService(makeConfig({ enabled: true }));
    reporter.report(new Error('boom'), context);
    reporter.report(new Error('boom'), context);
    reporter.report(new Error('boom'), context);
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  const sentText = (): string => {
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    return (JSON.parse(init.body as string) as { text: string }).text;
  };

  it('oddiy xato — BACKEND (dastur kodi) deb belgilanadi', () => {
    new ErrorReporterService(makeConfig({ enabled: true })).report(new TypeError('x'), context);
    const text = sentText();
    expect(text).toContain('BACKEND');
    expect(text).toContain('dastur kodi');
  });

  it('Prisma xatosi — SERVER (ma’lumotlar bazasi) deb belgilanadi', () => {
    class PrismaClientKnownRequestError extends Error {
      code = 'P2002';
      constructor(message: string) {
        super(message);
        this.name = 'PrismaClientKnownRequestError';
      }
    }
    new ErrorReporterService(makeConfig({ enabled: true })).report(
      new PrismaClientKnownRequestError('unique'),
      context,
    );
    const text = sentText();
    expect(text).toContain('SERVER');
    expect(text).toContain('ma’lumotlar bazasi');
  });

  it('frontend xatosi — FRONTEND deb belgilanadi va sahifa yo‘lini ko‘rsatadi', () => {
    new ErrorReporterService(makeConfig({ enabled: true })).reportClient({
      message: 'Cannot read properties of undefined',
      url: 'https://gavhar.example/events/123',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Version/18.0 Safari/605.1',
    });
    const text = sentText();
    expect(text).toContain('FRONTEND');
    expect(text).toContain('/events/123');
    expect(text).toContain('Cannot read properties of undefined');
  });
});
