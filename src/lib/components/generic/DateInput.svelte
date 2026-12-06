<script lang="ts">
 const {
  min = new Date(),
  max,
  value = $bindable(new Date()),
  id,
  name,
  width = 'fit',
  required,
  placeholder,
  label
 }: {
  min?: Date;
  max?: Date;
  value?: Date;
  id: string;
  name: string;
  width?: 'full' | 'fit';
  required?: boolean;
  placeholder?: string;
  label: string;
 } = $props();
</script>

<div class:w-fit={width === 'fit'} class:w-full={width === 'full'}>
 <label for={id} class="block text-sm font-500 text-paper-dim mb-1.5">
  {label}
  {#if required}
   <span class="text-danger" aria-label="required">*</span>
  {/if}
 </label>

 <!-- Display-only value: user edits reach the server via native form submission under `name`. -->
 <input
  type="date"
  {id}
  {name}
  value={value.toLocaleDateString('en-CA')}
  min={min.toLocaleDateString('en-CA')}
  max={max?.toLocaleDateString('en-CA')}
  {required}
  {placeholder}
  class="input-base font-mono text-sm"
 />
</div>
