import { showThemedModal } from '@/sheep/helper/themed-modal.mjs';
import { CAPTCHA_ERROR } from './login-captcha-contract.mjs';
import { ageError } from '@/sheep/helper/age-policy.mjs';
import request from '@/sheep/request';
import { allowPlainPasswordSubmission } from '@/sheep/config';
import { t } from '@/sheep/i18n';
import { sendPassword } from './password-envelope.mjs';

export default async function passwordRequest(config) {
  try {
    const response = await sendPassword(request, config, undefined, allowPlainPasswordSubmission);
    if (response?.code === 0) {
      return response;
    }
    if (response) {
      const message = t(
        ageError(response.code) ||
          (response.code === CAPTCHA_ERROR
            ? '验证码未通过，请重试'
            : response.code === 401
            ? '请重新登录'
            : '操作失败，请稍后再试'),
      );
      if (response.requestId) {
        showThemedModal({
          title: message,
          content: t('请求编号：{id}', { id: response.requestId }),
          confirmText: t('复制编号'),
          cancelText: t('取消'),
          success: ({ confirm }) => {
            if (confirm) {
              uni.setClipboardData({ data: response.requestId });
            }
          },
        });
      } else {
        uni.showToast({ title: message, icon: 'none' });
      }
      return response;
    }
  } catch {
    // 加密或传输异常可能包含完整请求，不能直接向上层转发。
  }
  uni.showToast({ title: t('无法安全提交密码，请稍后重试或使用短信登录'), icon: 'none' });
  return { code: -1 };
}
