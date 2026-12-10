import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../backend/app.js';
import { StateStore } from '../backend/store/stateStore.js';

const TINY_JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//';

describe('Accounts, Login & Cross-Account Photo Sharing', () => {
  it('requires mandatory phone, email, password, and consent on registration', async () => {
    const store = new StateStore({ demoMode: true });
    const app = createApp({ store });

    const missingPhone = await request(app).post('/api/auth/register').send({
      fullName: 'Asha Devi',
      email: 'asha@example.com',
      password: 'Password123',
      dpdpConsent: true
    });
    expect(missingPhone.status).toBe(400);

    const missingConsent = await request(app).post('/api/auth/register').send({
      fullName: 'Asha Devi',
      phone: '9876543210',
      email: 'asha@example.com',
      password: 'Password123',
      dpdpConsent: false
    });
    expect(missingConsent.status).toBe(400);
  });

  it('registers, logs in securely, and shares photos across accounts without leaking email/phone', async () => {
    const store = new StateStore({ demoMode: true });
    const app = createApp({ store });

    // Account A registers
    const regA = await request(app).post('/api/auth/register').send({
      fullName: 'Asha Devi',
      phone: '9876543210',
      email: 'asha@example.com',
      password: 'StrongPassword1',
      dpdpConsent: true
    });
    expect(regA.status).toBe(201);
    expect(regA.body.token).toBeTruthy();
    expect(regA.body.user.emailMasked).toBe('as***@example.com');
    expect(regA.body.user.phoneMasked).toBe('******3210');

    // Account A logs in using phone number
    const loginA = await request(app).post('/api/auth/login').send({
      identifier: '9876543210',
      password: 'StrongPassword1'
    });
    expect(loginA.status).toBe(200);
    expect(loginA.body.token).toBeTruthy();

    // Wrong password rejected
    const badLogin = await request(app).post('/api/auth/login').send({
      identifier: 'asha@example.com',
      password: 'WrongPassword'
    });
    expect(badLogin.status).toBe(401);

    // Account A posts a photo of surroundings
    const postPhoto = await request(app)
      .post('/api/reports/photos')
      .set('Authorization', `Bearer ${loginA.body.token}`)
      .send({
        regionId: 'hyderabad',
        category: 'water_depth',
        severity: 3,
        note: 'Water rising near main junction',
        lat: 17.385,
        lon: 78.4867,
        photos: [{ mimeType: 'image/jpeg', dataUrl: TINY_JPEG }],
        dpdpConsent: true,
        idempotencyKey: 'acct-a-photo-1'
      });
    expect(postPhoto.status).toBe(201);
    expect(postPhoto.body.report.postedByName).toBe('Asha');

    // Account B registers & reads community reports
    const regB = await request(app).post('/api/auth/register').send({
      fullName: 'Ravi Kumar',
      phone: '9123456789',
      email: 'ravi@example.com',
      password: 'StrongPassword2',
      dpdpConsent: true
    });
    expect(regB.status).toBe(201);

    const feedRes = await request(app).get('/api/reports?regionId=hyderabad');
    expect(feedRes.status).toBe(200);
    expect(feedRes.body.reports.length).toBe(1);
    const shared = feedRes.body.reports[0];
    expect(shared.photos).toHaveLength(1);
    expect(shared.postedByName).toBe('Asha');
    expect(JSON.stringify(shared)).not.toContain('9876543210');
    expect(JSON.stringify(shared)).not.toContain('asha@example.com');
  });

  it('rejects duplicate registration (409), denies disallowed CORS origins (403), sanitizes reports, and validates companion input', async () => {
    const store = new StateStore({ demoMode: true });
    const app = createApp({ store, corsOrigins: ['https://kavach.example'] });

    const first = await request(app).post('/api/auth/register').send({
      fullName: 'Kiran Rao',
      phone: '9000090000',
      email: 'kiran@example.com',
      password: 'Password123',
      dpdpConsent: true
    });
    expect(first.status).toBe(201);

    const dup = await request(app).post('/api/auth/register').send({
      fullName: 'Kiran Rao',
      phone: '9000090000',
      email: 'kiran@example.com',
      password: 'Password123',
      dpdpConsent: true
    });
    expect(dup.status).toBe(409);

    const corsDenied = await request(app)
      .get('/health')
      .set('Origin', 'https://evil.example');
    expect(corsDenied.status).toBe(403);

    const rep = await request(app).post('/api/reports').send({
      regionId: 'hyderabad',
      hazardType: 'flood',
      description: 'Flood <script>alert(1)</script> near road',
      lat: 17.385,
      lon: 78.4867,
      dpdpConsent: true
    });
    expect(rep.status).toBe(201);
    expect(rep.body.report.description).not.toContain('<script>');

    const emptyChat = await request(app).post('/api/companion').send({ message: '   ' });
    expect(emptyChat.status).toBe(400);
  });
});
