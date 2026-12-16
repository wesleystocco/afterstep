import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: { sizes: [512], padding: 0.2, resizeOptions: { background: '#090A0C' } },
    apple: { sizes: [180], padding: 0.15, resizeOptions: { background: '#090A0C' } },
  },
  images: ['public/logo.svg'],
});
