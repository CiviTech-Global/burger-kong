// Every fixed list the site uses, in one place. Anything a restaurant might change lives in the database instead.
export const KINGDOMS = ['burgers', 'pizza', 'chicken', 'sides', 'drinks', 'desserts', 'feasts'] as const;
export type Kingdom = (typeof KINGDOMS)[number];
export const KINGDOM_INFO: Record<Kingdom, { name: string; title: string; line: string }> = {
  burgers: { name: 'Burgers', title: 'Burger Kingdom', line: 'The reason we get up in the morning. Seared, stacked and built to need two hands.' },
  pizza: { name: 'Pizza', title: 'Pizza Kingdom', line: 'Blistered crusts and serious cheese, for the nights when one of you wants pizza.' },
  chicken: { name: 'Chicken', title: 'Chicken Kingdom', line: 'Double-dredged, fried to order, loud when you bite it.' },
  sides: { name: 'Sides', title: 'Sides', line: 'Nobody ever regretted the fries.' },
  drinks: { name: 'Drinks', title: 'Drinks', line: 'Cold, fizzy, thick or all three.' },
  desserts: { name: 'Desserts', title: 'Desserts', line: 'There is always room.' },
  feasts: { name: 'Feasts', title: 'The Kong Feast', line: 'Combos and family boxes. Pick what goes in; the price is lower than buying it apart.' },
};

export const ALLERGENS = ['gluten', 'milk', 'egg', 'soy', 'sesame', 'mustard', 'celery', 'fish', 'shellfish', 'peanut', 'tree nuts', 'sulphites'] as const;
export type Allergen = (typeof ALLERGENS)[number];
export const DIETS = ['vegetarian', 'vegan', 'spicy'] as const;
export type Diet = (typeof DIETS)[number];

export const PRODUCT_STATUS = ['available', 'sold_out', 'hidden'] as const;
export type ProductStatus = (typeof PRODUCT_STATUS)[number];

export const MODES = ['pickup', 'delivery'] as const;
export type Mode = (typeof MODES)[number];
export const PAYMENTS = ['handover', 'online'] as const;
export type PaymentMethod = (typeof PAYMENTS)[number];
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded';

export const ORDER_STATUS = ['awaiting_payment', 'new', 'accepted', 'preparing', 'ready', 'on_the_way', 'completed', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUS)[number];
export const STATUS_NAME: Record<OrderStatus, string> = { awaiting_payment: 'Waiting for payment', new: 'Received', accepted: 'Accepted', preparing: 'On the grill', ready: 'Ready', on_the_way: 'On its way', completed: 'Completed', cancelled: 'Cancelled' };
/** The one step forward from each status. Cancelling is separate. */
export function nextStatus(s: OrderStatus, mode: Mode): OrderStatus | null {
  switch (s) {
    case 'new': return 'accepted';
    case 'accepted': return 'preparing';
    case 'preparing': return 'ready';
    case 'ready': return mode === 'delivery' ? 'on_the_way' : 'completed';
    case 'on_the_way': return 'completed';
    default: return null;
  }
}
export const OPEN_STATUSES: OrderStatus[] = ['new', 'accepted', 'preparing', 'ready', 'on_the_way'];
export const isFinal = (s: OrderStatus) => s === 'completed' || s === 'cancelled';

export const PROMO_KINDS = ['percent', 'amount', 'free_delivery'] as const;
export type PromoKind = (typeof PROMO_KINDS)[number];

export const ROLES = ['customer', 'kitchen', 'orders', 'manager', 'owner'] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_NAME: Record<Role, string> = { customer: 'Customer', kitchen: 'Kitchen', orders: 'Order desk', manager: 'Manager', owner: 'Owner' };
export type Permission = 'kitchen' | 'orders' | 'stock' | 'menu' | 'promotions' | 'reviews' | 'customers' | 'analytics' | 'settings' | 'staff';
const GRANTS: Record<Role, Permission[]> = {
  customer: [],
  kitchen: ['kitchen', 'stock'],
  orders: ['kitchen', 'stock', 'orders'],
  manager: ['kitchen', 'stock', 'orders', 'menu', 'promotions', 'reviews', 'customers', 'analytics', 'settings'],
  owner: ['kitchen', 'stock', 'orders', 'menu', 'promotions', 'reviews', 'customers', 'analytics', 'settings', 'staff'],
};
export const can = (role: Role | undefined | null, p: Permission) => !!role && GRANTS[role].includes(p);
export const isStaff = (role: Role | undefined | null) => !!role && role !== 'customer';
