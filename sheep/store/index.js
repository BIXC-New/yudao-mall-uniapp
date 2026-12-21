import { createPinia } from 'pinia';
import piniaPersist from 'pinia-plugin-persist-uni';

// 自动注入所有pinia模块
const files = import.meta.glob('./*.js', { eager: true });
const modules = new Map();
Object.keys(files).forEach((key) => {
  modules.set(key.replace(/(.*\/)*([^.]+).*/gi, '$2'), files[key].default);
});

export const setupPinia = (app) => {
  const pinia = createPinia();
  pinia.use(piniaPersist);

  app.use(pinia);
};

export default (name) => {
  const useStore = modules.get(name);
  if (typeof useStore !== 'function') {
    throw new Error('未知的商城状态模块');
  }
  return useStore();
};
