<script lang="ts">
 /** A person's own saved embeds. */
 import EmbedEditor, { type Stashed } from '$lib/components/builder/embed/EmbedEditor.svelte';
 import PersonalDesigns from '$lib/components/builder/personal/PersonalDesigns.svelte';
 import type { PageData } from './$types';

 const { data }: { data: PageData } = $props();
 // A plain Map on purpose: nothing renders from it, the editors read it once when they mount.
 const stash = new Map<string, Stashed>();
</script>

<PersonalDesigns
 kind="embed-builder"
 title="Embed builder"
 label="Embeds"
 about="Embeds you keep for yourself."
 none="No saved embeds yet."
 newName="Embed"
 designs={data.designs}
 install={data.install}
>
 {#snippet editor(id, ondirty)}
  <EmbedEditor guildId={null} rowId={id} {stash} {ondirty} />
 {/snippet}
</PersonalDesigns>
