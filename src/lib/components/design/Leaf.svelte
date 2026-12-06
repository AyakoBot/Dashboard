<script lang="ts">
 /**
  * The status mark of the dashboard. `grown` = running, `bud` = unfinished, `out` = not set up
  * or absent, `node` = a plain point on a stem when the state is not known.
  * Always paired with text: the mark alone never carries meaning.
  */
 const { state = 'node', class: className = '' }: {
  state?: 'grown' | 'bud' | 'out' | 'node';
  class?: string;
 } = $props();
</script>

<i aria-hidden="true" class="leaf {state} {className}"></i>

<style>
 .leaf {
  display: inline-block;
  flex: none;
  width: 11px;
  height: 11px;
  border-radius: 0 70% 0 70%;
  transform: rotate(-58deg);
  background: var(--leaf-soft);
 }
 .out {
  background: none;
  border: 1.4px solid rgba(147, 168, 119, 0.65);
 }
 .bud {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  transform: none;
  background: var(--gold-soft);
 }
 .node {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  transform: none;
  background: var(--plate-0);
  border: 1.5px solid var(--plate-4);
 }
</style>
