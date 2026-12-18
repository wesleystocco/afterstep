import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    // Sem paleta reduzida: o degradê do fundo virava manchas no ícone do iPhone.
    png: { compressionLevel: 9, palette: false },
    maskable: { sizes: [512], padding: 0, resizeOptions: { background: '#090A0C' } },
    apple: { sizes: [180], padding: 0, resizeOptions: { background: '#090A0C' } },
  },
  images: ['public/logo.svg'],
});
