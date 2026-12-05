import { startDashboard } from './dashboard/shell.js';
import { RESTAURANT_PAGES } from './dashboard/restaurantViews.js';
import { mount } from './ui/dom.js';
import { empty } from './ui/components.js';

startDashboard({
  role: 'manager',
  title: 'Manager',
  resolve(path, profile) {
    const rid = profile.restaurantId; // never taken from the URL
    const key = path in RESTAURANT_PAGES ? path : '';
    return {
      links: Object.entries(RESTAURANT_PAGES).map(([k, [label]]) => [`#/${k}`, label]),
      active: `#/${key}`,
      render: (el, ctx) => (rid
        ? RESTAURANT_PAGES[key][1](el, ctx, rid, '#')
        : mount(el, empty('No restaurant assigned', 'Ask your Super Admin to assign you to a restaurant.'))),
    };
  },
});
