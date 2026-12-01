import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

describe('Auth (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  const http = () => request(app.getHttpServer());

  const validUser = { email: 'test@boardly.dev', name: 'Test User', password: 'Password123!' };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app); // the same pipeline as production
    await app.init();
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await dataSource.query('TRUNCATE TABLE users RESTART IDENTITY CASCADE');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /api/auth/register', () => {
    it('creates a user and returns a token', async () => {
      const res = await http().post('/api/auth/register').send(validUser).expect(201);

      expect(res.body.accessToken).toEqual(expect.any(String));
      expect(Object.keys(res.body.user).sort()).toEqual(['email', 'id', 'name']);
    });

    it('rotates the HttpOnly refresh cookie and rejects its previous value', async () => {
      const agent = request.agent(app.getHttpServer());
      const registered = await agent
        .post('/api/auth/register')
        .send(validUser)
        .expect(201);
      const setCookies = registered.headers['set-cookie'];
      const refreshCookie = (Array.isArray(setCookies)
        ? setCookies
        : setCookies
          ? [setCookies]
          : []
      ).find((cookie) => cookie.startsWith('boardly_refresh_token='));

      expect(refreshCookie).toContain('HttpOnly');
      expect(registered.body.refreshToken).toBeUndefined();
      if (!refreshCookie) {
        throw new Error('Register response did not set a refresh cookie');
      }

      const oldCookie = refreshCookie.split(';')[0];
      const refreshed = await agent.post('/api/auth/refresh').expect(200);
      expect(refreshed.body.accessToken).toEqual(expect.any(String));
      expect(refreshed.body.refreshToken).toBeUndefined();

      await http()
        .post('/api/auth/refresh')
        .set('Cookie', oldCookie)
        .expect(401);
    });
  });
});