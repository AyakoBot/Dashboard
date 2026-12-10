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
   message: "I'm a teapot. The server refuses to brew coffee because it is, permanently, a teapot."
  },
  {
   code: 451,
   icon: 'i-tabler-gavel',
   title: 'Unavailable For Legal Reasons',
   note: 'Content censored',
   message:
    'Unavailable For Legal Reasons. This content has been removed due to legal requirements.'
  },
  {
   code: 502,
   icon: 'i-tabler-server-2',
   title: 'Bad Gateway',
   note: 'Upstream server error',
   message: 'Bad Gateway. The server received an invalid response from an upstream server.'
  }
 ];

 let customCode = $state('');
 let customMessage = $state('');
 let codeError = $state('');

 // Plain links, so a middle click opens the error page in a new tab.
 const errorHref = (code: number, message?: string) =>
  `/@me/errors?${new URLSearchParams({ trigger: code.toString(), ...(message && { message }) })}`;

 const triggerCustomError = (event: SubmitEvent) => {
  event.preventDefault();
  const code = parseInt(customCode);
  if (isNaN(code) || code < 100 || code > 599) {
   codeError = 'A status code lies between 100 and 599.';
   return;
  }
  codeError = '';
  goto(errorHref(code, customMessage || undefined));
 };
</script>

<svelte:head>
 <title>Error pages · Ayako Dashboard</title>
</svelte:head>

<div class="px-5 sm:px-8 lg:pl-6 lg:pr-14 pt-8 pb-16">
 <div class="max-w-4xl space-y-10">
  <header>
   <p class="section-label">Developer · Error pages</p>
   <h1 class="mt-2 font-display text-[2.25rem] font-600 leading-tight tracking-[-0.015em] text-paper">Error pages</h1>
   <p class="font-display italic text-lg text-paper-dim mt-2 max-w-prose">
    Each code opens its error page.
   </p>
  </header>

  <section>
   <h2 class="text-lg font-600 text-paper">Common Error Codes</h2>
   <div class="panel mt-4 divide-y divide-line">
    {#each errorDefinitions as definition (definition.code)}
     <a
      href={errorHref(definition.code)}
      data-sveltekit-preload-data="off"
      class="focus-ring flex w-full items-start gap-4 px-5 py-4 text-left transition-colors duration-120 first:rounded-t-lg last:rounded-b-lg hover:bg-plate-3 active:bg-plate-4"
     >
      <span class="{definition.icon} mt-0.5 shrink-0 text-paper-dim" aria-hidden="true"></span>
      <span class="w-10 shrink-0 font-mono text-sm font-500 text-accent">{definition.code}</span>
      <span class="min-w-0">
       <span class="block text-sm font-500 text-paper">{definition.title}</span>
       <span class="mt-0.5 block text-xs text-paper-dim">{definition.description}</span>
      </span>
     </a>
    {/each}
   </div>
  </section>

  <section>
   <h2 class="text-lg font-600 text-paper">Custom Error Code</h2>
   <!-- novalidate: the code check below words the range itself. -->
   <form class="panel mt-4 p-5" novalidate onsubmit={triggerCustomError}>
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
       aria-invalid={!!codeError}
       aria-describedby={codeError ? 'custom-code-error' : undefined}
       oninput={() => (codeError = '')}
      />
      {#if codeError}
       <p id="custom-code-error" class="mt-2 text-sm text-danger" role="alert">{codeError}</p>
      {/if}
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
    <button type="submit" class="btn-primary mt-4 h-9 px-4 text-sm">
     Trigger Custom Error
    </button>
   </form>
  </section>

  <section>
   <h2 class="text-lg font-600 text-paper">Special Cases</h2>
   <div class="panel mt-4 divide-y divide-line">
    {#each specialCases as special (special.code)}
     <a
      href={errorHref(special.code, special.message)}
      data-sveltekit-preload-data="off"
      class="focus-ring flex w-full items-start gap-4 px-5 py-4 text-left transition-colors duration-120 first:rounded-t-lg last:rounded-b-lg hover:bg-plate-3 active:bg-plate-4"
     >
      <span class="{special.icon} mt-0.5 shrink-0 text-paper-dim" aria-hidden="true"></span>
      <span class="w-10 shrink-0 font-mono text-sm font-500 text-accent">{special.code}</span>
      <span class="min-w-0">
       <span class="block text-sm font-500 text-paper">{special.title}</span>
       <span class="mt-0.5 block text-xs text-paper-dim">{special.note}</span>
      </span>
     </a>
    {/each}
   </div>
  </section>
 </div>
</div>
