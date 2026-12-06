import { defineConfig } from 'vite';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import { sveltekit } from '@sveltejs/kit/vite';
import extractorSvelte from '@unocss/extractor-svelte';
import UnoCSS from '@unocss/svelte-scoped/vite';

export default defineConfig({
 // ALLOWED_USER_IDS as it was when the build ran, for deployments that set it as a build
 // variable. The runtime variable, where there is one, takes its place (see hooks.server.ts).
 define: { __ALLOWED_USER_IDS__: JSON.stringify(process.env.ALLOWED_USER_IDS ?? '') },
 server: { allowedHosts: ['dev.animekos.org'] },
 plugins: [UnoCSS({ injectReset: '' }), sveltekit(), extractorSvelte()],
 optimizeDeps: {
  include: ['string-similarity', 'marked']
 }
});
