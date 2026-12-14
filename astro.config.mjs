// @ts-check
import { defineConfig, envField } from 'astro/config';
import svelte from '@astrojs/svelte';
import vercel from '@astrojs/vercel';
import tailwindcss from '@tailwindcss/vite';

const secret = () => envField.string({ context: 'server', access: 'secret', optional: true });

export default defineConfig({
  // todas las páginas siguen siendo estáticas; solo /api/* corre como función en Vercel
  output: 'static',
  adapter: vercel(),
  trailingSlash: 'always',
  integrations: [svelte()],
  devToolbar: { enabled: false },
  vite: { plugins: [tailwindcss()] },
  // permite abrir `astro dev` y `astro preview` a través de un túnel de ngrok
  server: { allowedHosts: ['.ngrok-free.app', '.ngrok.app', '.ngrok.io'] },
  env: {
    schema: {
      // cuenta con GitHub y progreso en Turso; sin ellas el sitio funciona igual, solo en local
      GITHUB_CLIENT_ID: secret(),
      GITHUB_CLIENT_SECRET: secret(),
      TURSO_DATABASE_URL: secret(),
      TURSO_AUTH_TOKEN: secret(),
    },
  },
});
