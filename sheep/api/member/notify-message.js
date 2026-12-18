import request from '@/sheep/request';

const base = '/member/notify-message';
const custom = { showLoading: false, showError: false };
export default {
  page: (pageNo, pageSize) =>
    request({ url: base + '/my-page', method: 'GET', params: { pageNo, pageSize }, custom }),
  unreadCount: () => request({ url: base + '/get-unread-count', method: 'GET', custom }),
  read: (id) =>
    request({ url: base + '/update-read?ids=' + encodeURIComponent(id), method: 'PUT', custom }),
  readAll: () => request({ url: base + '/update-all-read', method: 'PUT', custom }),
};
