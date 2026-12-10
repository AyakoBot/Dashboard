import presetRemToPx from '@unocss/preset-rem-to-px';
import { defineConfig, presetIcons, presetUno } from 'unocss';

/**
 * "Folio" design system, the dashboard side of the Website's "Herbarium Folio".
 * See DESIGN.md (normative) and /@me/designs.
 *
 * The Website is paper pages with occasional green plates; the dashboard is the deep-green
 * plate (plate-0..4 surfaces, paper text) with the chat as the one paper sheet laid on it
 * (sheet-*, quill-*, petal, leaf).
 *
 * LAW for agents editing this file:
 * - These are the ONLY colours of the app, contrast-checked as documented in DESIGN.md §1.
 *   Never add a colour without updating DESIGN.md and /@me/designs in the same change.
 * - Global tokens, keyframes and the --un-* transform defaults live in src/routes/main.css,
 *   NOT in Uno preflights: @unocss/svelte-scoped emits an empty global block in production.
 * - The safelist exists ONLY for icon names built from runtime data.
 */
export default defineConfig({
 safelist: [
  // Icons referenced from data objects (sidebar/category/nav definitions).
  'i-tabler-layout-dashboard',
  'i-tabler-bell',
  'i-tabler-bell-plus',
  'i-tabler-terminal-2',
  'i-tabler-link',
  'i-tabler-link-plus',
  'i-tabler-palette',
  'i-tabler-settings',
  'i-tabler-settings-cog',
  'i-tabler-search',
  'i-tabler-chevron-right',
  'i-tabler-chevron-left',
  'i-tabler-chevron-down',
  'i-tabler-chevron-up',
  'i-tabler-menu-2',
  'i-tabler-x',
  'i-tabler-grid-dots',
  'i-tabler-logout',
  'i-tabler-login',
  'i-tabler-home',
  'i-tabler-home-2',
  'i-tabler-file-text',
  'i-tabler-key',
  'i-tabler-crown',
  'i-tabler-shield-check',
  'i-tabler-users',
  'i-tabler-star',
  'i-tabler-star-filled',
  'i-tabler-clipboard',
  'i-tabler-arrow-left',
  'i-tabler-arrow-up',
  'i-tabler-lock',
  'i-tabler-ghost-2',
  'i-tabler-exclamation-circle',
  'i-tabler-shield-x',
  'i-tabler-clock-pause',
  'i-tabler-server-off',
  'i-tabler-server-2',
  'i-tabler-tool',
  'i-tabler-bug',
  'i-tabler-alert-triangle',
  'i-tabler-info-circle',
  'i-tabler-coffee',
  'i-tabler-gavel',
  'i-tabler-heart-filled',
  'i-tabler-code',
  'i-tabler-check',
  'i-tabler-chart-line',
  'i-tabler-swords',
  'i-tabler-user-off',
  'i-tabler-device-floppy',
  'i-tabler-loader-2',
  'i-tabler-circle-check',
  'i-tabler-ban',
  'i-tabler-scale',
  'i-tabler-shield',
  'i-tabler-trophy',
  'i-tabler-thumb-up',
  'i-tabler-user-check',
  'i-tabler-robot',
  'i-tabler-help',
  'i-tabler-ticket',
  'i-tabler-eye-off',
  'i-tabler-clock',
  'i-tabler-bulb',
  'i-tabler-heart',
  'i-tabler-microphone',
  'i-tabler-user-pause',
  'i-tabler-hash',
  'i-tabler-award',
  'i-tabler-list-check',
  'i-tabler-shield-lock',
  'i-tabler-virus',
  'i-tabler-hammer',
  'i-tabler-text-wrap',
  'i-tabler-link-off',
  'i-tabler-list',
  'i-tabler-rocket',
  'i-tabler-gift',
  'i-tabler-shopping-cart',
  'i-tabler-package',
  'i-tabler-user-plus',
  'i-tabler-user-cog',
  'i-tabler-separator-horizontal',
  'i-tabler-pin',
  'i-tabler-mood-smile',
  'i-tabler-square',
  'i-tabler-volume',
  'i-tabler-folder',
  'i-tabler-messages',
  'i-tabler-trending-up',
  'i-tabler-message',
  'i-tabler-user-x',
  'i-tabler-search-off',
  'i-tabler-wifi-off',
  'i-tabler-package-off'
 ],
 theme: {
  breakpoints: {
   xs: '475px',
   sm: '640px',
   md: '768px',
   lg: '1024px',
   xl: '1280px',
   '2xl': '1536px'
  },
  fontFamily: {
   sans: "'Spectral', Georgia, 'Times New Roman', serif",
   display: "'Fraunces', Georgia, 'Times New Roman', serif",
   mono: "'IBM Plex Mono', 'Courier New', monospace",
   hand: "'Caveat', 'Segoe Script', cursive"
  },
  colors: {
   /* Plate: the dashboard ground (deep green, the Website's plate family) */
   'plate-0': '#22372b' /* page */,
   'plate-1': '#1b2d23' /* raised: rail, sidebars, bars */,
   'plate-2': '#2a4335' /* panel and input fill */,
   'plate-3': '#33503e' /* hover fill */,
   'plate-4': '#4a6a52' /* pressed fill, hairlines */,
   line: '#4a6a52b3' /* plate-4 @ 70%, decorative hairlines */,
   'line-strong': '#7d9a7f' /* input borders, 4.1:1 on plate-0 */,

   /* Text on plate */
   paper: '#f6efdf' /* 11.1:1 on plate-0 */,
   'paper-dim': '#cfcdbb' /* 7.9:1 */,
   'paper-faint': '#a3b48c' /* 5.7:1, labels and placeholders */,

   /* The accent on plate: petal, lightened for the dark ground */
   accent: '#e0a48f' /* 6.0:1 on plate-0, and plate-0 text on it 6.0:1 */,
   'accent-bright': '#ecbcab',
   'accent-deep': '#c98a74',

   /* Semantics on plate: text, icon and border tints only */
   success: '#a9c98c',
   warning: '#dcb860',
   danger: '#f2937f',
   info: '#9cc5cf',

   /* Sheet: the paper the chat, slips and cards are drawn on (the Website's paper family) */
   sheet: '#f6efdf',
   'sheet-warm': '#f0e5cc',
   'sheet-deep': '#e6d7b4',
   quill: '#2c2618' /* 13.1:1 on sheet */,
   'quill-soft': '#6b5f45' /* 5.5:1 on sheet */,
   'quill-faint': '#a3967a' /* decorative only, 2.6:1 */,
   petal: '#b3543f' /* ornament and large text only */,
   'petal-ink': '#a04534' /* primary button fill and small petal text; sheet on it 5.4:1 */,
   'petal-deep': '#8a3a2b',
   'petal-soft': '#d99f8c',
   leaf: '#5d7a48',
   'leaf-soft': '#93a877',
   moss: '#2f4a33' /* 8.5:1 on sheet; focus ring on paper */,
   gold: '#a8842f',
   'gold-soft': '#cfa955',

   /* Discord brand: the "Continue with Discord" OAuth button ONLY */
   blurple: '#5865f2',
   'blurple-deep': '#4752c4'
  }
 },
 shortcuts: {
  /* Focus: the only ring on plate (sheet surfaces override it to moss in main.css) */
  'focus-ring':
   'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-plate-0',

  /* Buttons on plate: leaf-cut corners, the Website's button silhouette at tool size */
  'btn-base':
   'inline-flex items-center justify-center gap-2 rounded-[0.35rem_1rem_0.35rem_1rem] font-display font-600 select-none transition-colors duration-200 focus-ring disabled:opacity-45 disabled:cursor-not-allowed active:translate-y-[0.5px]',
  'btn-primary': 'btn-base bg-accent text-plate-0 hover:bg-accent-bright active:bg-accent-deep',
  'btn-secondary':
   'btn-base bg-plate-3 text-paper border border-line hover:bg-plate-4 active:bg-plate-4',
  'btn-ghost':
   'btn-base font-sans font-500 text-paper-dim hover:text-paper hover:bg-plate-3 active:bg-plate-4',
  'btn-danger-solid': 'btn-base bg-danger text-plate-0 hover:opacity-90',
  'btn-danger-quiet':
   'btn-base text-danger border border-line hover:border-danger hover:bg-plate-3',
  'btn-link':
   'text-accent hover:text-accent-bright underline underline-offset-3 transition-colors duration-200 focus-ring rounded-sm',

  /* Buttons on sheet (chat, slips, cards) */
  'btn-petal':
   'inline-flex items-center justify-center gap-2 font-display font-600 text-sheet bg-petal-ink rounded-[1.5rem_0.45rem_1.5rem_0.45rem] shadow-[0_4px_0_rgba(44,38,24,0.22)] transition-all duration-300 hover:bg-petal-deep hover:-translate-y-0.5 active:translate-y-0 active:shadow-[0_2px_0_rgba(44,38,24,0.22)] disabled:opacity-50 disabled:cursor-not-allowed disabled:translate-y-0',
  'btn-quill':
   'inline-flex items-center justify-center gap-2 font-display font-600 text-quill border-[1.5px] border-quill rounded-[0.45rem_1.5rem_0.45rem_1.5rem] transition-all duration-300 hover:bg-quill hover:text-sheet hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 disabled:cursor-not-allowed disabled:translate-y-0',
  'link-quiet':
   'text-paper-faint hover:text-paper pb-0.5 bg-[linear-gradient(var(--accent),var(--accent))] bg-[length:0%_1.5px] bg-no-repeat bg-[position:0_100%] [transition:background-size_0.35s_var(--ease-organic),color_0.3s] hover:bg-[length:100%_1.5px]',
  'link-quill':
   'text-quill-soft hover:text-petal-ink pb-0.5 bg-[linear-gradient(var(--petal),var(--petal))] bg-[length:0%_1.5px] bg-no-repeat bg-[position:0_100%] [transition:background-size_0.35s_var(--ease-organic),color_0.3s] hover:bg-[length:100%_1.5px]',

  /* Inputs */
  'input-base':
   'w-full rounded-[0.35rem_0.8rem_0.35rem_0.8rem] bg-plate-2 border border-line-strong text-paper placeholder:text-paper-faint px-3 py-2 transition-colors duration-200 ease-[var(--ease-organic)] @hover:not-focus-within:not-disabled:[&:not([aria-invalid=true])]:border-paper-faint focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent disabled:opacity-45 disabled:cursor-not-allowed',
  'input-sheet':
   'w-full bg-sheet border-[1.5px] border-quill/25 rounded-[0.4rem_0.9rem_0.4rem_0.9rem] px-3 py-2 text-quill placeholder:text-quill-soft transition-colors duration-300 focus:border-leaf focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed',

  /* Surfaces */
  panel: 'bg-plate-1 border border-line rounded-[0.4rem_1.2rem_0.5rem_1.4rem]',
  'panel-2': 'bg-plate-2 border border-line rounded-[0.4rem_1.2rem_0.5rem_1.4rem]',
  hairline: 'border-line',
  /* A paper slip pinned to the plate: hand-cut corners, pressed shadow */
  slip:
   'bg-sheet-warm text-quill border border-quill/15 rounded-[0.4rem_1.2rem_0.5rem_1.4rem] shadow-[0_2px_4px_rgba(0,0,0,0.22),0_10px_22px_rgba(0,0,0,0.26)]',
  /* A card on the sheet */
  'card-sheet':
   'bg-sheet-warm text-quill border border-quill/15 rounded-[0.4rem_1.2rem_0.5rem_1.4rem] shadow-[0_1px_2px_rgba(44,38,24,0.08),0_6px_18px_rgba(44,38,24,0.12)]',

  /* Type helpers */
  'section-label':
   'font-mono text-[0.6875rem] font-500 uppercase tracking-[0.16em] text-paper-faint',
  'label-sheet': 'font-mono text-[0.6875rem] font-500 uppercase tracking-[0.16em] text-quill-soft',
  annotation: 'font-hand text-xl text-quill-soft',
  chip: 'font-mono text-[0.82em] text-paper-dim bg-plate-3 rounded-sm px-1.5 py-px whitespace-nowrap',
  'chip-sheet': 'font-mono text-[0.82em] text-quill bg-sheet-deep rounded-sm px-1.5 py-px whitespace-nowrap',
  'kbd-key':
   'inline-flex items-center justify-center min-w-5 px-1.5 py-0.5 rounded-sm bg-plate-3 border border-line text-xs font-mono text-paper-dim'
 },
 rules: [
  /* Overlay panel shadow */
  ['shadow-overlay', { 'box-shadow': '0 16px 48px rgba(0, 0, 0, 0.5)' }]
 ],
 /* No `transformers` here: @unocss/svelte-scoped rejects them (it supports
  * --at-apply in <style> blocks natively; use cssFileTransformers for .css files). */
 content: {
  pipeline: {
   include: [/\.(vue|svelte|[jt]sx|mdx?|astro|elm|php|phtml|html)($|\?)/, 'src/**/*.{js,ts}']
  }
 },
 presets: [presetRemToPx(), presetUno(), presetIcons({ scale: 1.2 })]
});
