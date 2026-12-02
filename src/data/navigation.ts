export interface NavLink {
  label: string;
  href: string;
}

export const navLinks: NavLink[] = [
  { label: 'Shop', href: '/shop' },
  { label: 'Collections', href: '/#collections' },
  { label: 'New Arrivals', href: '/#new-arrivals' },
  { label: 'Our Story', href: '/#story' },
  { label: 'Contact', href: '/#contact' },
];

export const footerNav = {
  shop: [
    { label: 'All Sarees', href: '/shop' },
    { label: 'Silk Sarees', href: '/shop?category=silk' },
    { label: 'Cotton Sarees', href: '/shop?category=cotton' },
    { label: 'Festive Collection', href: '/shop?category=festive' },
    { label: 'Everyday Sarees', href: '/shop?category=everyday' },
  ],
  about: [
    { label: 'Our Story', href: '/#story' },
    { label: 'Collections', href: '/#collections' },
    { label: 'Bestsellers', href: '/#bestsellers' },
    { label: 'New Arrivals', href: '/#new-arrivals' },
  ],
  help: [
    { label: 'Shopping Bag', href: '/cart' },
    { label: 'Browse All Sarees', href: '/shop' },
    { label: 'Contact', href: '/#contact' },
  ],
} satisfies Record<'shop' | 'about' | 'help', NavLink[]>;
