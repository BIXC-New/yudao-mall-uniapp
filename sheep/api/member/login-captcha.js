import request from '@/sheep/request';
import { SLIDER_TYPE, readLoginCaptchaRequired } from './login-captcha-contract.mjs';

function submit(type, data = {}) {
  return request({
    url: '/member/auth/login-captcha/' + type,
    method: 'POST',
    data: { ...data, captchaType: SLIDER_TYPE },
    // 携带已有会话供服务端判断，不要求游客登录，也不重放一次性验证。
    custom: { credential: true, isToken: true, showError: false, showLoading: false },
  });
}

export const getLoginCaptchaRequired = () =>
  readLoginCaptchaRequired(() =>
    request({
      url: '/member/auth/login-captcha/policy',
      method: 'GET',
      custom: { credential: true, isToken: false, showError: false, showLoading: false },
    }),
  );

export const loadLoginCaptcha = () => submit('get');
export const checkLoginCaptcha = (token, pointJson) => submit('check', { token, pointJson });
