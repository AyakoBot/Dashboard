<script lang="ts">
 /** Horizontal ink flourish, the same drawing as the Website's. Section ornament only. */
 const {
  width = 200,
  color = 'var(--plate-4)',
  class: className = ''
 }: { width?: number; color?: string; class?: string } = $props();
</script>

<svg {width} height={width * 0.11} viewBox="0 0 240 26" fill="none" aria-hidden="true" class={className}>
 <path d="M8 13 C 40 13 70 11 104 13" stroke={color} stroke-width="1.2" stroke-linecap="round" />
 <path
  d="M64 13 C 58 9 54 5 53 1 C 59 3 63 8 64 13 Z"
  stroke={color}
  stroke-width="1.1"
  stroke-linejoin="round"
 />
 <path
  d="M84 13 C 79 17 76 21 76 25 C 81 22 84 18 84 13 Z"
  stroke={color}
  stroke-width="1.1"
  stroke-linejoin="round"
 />
 <circle cx="120" cy="13" r="4.2" stroke={color} stroke-width="1.2" />
 <circle cx="120" cy="13" r="1" fill={color} />
 <path d="M232 13 C 200 13 170 11 136 13" stroke={color} stroke-width="1.2" stroke-linecap="round" />
 <path
  d="M176 13 C 182 9 186 5 187 1 C 181 3 177 8 176 13 Z"
  stroke={color}
  stroke-width="1.1"
  stroke-linejoin="round"
 />
 <path
  d="M156 13 C 161 17 164 21 164 25 C 159 22 156 18 156 13 Z"
  stroke={color}
  stroke-width="1.1"
  stroke-linejoin="round"
 />
</svg>
