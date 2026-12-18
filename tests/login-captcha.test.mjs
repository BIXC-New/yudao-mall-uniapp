import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDecipheriv } from 'node:crypto';
import {
  sliderPoint,
  ticketFromCaptcha,
  isLoginCaptchaRoute,
} from '../sheep/api/member/login-captcha-contract.mjs';
import { encodeLoginCaptchaPoint } from '../sheep/api/member/login-captcha-point.js';
import { sendPassword } from '../sheep/api/member/password-envelope.mjs';

test('only the two login CAPTCHA operations use the AJ raw envelope', () => {
  assert.ok(isLoginCaptchaRoute('/member/auth/login-captcha/get'));
  assert.ok(isLoginCaptchaRoute('/member/auth/login-captcha/check'));
  assert.equal(isLoginCaptchaRoute('/member/auth/sms-login'), false);
});
test('slider converts user-supplied puzzle coordinates to AJ format, compatible with the server key', () => {
  const coordinates = sliderPoint(129);
  assert.deepEqual(JSON.parse(coordinates), { x: 129, y: 5 });
  assert.equal(sliderPoint(264), null);
  assert.equal(sliderPoint('129'), null);
  assert.equal(encodeLoginCaptchaPoint(129), coordinates);
  const fixtureKey = 'fixture-key-only';
  const encrypted = encodeLoginCaptchaPoint(129, fixtureKey);
  const decipher = createDecipheriv('aes-128-ecb', Buffer.from(fixtureKey), null);
  assert.equal(
    Buffer.concat([decipher.update(Buffer.from(encrypted, 'base64')), decipher.final()]).toString(),
    coordinates,
  );
  assert.throws(() => encodeLoginCaptchaPoint(129, 'bad'));
});
test('only an explicit AJ success can issue a login ticket, carried in the encrypted request', async () => {
  assert.equal(
    ticketFromCaptcha({ repCode: '6201', repData: { captchaVerification: 'fixture' } }),
    '',
  );
  assert.equal(ticketFromCaptcha({ repCode: '0000', repData: {} }), '');
  const captchaVerification = ticketFromCaptcha({
    repCode: '0000',
    repData: { captchaVerification: 'fixture-ticket' },
  });
  const calls = [];
  await sendPassword(
    async (req) => {
      calls.push(req);
      return req.url.endsWith('password-challenge')
        ? { code: 0, data: { required: true } }
        : { code: 0 };
    },
    {
      url: '/member/auth/login',
      data: { mobile: 'fixture', password: 'synthetic', captchaVerification },
    },
    async (_challenge, body) => {
      assert.equal(body.captchaVerification, 'fixture-ticket');
      return { sealedPassword: 'fixture-envelope' };
    },
  );
  assert.equal(calls[0].data.captchaVerification, undefined);
  assert.deepEqual(calls[1].data, { sealedPassword: 'fixture-envelope' });
});
