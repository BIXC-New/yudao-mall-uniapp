import request from '@/sheep/request';

const CategoryApi = {
  // 查询分类列表
  getCategoryList: () => {
    return request({
      url: '/product/category/list',
      method: 'GET',
      custom: { isToken: false, showLoading: false, showError: false },
    });
  },
  // 查询分类列表，指定编号
  getCategoryListByIds: (ids) => {
    return request({
      url: '/product/category/list-by-ids',
      method: 'GET',
      custom: { isToken: false, showLoading: false, showError: false },
      params: { ids },
    });
  },
};

export default CategoryApi;
