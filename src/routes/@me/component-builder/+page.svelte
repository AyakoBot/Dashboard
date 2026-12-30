<script lang="ts">
 /** A person's own saved Components V2 messages. */
 import DesignEditor, {
  type Stashed
 } from '$lib/components/builder/components/DesignEditor.svelte';
 import PersonalDesigns from '$lib/components/builder/personal/PersonalDesigns.svelte';
 import type { PageData } from './$types';

 const { data }: { data: PageData } = $props();
 // A plain Map on purpose: nothing renders from it, the editors read it once when they mount.
 const stash = new Map<string, Stashed>();
</script>

<PersonalDesigns
 kind="component-builder"
 title="Component builder"
 label="Component messages"
 about="Component messages you keep for yourself."
 none="No saved component messages yet."
 newName="Message"
 designs={data.designs}
 install={data.install}
>
 {#snippet editor(id, ondirty)}
  <DesignEditor guildId={null} rowId={id} {stash} {ondirty} />
 {/snippet}
</PersonalDesigns>
