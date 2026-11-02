import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthContextService, CachedAuthUser } from '@/modules/auth/services/auth-context.service';
import { SessionsService } from '@/modules/auth/services/sessions.service';
import { TokenService } from '@/modules/auth/services/token.service';
import { ALLOW_RESTRICTED_KEY } from '../decorators/allow-restricted.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';

const user = (overrides: Partial<CachedAuthUser> = {}): CachedAuthUser => ({
  id: 'u1',
  email: 'admin@gavhar.uz',
  fullName: 'Gavhar Admin',
  phone: null,
  roleId: 'r0',
  roleKey: 'SUPER_ADMIN',
  roleName: 'Super admin',
  permissions: [],
  mustChangePassword: false,
  status: 'ACTIVE',
  ...overrides,
});

const run = (cached: CachedAuthUser, options: { allowRestricted?: boolean } = {}) => {
  const reflector = {
    getAllAndOverride: (key: string) => key === ALLOW_RESTRICTED_KEY && options.allowRestricted,
  } as unknown as Reflector;
  const guard = new JwtAuthGuard(
    reflector,
    {
      verifyAccessToken: () => Promise.resolve({ sub: 'u1', sid: 's1' }),
    } as unknown as TokenService,
    { isRevoked: () => Promise.resolve(false) } as unknown as SessionsService,
    { load: () => Promise.resolve(cached) } as unknown as AuthContextService,
  );
  const request = { headers: { authorization: 'Bearer token' } };
  const context = {
    getHandler: () => null,
    getClass: () => null,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return guard.canActivate(context);
};

describe('JwtAuthGuard — cheklangan hisob', () => {
  it('SUPER_ADMIN parol bilan kiradi: qo‘shimcha talab yo‘q', async () => {
    await expect(run(user())).resolves.toBe(true);
  });

  it('parolni almashtirish talabi saqlanadi', async () => {
    await expect(run(user({ mustChangePassword: true }))).rejects.toMatchObject({
      code: 'PASSWORD_CHANGE_REQUIRED',
    });
  });

  it('parolni almashtirish endpointlari ochiq qoladi', async () => {
    await expect(run(user({ mustChangePassword: true }), { allowRestricted: true })).resolves.toBe(
      true,
    );
  });
});
