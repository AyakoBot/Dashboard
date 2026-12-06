<script lang="ts">
 import Card from '$lib/components/generic/Card.svelte';
 import clsx from 'clsx';
 import makeRequest from '$lib/scripts/util/makeRequest';

 const openExternal = (url: string) => {
  if (typeof window === 'undefined') return;
  window.open(url, '_blank', 'noopener');
 };

 const resourceLinks = [
  {
   label: 'API Documentation',
   description: 'Comprehensive endpoint reference and usage examples',
   action: () => openExternal('https://docs.ayakobot.com'),
   icon: 'i-tabler-file-text'
  },
  {
   label: 'Developer Discord',
   description: 'Chat with the Ayako team and other integrators',
   action: () => openExternal('https://support.ayakobot.com'),
   icon: 'i-tabler-users'
  },
  {
   label: 'Status Page',
   description: 'Track incidents and maintenance windows in real-time',
   action: () => openExternal('https://status.ayakobot.com'),
   icon: 'i-tabler-chart-line'
  }
 ];

 const integrationSteps = [
  'Generate a personal API token and store it securely',
  'Add the token to your environment variables or secret manager',
  'Use the documented base URL and authenticated requests only',
  'Set up monitoring and rotate the token regularly'
 ];

 const securityRules = [
  'Rotating the token immediately invalidates the previous value.',
  'Store tokens in encrypted secrets; never embed them in client code.',
  'Contact support if you suspect a leak or unusual activity.'
 ];

 let token = $state<string | null>(null);
 let copied = $state(false);
 let isGenerating = $state(false);
 let feedback = $state<string | null>(null);
 let timeout: ReturnType<typeof setTimeout> | null = null;

 const resetTimers = () => {
  if (timeout) clearTimeout(timeout);
 };

 const generateToken = async () => {
  if (isGenerating) return;

  isGenerating = true;
  feedback = null;

  const response = await makeRequest(
   { method: 'POST', path: '/@me/auth/generate' },
   {},
   fetch
  ).catch(() => null);

  if (!response?.token) {
   feedback = 'Unable to generate a token right now. Please try again shortly.';
   isGenerating = false;
   return;
  }

  token = response.token;
  feedback = 'New token generated. Copy it now; this value is shown once.';
  copied = false;
  resetTimers();
  isGenerating = false;
 };

 const copyToken = () => {
  if (!token) return;

  navigator.clipboard.writeText(token).catch(() => null);
  copied = true;

  resetTimers();
  timeout = setTimeout(() => {
   copied = false;
   timeout = null;
  }, 1200);
 };
</script>

<svelte:head>
 <title>API Access · Ayako Dashboard</title>
</svelte:head>

<div class="p-6 lg:p-10">
 <div class="max-w-4xl space-y-10">
  <header>
   <p class="font-mono text-xs uppercase tracking-wide text-accent">Personal · Bot Settings</p>
   <h1 class="font-display text-2xl font-700 tracking-tight text-paper mt-1">API Access</h1>
   <p class="text-paper-dim mt-2 max-w-prose">
    Manage your personal API token, review integration guidelines, and explore developer
    resources.
   </p>
  </header>

  <Card title="Personal Access Token" description="Generate and manage your secret API token">
    <div class="space-y-5">
     <p class="text-sm text-paper-dim max-w-prose">
      Tokens are single-view. Copy and store yours in a secure vault after generating it.
     </p>

     <div class="flex flex-wrap items-center gap-3">
      <button
       type="button"
       class={clsx(token ? 'btn-danger-quiet h-9 px-4 text-sm' : 'btn-primary h-9 px-4 text-sm')}
       disabled={isGenerating}
       onclick={generateToken}
      >
       {isGenerating ? 'Generating…' : token ? 'Regenerate Token' : 'Generate Token'}
      </button>
      <button
       type="button"
       class="btn-link text-sm"
       onclick={() => openExternal('https://docs.ayakobot.com')}
      >
       Visit API Docs
      </button>
     </div>

     <div class="space-y-2">
      <button
       onclick={copyToken}
       onkeydown={(event) => event.key === 'Enter' && copyToken()}
       type="button"
       class="w-full rounded-md border border-line-strong bg-plate-2 px-4 py-3 text-left transition-colors duration-120 hover:border-accent focus-ring"
       aria-live="polite"
      >
       <div class="flex items-center justify-between gap-3">
        <span
         class={clsx(token ? 'font-mono text-sm text-paper break-all' : 'text-sm text-paper-faint')}
        >
         {token || 'Generate a token to reveal the value here'}
        </span>
        <span
         class={clsx(copied ? 'i-tabler-check text-success shrink-0' : 'i-tabler-clipboard text-paper-faint shrink-0')}
         aria-hidden="true"
        ></span>
       </div>
      </button>
      <p class="text-xs text-paper-faint">
       {copied ? 'Copied to clipboard.' : 'This button copies the token instantly.'}
      </p>
      {#if feedback}
       <p class="text-xs text-warning">{feedback}</p>
      {/if}
     </div>

     <div class="border-t border-line pt-4">
      <p class="section-label">Token security</p>
      <ul class="mt-3 space-y-2">
       {#each securityRules as rule (rule)}
        <li class="flex items-start gap-2 text-sm text-paper-dim">
         <span class="i-tabler-alert-triangle text-danger mt-0.5 shrink-0" aria-hidden="true"
         ></span>
         <span>{rule}</span>
        </li>
       {/each}
      </ul>
     </div>
    </div>
  </Card>

  <section class="border-t border-line pt-6">
   <h2 class="text-lg font-600 text-paper">Integration Checklist</h2>
   <p class="text-sm text-paper-dim mt-1">Keep your implementation aligned with best practices</p>
   <ul class="mt-4 space-y-3">
    {#each integrationSteps as step (step)}
     <li class="flex items-start gap-3 text-sm text-paper-dim">
      <span class="i-tabler-circle-check text-success mt-0.5 shrink-0" aria-hidden="true"></span>
      <span>{step}</span>
     </li>
    {/each}
   </ul>
  </section>

  <section class="border-t border-line pt-6">
   <h2 class="text-lg font-600 text-paper">Developer Resources</h2>
   <p class="text-sm text-paper-dim mt-1">Helpful destinations for integration success</p>
   <ul class="mt-2 divide-y divide-line">
    {#each resourceLinks as resource (resource.label)}
     <li class="flex items-center gap-4 py-4">
      <span class={clsx(resource.icon, 'text-lg text-paper-dim shrink-0')} aria-hidden="true"
      ></span>
      <div class="flex-1 min-w-0">
       <p class="text-sm font-500 text-paper">{resource.label}</p>
       <p class="text-xs text-paper-dim mt-0.5">{resource.description}</p>
      </div>
      <button type="button" class="btn-link text-sm" onclick={resource.action}>Open</button>
     </li>
    {/each}
   </ul>
  </section>
 </div>
</div>
