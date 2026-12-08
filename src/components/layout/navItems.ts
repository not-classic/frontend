/** Navigation principale imposée (EF-03) : HOME, SHOP, CUSTOM STUDIO, OUR MINDSET, CONTACT. */
export const NAV_ITEMS = [
  { to: '/', key: 'nav.home', end: true },
  { to: '/shop', key: 'nav.shop', end: false },
  { to: '/studio', key: 'nav.studio', end: false },
  { to: '/mindset', key: 'nav.mindset', end: false },
  { to: '/contact', key: 'nav.contact', end: false },
] as const
