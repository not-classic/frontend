/** Navigation principale (EF-03), traduite : accueil, boutique, studio, mentalité, événements (ajout client), contact. */
export const NAV_ITEMS = [
  { to: '/', key: 'nav.home', end: true },
  { to: '/shop', key: 'nav.shop', end: false },
  { to: '/studio', key: 'nav.studio', end: false },
  { to: '/mindset', key: 'nav.mindset', end: false },
  { to: '/events', key: 'nav.events', end: false },
  { to: '/contact', key: 'nav.contact', end: false },
] as const
