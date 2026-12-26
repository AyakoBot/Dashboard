import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import adapter from '@sveltejs/adapter-cloudflare';

/** @type {import('@sveltejs/kit').Config} */
const config = {
 // Consult https://kit.svelte.dev/docs/integrations#preprocessors
 // for more information about preprocessors
 preprocess: vitePreprocess(),

 compilerOptions: {
  runes: true
 },

 kit: {
  // adapter-auto only supports some environments, see https://kit.svelte.dev/docs/adapter-auto for a list.
  // If your environment is not supported or you settled on a specific environment, switch out the adapter.
  // See https://kit.svelte.dev/docs/adapters for more information about adapters.
  adapter: adapter(),
  // The commit on Cloudflare's builds, so the metrics can name the build; elsewhere the build time.
  version: { name: process.env.WORKERS_CI_COMMIT_SHA?.slice(0, 7) },
  // Type imports of API route responses; the Dashboard has no package dependency on the Server.
  alias: {
   '@ayako/server': '../../packages/Server'
  },
  csrf: {
   trustedOrigins: ['*']
  }
 }
};

export default config;
