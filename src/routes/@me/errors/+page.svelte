<script lang="ts">
 import { goto } from '$app/navigation';
 import { ERROR_DEFINITIONS } from '$lib/scripts/errorDefinitions.js';

 const errorDefinitions = ERROR_DEFINITIONS;

 /* Icons below are in the uno.config.ts safelist. */
 const specialCases = [
  {
   code: 418,
   icon: 'i-tabler-coffee',
   title: "I'm a teapot",
   note: 'RFC 2324 April Fools',
   message: "I'm a teapot - The server refuses to brew coffee because it is, permanently, a teapot."
  },
  {
   code: 451,
   icon: 'i-tabler-gavel',
   title: 'Unavailable For Legal Reasons',
   note: 'Content censored',
   message:
    'Unavailable For Legal Reasons - This content has been removed due to legal requirements.'
  },
  {
   code: 502,
   icon: 'i-tabler-server-2',
   title: 'Bad Gateway',
   note: 'Upstream server error',
   message: 'Bad Gateway - The server received an invalid response from an upstream server.'
  }
 ];

 let customCode = $state('');
 let customMessage = $state('');

 const triggerError = (code: number, message?: string) => {
  const params = new URLSearchParams({
   trigger: code.toString(),
   ...(message && { message })
  });
  goto(`/@me/errors?${params.toString()}`);
 };

 const triggerCustomError = () => {
  const code = parseInt(customCode);
  if (isNaN(code) || code < 100 || code > 599) {
   alert('Please enter a valid HTTP status code (100-599)');
   return;
  }
  triggerError(code, customMessage || undefined);
 };
</script>

<svelte:head>
 <title>Error Testing · Ayako Dashboard</title>
</svelte:head>

<div class="p-6 lg:p-10">
 <div class="mx-auto max-w-4xl space-y-10">
  <header>
   <p class="font-mono text-xs uppercase tracking-wide text-accent">DEV · ERROR TESTING</p>
   <h1 class="font-display text-2xl font-700 tracking-tight text-paper mt-1">Error Page Testing</h1>
   <p class="text-paper-dim mt-2 max-w-prose">
    Click any error code to trigger and view its error page. This is only visible to developers.
   </p>
   <div class="mt-4 flex items-start gap-2 rounded-md border border-warning/30 bg-warning/15 px-4 py-3">
    <span class="i-tabler-alert-triangle text-warning mt-0.5 shrink-0" aria-hidden="true"></span>
    <p class="text-sm text-paper">
     Warning: clicking these buttons will trigger actual error pages and navigate away from this
     page.
    </p>
   </div>
  </header>

  <section>
   <h2 class="text-lg font-600 text-paper">Common Error Codes</h2>
   <div class="panel mt-4 divide-y divide-line">
    {#each errorDefinitions as definition (definition.code)}
     <button
      type="button"
      onclick={() => triggerError(definition.code)}
      class="focus-ring flex w-full items-start gap-4 px-5 py-4 text-left transition-colors duration-120 first:rounded-t-lg last:rounded-b-lg hover:bg-plate-3 active:bg-plate-4"
     >
      <span class="{definition.icon} mt-0.5 shrink-0 text-paper-dim" aria-hidden="true"></span>
      <span class="w-10 shrink-0 font-mono text-sm font-500 text-accent">{definition.code}</span>
      <span class="min-w-0">
       <span class="block text-sm font-500 text-paper">{definition.title}</span>
       <span class="mt-0.5 block text-xs text-paper-dim">{definition.description}</span>
      </span>
     </button>
    {/each}
   </div>
  </section>

  <section>
   <h2 class="text-lg font-600 text-paper">Custom Error Code</h2>
   <div class="panel mt-4 p-5">
    <div class="grid gap-4 sm:grid-cols-2">
     <div>
      <label for="custom-code" class="mb-2 block text-sm font-500 text-paper-dim">
       Status Code
      </label>
      <input
       id="custom-code"
       type="number"
       bind:value={customCode}
       placeholder="e.g. 418"
       min="100"
       max="599"
       class="input-base"
      />
     </div>
     <div>
      <label for="custom-message" class="mb-2 block text-sm font-500 text-paper-dim">
       Custom Message (Optional)
      </label>
      <input
       id="custom-message"
       type="text"
       bind:value={customMessage}
       placeholder="e.g. I'm a teapot"
       class="input-base"
      />
     </div>
    </div>
    <button type="button" onclick={triggerCustomError} class="btn-primary mt-4 h-9 px-4 text-sm">
     Trigger Custom Error
    </button>
   </div>
  </section>

  <section>
   <h2 class="text-lg font-600 text-paper">Special Cases</h2>
   <div class="panel mt-4 divide-y divide-line">
    {#each specialCases as special (special.code)}
     <button
      type="button"
      onclick={() => triggerError(special.code, special.message)}
      class="focus-ring flex w-full items-start gap-4 px-5 py-4 text-left transition-colors duration-120 first:rounded-t-lg last:rounded-b-lg hover:bg-plate-3 active:bg-plate-4"
     >
      <span class="{special.icon} mt-0.5 shrink-0 text-paper-dim" aria-hidden="true"></span>
      <span class="w-10 shrink-0 font-mono text-sm font-500 text-accent">{special.code}</span>
      <span class="min-w-0">
       <span class="block text-sm font-500 text-paper">{special.title}</span>
       <span class="mt-0.5 block text-xs text-paper-dim">{special.note}</span>
      </span>
     </button>
    {/each}
   </div>
  </section>
 </div>
</div>
