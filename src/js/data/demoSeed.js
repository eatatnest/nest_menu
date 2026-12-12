import { defaultHours } from '../lib/format.js';

export function demoSeed() {
  const now = Date.now();
  const docs = {};
  const put = (path, data) => { docs[path] = data; };

  const restaurant = (id, name, extra) => put(`restaurants/${id}`, {
    restaurantId: id, name, logoUrl: '', description: '', address: '', phone: '', whatsapp: '', email: '',
    openingHours: defaultHours(), theme: { accent: '#0f5c4a', mode: 'light' }, orderingEnabled: false,
    status: 'active', createdAt: now - 86400000 * 20, updatedAt: now, ...extra,
  });
  restaurant('spice-garden', 'eat@nest', {
    description: 'South and North Indian kitchen', address: '12 MG Road, Indiranagar, Bengaluru 560038',
    phone: '+91 98765 43210', whatsapp: '+91 98765 43210', email: 'hello@spicegarden.example', orderingEnabled: true,
  });
  restaurant('chai-corner', 'Chai Corner', { address: 'FC Road, Pune 411004', phone: '+91 91234 56780', theme: { accent: '#8a3b12', mode: 'light' }, createdAt: now - 86400000 * 3 });

  const category = (id, rid, name, displayOrder, extra = {}) =>
    put(`categories/${id}`, { restaurantId: rid, name, subtitle: '', layout: 'list', imageUrl: '', displayOrder, status: 'active', ...extra });
  category('c-starters', 'spice-garden', 'Starters', 0, { layout: 'grid' });
  category('c-mains', 'spice-garden', 'Main course', 1, { layout: 'grid' });
  category('c-breads', 'spice-garden', 'Breads and rice', 2, { layout: 'grid' });
  category('c-juices', 'spice-garden', 'Juices & Shakes', 3, {
    subtitle: 'Just the Way You Love It!',
    layout: 'grid',
  });
  category('c-drinks', 'spice-garden', 'Drinks and desserts', 4, { layout: 'grid' });
  category('c-chai', 'chai-corner', 'Chai', 0);

  let n = 0;
  const item = (rid, categoryId, name, price, foodType, description, extra = {}) => {
    n += 1;
    put(`menuItems/i${n}`, {
      restaurantId: rid, categoryId, name, price, foodType, description, imageUrl: '', stockStatus: 'in_stock',
      isFeatured: false, isBestseller: false, isNewArrival: false, createdAt: now - 86400000, updatedAt: now - n * 3600000,
      updatedBy: 'demo-manager', lastLogId: '', ...extra,
    });
  };
  const s = 'spice-garden';
  item(s, 'c-starters', 'Paneer Tikka', 260, 'veg', 'Cottage cheese marinated in hung curd and spices, charred in the tandoor.', { isBestseller: true, isFeatured: true });
  item(s, 'c-starters', 'Chicken 65', 290, 'nonveg', 'Crisp fried chicken tossed with curry leaves and green chilli.');
  item(s, 'c-starters', 'Gobi Manchurian', 210, 'vegan', 'Cauliflower florets in a garlicky soy and chilli glaze.', { isNewArrival: true });
  item(s, 'c-mains', 'Butter Chicken', 360, 'nonveg', 'Tandoori chicken simmered in a tomato, butter and cashew gravy.', { isBestseller: true });
  item(s, 'c-mains', 'Dal Makhani', 240, 'veg', 'Black lentils slow cooked overnight, finished with cream.');
  item(s, 'c-mains', 'Chana Masala', 220, 'vegan', 'Chickpeas in an onion and tomato masala with amchur.', { stockStatus: 'out_of_stock' });
  item(s, 'c-breads', 'Garlic Naan', 70, 'veg', 'Leavened bread brushed with garlic butter.');
  item(s, 'c-breads', 'Veg Biryani', 250, 'veg', 'Basmati rice layered with vegetables, saffron and fried onion. Served with raita.');
  item(s, 'c-juices', 'Fresh Mango Shake', 160, 'veg', 'Thick Alphonso mango shake blended with chilled milk and ice cream.', { isBestseller: true, imageUrl: '/images/mango-shake.jpg' });
  item(s, 'c-juices', 'Watermelon Cooler', 120, 'vegan', 'Cold-pressed sweet watermelon juice with fresh mint and black salt.', { isFeatured: true, imageUrl: '/images/watermelon-juice.jpg' });
  item(s, 'c-juices', 'Valencia Orange Juice', 140, 'vegan', 'Freshly squeezed sweet oranges with zero added sugar.', { imageUrl: '/images/orange-juice.jpg' });
  item(s, 'c-juices', 'Belgian Chocolate Shake', 180, 'veg', 'Rich dark chocolate milkshake topped with whipped cream and drizzle.', { isNewArrival: true, imageUrl: '/images/chocolate-shake.jpg' });
  item(s, 'c-juices', 'Strawberry Smoothie', 170, 'veg', 'Fresh strawberries blended with creamy yogurt and honey.');
  item(s, 'c-juices', 'Mint Lime Fizz', 110, 'vegan', 'Zesty fresh lime juice muddled with garden mint and sparkling soda.');
  item(s, 'c-drinks', 'Mango Lassi', 120, 'veg', 'Thick curd blended with Alphonso mango pulp.', { isNewArrival: true });
  item(s, 'c-drinks', 'Gulab Jamun', 110, 'veg', 'Two warm khoya dumplings in cardamom syrup.');
  item('chai-corner', 'c-chai', 'Masala Chai', 25, 'veg', 'Ginger and cardamom milk tea.', { isBestseller: true });

  const user = (uid, name, email, role, restaurantId) =>
    put(`users/${uid}`, { uid, name, email, role, restaurantId, status: 'active', createdAt: now - 86400000 * 10 });
  user('demo-admin', 'Asha Rao', 'admin@demo.test', 'super_admin', '');
  user('demo-manager', 'Ravi Kumar', 'manager@demo.test', 'manager', 'spice-garden');

  put('plans/starter', { name: 'Starter', price: 499, itemLimit: 50, description: 'One restaurant, QR menu' });
  put('plans/pro', { name: 'Pro', price: 999, itemLimit: 300, description: 'Larger menus and WhatsApp ordering' });
  put('subscriptions/spice-garden', { planId: 'pro', status: 'active', renewsOn: '2027-01-01' });
  put('platform/settings', { platformName: 'Smart Menu', supportEmail: 'support@example.com', announcement: '', maintenanceMode: false });

  return {
    docs,
    accounts: {
      'demo-admin': { email: 'admin@demo.test', password: 'demo1234' },
      'demo-manager': { email: 'manager@demo.test', password: 'demo1234' },
    },
  };
}
