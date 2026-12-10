<script lang="ts">
 import makeRequest from '$lib/scripts/util/makeRequest';

 const links = [
  { label: 'API documentation', href: 'https://docs.ayakobot.com' },
  { label: 'Support server', href: 'https://support.ayakobot.com' },
  { label: 'Status page', href: 'https://status.ayakobot.com' }
 ];

 let token = $state<string | null>(null);
 let copied = $state(false);
 let generating = $state(false);
 let notice = $state('');

 const generate = async () => {
  if (generating) return;
  generating = true;
  notice = '';
  copied = false;

  const response = await makeRequest({ method: 'POST', path: '/@me/auth/generate' }, {}, fetch).catch(() => null);
  if (response?.token) token = response.token;
  else notice = 'The token could not be generated. Try again later.';
  generating = false;
 };

 const copy = async () => {
  if (!token) return;
  copied = await navigator.clipboard.writeText(token).then(
   () => true,
   () => false
  );
  if (!copied) notice = 'The token could not be copied. Select it and copy it by hand.';
 };
</script>

<svelte:head>
 <title>API access · Ayako Dashboard</title>
</svelte:head>

<div class="px-5 sm:px-8 lg:pl-6 lg:pr-14 pt-8 pb-16">
 <div class="max-w-3xl">
  <header>
   <p class="section-label">Personal · API access</p>
   <h1 class="font-display text-[2.25rem] font-600 leading-tight tracking-[-0.015em] text-paper mt-2">API access</h1>
   <p class="font-display italic text-lg text-paper-dim mt-2 max-w-prose">
    A token is shown once, when it is generated.
   </p>
  </header>

  <section class="mt-9">
   <h2 class="text-lg font-600 text-paper">Token</h2>
   {#if token}
    <div class="panel mt-3 flex flex-wrap items-center justify-between gap-3 p-4">
     <code class="min-w-0 font-mono text-sm text-paper break-all select-all">{token}</code>
     <button type="button" class="btn-secondary shrink-0 px-3.5 py-1.5 text-sm" onclick={copy}>
      {copied ? 'Copied' : 'Copy'}
     </button>
    </div>
   {/if}
   <p class="mt-3 text-sm text-paper-dim max-w-prose">Generating a token invalidates the one before it.</p>
   <button type="button" class="btn-primary mt-3 px-4 py-2 text-sm" disabled={generating} onclick={generate}>
    {generating ? 'Generating' : 'Generate a token'}
   </button>
   {#if notice}
    <p class="mt-3 text-sm text-warning" role="alert">{notice}</p>
   {/if}
  </section>

  <section class="mt-10">
   <h2 class="text-lg font-600 text-paper">Links</h2>
   <ul class="mt-3 flex flex-wrap gap-x-6 gap-y-2">
    {#each links as link (link.href)}
     <li><a class="link-quiet inline-flex items-center" href={link.href} target="_blank" rel="noopener noreferrer">{link.label}</a></li>
    {/each}
   </ul>
  </section>
 </div>
</div>
