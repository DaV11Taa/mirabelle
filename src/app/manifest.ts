import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Mirabelle — Bakery & Café, Kutaisi',
    short_name: 'Mirabelle',
    start_url: '/',
    display: 'browser',
    background_color: '#f7f0e3',
    theme_color: '#661e24',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  }
}
