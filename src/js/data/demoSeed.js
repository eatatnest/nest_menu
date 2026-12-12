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
  category('c-ean-fries', 'spice-garden', 'Loaded Fries', 5, { subtitle: 'Home of Loaded Fries' });
  category('c-ean-rolls', 'spice-garden', 'Rolls, Burgers & Starters', 6, { subtitle: 'Rolls, burgers, momos & platters' });
  category('c-ean-shakes', 'spice-garden', 'Shakes & Juices', 7, { layout: 'grid', subtitle: 'Cold shakes & fresh pressed juices' });
  category('c-ean-mojito', 'spice-garden', 'Mojitos, Lime & Fizz', 8, { subtitle: 'Mojitos, limes, sharbath & sodas' });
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

  // eat@nest items on spice-garden
  item(s, 'c-ean-fries', 'Lays Loaded', 60, 'veg', 'Crispy Lays topped with signature Nest sauces.');
  item(s, 'c-ean-fries', 'Spicy Lays Loaded', 70, 'veg', 'Fiery spicy Lays loaded with zesty mayo and herbs.');
  item(s, 'c-ean-fries', 'Normal Loaded Fries', 130, 'veg', 'Golden fries topped with house-special creamy drizzle.');
  item(s, 'c-ean-fries', 'Cheese Inferno Loaded Fries', 180, 'veg', 'Molten cheese and fiery peri-peri loaded fries.', { isBestseller: true });
  item(s, 'c-ean-fries', 'Extra Chicken Loaded Fries', 150, 'nonveg', 'Loaded fries piled high with crispy seasoned chicken.', { isFeatured: true });
  item(s, 'c-ean-fries', 'Peri-Peri Loaded Fries', 140, 'veg', 'Tangy peri-peri fries with signature cheese sauce.');
  item(s, 'c-ean-fries', 'Nuggets Loaded Fries', 140, 'nonveg', 'Fries topped with golden chicken nuggets and dip.');
  item(s, 'c-ean-fries', 'Crab Loaded Fries', 180, 'nonveg', 'Crispy crab bites over loaded fries.');
  item(s, 'c-ean-fries', 'Peri-Peri Extra Chicken Loaded Fries', 160, 'nonveg', 'Double chicken and peri-peri glaze on golden fries.');

  item(s, 'c-ean-rolls', 'Zinger Roll', 120, 'nonveg', 'Crispy zinger fillet wrapped in soft flatbread.', { isBestseller: true });
  item(s, 'c-ean-rolls', 'Jumbo Roll', 140, 'nonveg', 'Extra-large Nest special loaded chicken roll.');
  item(s, 'c-ean-rolls', 'Crab Roll', 150, 'nonveg', 'Crispy crab sticks rolled with crunchy slaw and sauce.');

  item(s, 'c-ean-rolls', 'Fried Momos (5 pcs)', 100, 'nonveg', 'Crispy golden fried momos served with spicy dip.');
  item(s, 'c-ean-rolls', 'Fried Momos (10 pcs)', 170, 'nonveg', 'Sharing platter of 10 crispy fried momos.');
  item(s, 'c-ean-rolls', 'Chicken Nuggets (6 pcs)', 100, 'nonveg', '6 golden-fried tender chicken nuggets.');
  item(s, 'c-ean-rolls', 'Chicken Nuggets (10 pcs)', 150, 'nonveg', '10 golden-fried tender chicken nuggets.');
  item(s, 'c-ean-rolls', 'Crispy Crab (5 pcs)', 150, 'nonveg', '5 crunchy seasoned crab bites.');
  item(s, 'c-ean-rolls', 'Zinger Chipotle', 110, 'nonveg', 'Smoky chipotle-glazed crispy zinger.');

  item(s, 'c-ean-rolls', 'Zinger Mini Burger', 60, 'nonveg', 'Crispy zinger patty in a toasted mini bun.');
  item(s, 'c-ean-rolls', 'Zinger Cheesy Burger', 120, 'nonveg', 'Melted cheese slice over crispy zinger fillet.', { isBestseller: true });
  item(s, 'c-ean-rolls', 'French Fries', 70, 'vegan', 'Classic salted golden french fries.');
  item(s, 'c-ean-rolls', 'Peri Peri Fries', 80, 'vegan', 'Tossed in house peri-peri spice blend.');
  item(s, 'c-ean-rolls', 'Nest Special Platter', 209, 'nonveg', '2 Fried Momos, 2 Chicken Nuggets, 2 Crispy Crabs, 1 Mini Burger, 1 Mini Classic Fries, 1 Dip Sauce & 2 Tea / 1 Lime.', { isFeatured: true, isBestseller: true });

  item(s, 'c-ean-shakes', 'Anar Juice', 70, 'vegan', 'Freshly pressed pomegranate juice.');
  item(s, 'c-ean-shakes', 'Apple Juice', 70, 'vegan', 'Crisp chilled apple juice.');
  item(s, 'c-ean-shakes', 'Grape Juice', 50, 'vegan', 'Sweet fresh grape juice.');
  item(s, 'c-ean-shakes', 'Mango Juice', 70, 'vegan', 'Rich Alphonso mango juice.', { imageUrl: '/images/mango-shake.jpg' });
  item(s, 'c-ean-shakes', 'Orange Juice', 50, 'vegan', 'Freshly squeezed sweet orange juice.', { imageUrl: '/images/orange-juice.jpg' });
  item(s, 'c-ean-shakes', 'Pineapple Juice', 50, 'vegan', 'Refreshing golden pineapple juice.');

  item(s, 'c-ean-mojito', 'Fresh Lime', 25, 'vegan', 'Classic chilled fresh lime.');
  item(s, 'c-ean-mojito', 'Blue Lime', 30, 'vegan', 'Cool blue curaçao lime.');
  item(s, 'c-ean-mojito', 'Mint Lime', 30, 'vegan', 'Fresh mint muddled with zesty lime.');
  item(s, 'c-ean-mojito', 'Chilly Lime', 30, 'vegan', 'Sweet, tangy, and spicy green chilly lime.');
  item(s, 'c-ean-mojito', 'Dark Lime', 35, 'vegan', 'Signature dark spiced lime cooler.');
  item(s, 'c-ean-mojito', 'Grape Lime', 35, 'vegan', 'Grape infused fresh lime.');
  item(s, 'c-ean-mojito', 'Pineapple Lime', 35, 'vegan', 'Tropical pineapple fresh lime.');
  item(s, 'c-ean-mojito', 'Sharbath', 20, 'vegan', 'Traditional nannari sharbath.');
  item(s, 'c-ean-mojito', 'Milk Sharbath', 35, 'veg', 'Chilled creamy milk sharbath.');

  item(s, 'c-ean-mojito', 'Blue Curaçao Mojito', 80, 'vegan', 'Sparkling mint & blue curaçao mojito.');
  item(s, 'c-ean-mojito', 'Green Apple Mojito', 80, 'vegan', 'Crisp green apple fizz mojito.');
  item(s, 'c-ean-mojito', 'Lemon Mint Mojito', 80, 'vegan', 'Classic lemon and garden mint mojito.');
  item(s, 'c-ean-mojito', 'Passion Fruit Mojito', 80, 'vegan', 'Tangy passion fruit sparkling mojito.');
  item(s, 'c-ean-mojito', 'Pineapple Mojito', 80, 'vegan', 'Tropical pineapple mint mojito.');
  item(s, 'c-ean-mojito', 'Strawberry Mojito', 80, 'vegan', 'Sweet strawberry mint mojito.');

  item(s, 'c-ean-shakes', 'Apple Shake', 80, 'veg', 'Creamy chilled apple milkshake.');
  item(s, 'c-ean-shakes', 'Anar Shake', 80, 'veg', 'Velvety pomegranate milkshake.');
  item(s, 'c-ean-shakes', 'Chikku Shake', 80, 'veg', 'Thick chikku (sapota) milkshake.');
  item(s, 'c-ean-shakes', 'Cold Boost', 80, 'veg', 'Chilled malted chocolate Boost shake.', { isBestseller: true, imageUrl: '/images/chocolate-shake.jpg' });
  item(s, 'c-ean-shakes', 'Cold Coffee', 80, 'veg', 'Smooth iced coffee shake.', { imageUrl: '/images/latte-bottle.png' });
  item(s, 'c-ean-shakes', 'Mango Shake', 80, 'veg', 'Thick Alphonso mango milkshake.', { imageUrl: '/images/mango-shake.jpg' });
  item(s, 'c-ean-shakes', 'Tender Coconut Shake', 80, 'veg', 'Refreshing tender coconut cream shake.');

  item(s, 'c-ean-mojito', 'Lime Soda', 25, 'vegan', 'Sparkling fresh lime soda.');
  item(s, 'c-ean-mojito', 'Chilly Soda', 30, 'vegan', 'Zesty chilly lime soda.');
  item(s, 'c-ean-mojito', 'Soda Sharbath', 25, 'vegan', 'Fizzy nannari soda sharbath.');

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
