<script lang="ts">
 const {
  min,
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

 const hhmm = (d: Date) =>
  `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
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
  type="time"
  {id}
  {name}
  value={hhmm(value)}
  min={min ? hhmm(min) : undefined}
  max={max ? hhmm(max) : undefined}
  {required}
  {placeholder}
  class="input-base font-mono text-sm"
 />
</div>
