import { startDashboard } from './dashboard/shell.js';
import { RESTAURANT_PAGES } from './dashboard/restaurantViews.js';
import * as views from './dashboard/adminViews.js';

const PAGES = {
  '': ['Overview', views.overview],
  restaurants: ['Restaurants', views.restaurants],
  managers: ['Managers', views.managers],
  plans: ['Plans', views.plans],
  logs: ['Activity logs', views.logs],
  platform: ['Platform settings', views.platform],
};

startDashboard({
  role: 'super_admin',
  title: 'Super Admin',
  resolve(path) {
    const [section = '', arg = '', sub = ''] = path.split('/');
    if (section === 'r' && /^[a-z0-9-]+$/.test(arg)) {
      const key = sub in RESTAURANT_PAGES ? sub : '';
      const base = `#/r/${arg}`;
      const href = (k) => (k ? `${base}/${k}` : base);
      return {
        heading: arg,
        links: [['#/restaurants', 'All restaurants'], ...Object.entries(RESTAURANT_PAGES).map(([k, [label]]) => [href(k), label])],
        active: href(key),
        render: (el, ctx) => RESTAURANT_PAGES[key][1](el, ctx, arg, base),
      };
    }
    const key = section in PAGES ? section : '';
    return {
      links: Object.entries(PAGES).map(([k, [label]]) => [`#/${k}`, label]),
      active: `#/${key}`,
      render: (el, ctx) => PAGES[key][1](el, ctx, arg || undefined),
    };
  },
});
