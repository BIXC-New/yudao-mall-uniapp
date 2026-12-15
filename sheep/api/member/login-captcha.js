import request from '@/sheep/request';
import { SLIDER_TYPE } from './login-captcha-contract.mjs';

function submit(type, data = {}) {
  return request({
    url: '/member/auth/login-captcha/' + type,
    method: 'POST',
    data: { ...data, captchaType: SLIDER_TYPE },
    custom: { credential: true, isToken: false, showError: false, showLoading: false },
  });
}

export const loadLoginCaptcha = () => submit('get');
export const checkLoginCaptcha = (token, pointJson) => submit('check', { token, pointJson });
