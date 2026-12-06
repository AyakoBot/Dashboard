<script lang="ts">
 import { enhance } from '$app/forms';
 import Switch from '$lib/components/generic/Switch.svelte';
 import { OAuth2Scopes } from 'discord-api-types/v10';
 import type { Snippet } from 'svelte';

 const { children }: { children: Snippet } = $props();

 const scopes = [
  {
   scope: OAuth2Scopes.Identify,
   name: 'Identify',
   use: 'Mandatory for Ayako to identify you',
   access: 'Basic VIEW access to your user profile. Limited to things other users can see.'
  },
  {
   scope: OAuth2Scopes.Guilds,
   name: 'Servers',
   use: 'Mandatory for Ayako to know what servers you are in and can manage',
   access:
    'Basic VIEW access to your servers. Including names, icons, banners, counts and your permissions'
  },
  {
   scope: OAuth2Scopes.ApplicationsBuildsRead,
   name: 'Read Applications',
   use: 'Lets Ayako help you set up Custom-Clients or Linked-Roles-Decorations',
   access: 'Full VIEW access to your Applications. Excluding secrets and tokens.'
  },
  {
   scope: OAuth2Scopes.ApplicationCommandsPermissionsUpdate,
   name: 'Update Command Permissions',
   use: 'Helps you easily manage Ayakos command permissions when you want to sync your rp-command permissions',
   access: 'Full WRITE access to Ayakos command permissions'
  },
  {
   scope: OAuth2Scopes.GuildsJoin,
   name: 'Join Servers',
   use: 'Lets Ayako add you to her support server.',
   access:
    'Full WRITE access to add you to any server Ayako can create invites in. We will never add you to a server without your consent. You consent to be added to the support server by allowing this scope.'
  }
 ];
</script>

<form use:enhance action="/@me?/login" method="post">
 <div class="divide-y divide-line">
  {#each scopes as scope (scope.scope)}
   <div class="py-3">
    <div class="group relative flex items-center gap-3 text-sm text-paper">
     <span class="i-tabler-info-circle shrink-0 text-paper-dim" aria-hidden="true"></span>

     <Switch
      checked
      name={scope.scope}
      title={scope.name}
      disabled={[OAuth2Scopes.Identify, OAuth2Scopes.Guilds].includes(scope.scope)}
     />

     <div
      role="tooltip"
      class="panel-2 pointer-events-none invisible absolute bottom-full left-0 z-10 mb-2 w-72 p-3 text-xs leading-relaxed text-paper-dim opacity-0 transition-opacity duration-120 ease-out group-hover:visible group-hover:opacity-100"
     >
      {scope.access}
     </div>
    </div>
    <p class="mt-1 text-xs text-paper-dim">{scope.use}</p>
   </div>
  {/each}
 </div>

 <div
  class="sticky bottom-0 -mx-5 -mb-5 mt-4 flex flex-row items-center justify-end gap-2 border-t border-line bg-plate-1 px-5 py-3 md:-mx-6 md:-mb-6 md:px-6"
 >
  {@render children()}
  <button type="submit" class="btn-primary h-9 px-4 text-sm">
   <span class="i-tabler-brand-discord" aria-hidden="true"></span>
   Log in
  </button>
 </div>
</form>
