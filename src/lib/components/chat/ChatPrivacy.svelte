<script lang="ts">
 /**
  * What the setup chat shares, laid over the chat until the user agrees. The lists follow the
  * Server's assistant (its tools in mcp.ts, its storage in store.ts) and change with it.
  */
 import Tape from '$lib/components/design/Tape.svelte';

 const { onagree }: { onagree: () => void } = $props();

 let agree = $state<HTMLButtonElement>();
 // Below lg the Chat view is opened on purpose, so Agree takes focus. From lg up the sheet is
 // always beside the page: a stray Enter must not agree unread.
 $effect(() => {
  if (!matchMedia('(min-width: 1024px)').matches) agree?.focus();
 });

 const sent = [
  'What you type in the chat',
  "This server's ID and its Ayako settings, with stored texts and images as they are",
  'Names and IDs of the channels you can see, and of the roles',
  'Your time zone'
 ];
 const kept = [
  'Your Discord account: name, ID and sign-in',
  'Members chosen in settings, and the member list',
  'Bot tokens and bot secrets',
  "Messages from the server's channels"
 ];
</script>

<div class="absolute inset-0 z-10 flex overflow-y-auto p-5 bg-sheet/90">
 <div role="dialog" aria-labelledby="chat-privacy-title" class="card-sheet relative m-auto w-full max-w-sm px-5 py-4.5">
  <Tape class="-top-2.5 left-8" angle={-4} />
  <h2 id="chat-privacy-title" class="font-display text-xl font-600 leading-snug">Before you use the chat</h2>
  <p class="mt-1.5 text-[0.95rem] leading-normal text-quill-soft">An AI model run by DeepSeek in China answers here.</p>

  <h3 class="label-sheet mt-4">Sent to DeepSeek</h3>
  <ul class="mt-1.5 pl-4.5 list-disc marker:text-quill-soft text-[0.95rem] leading-normal">
   {#each sent as line (line)}<li>{line}</li>{/each}
  </ul>

  <h3 class="label-sheet mt-4">Never sent</h3>
  <ul class="mt-1.5 pl-4.5 list-disc marker:text-quill-soft text-[0.95rem] leading-normal">
   {#each kept as line (line)}<li>{line}</li>{/each}
  </ul>

  <p class="mt-4 text-[0.95rem] leading-normal text-quill-soft">The conversation stays here for 1 day after its last message. Ayako's developer can read it.</p>
  <p class="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[0.95rem] leading-normal">
   <a href="https://ayakobot.com/privacy" target="_blank" rel="noopener noreferrer" class="text-petal-ink underline decoration-petal/50 underline-offset-3 hover:decoration-petal">Ayako's privacy policy</a>
   <a href="https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html" target="_blank" rel="noopener noreferrer" class="text-petal-ink underline decoration-petal/50 underline-offset-3 hover:decoration-petal">DeepSeek's privacy policy</a>
  </p>

  <button bind:this={agree} type="button" class="btn-petal mt-4 min-h-10 px-5 text-base" onclick={onagree}>
   Agree and open the chat
  </button>
 </div>
</div>
