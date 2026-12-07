<script lang="ts">
 /**
  * The Sprig, wilted: the same stem and leaves, its top bowed over, two leaves drooping and
  * the lowest one fallen beside it. The engraving behind an error page's title. Decorative only.
  */
 const {
  size = 132,
  color = 'var(--plate-4)',
  class: className = ''
 }: { size?: number; color?: string; class?: string } = $props();
</script>

<svg
 width={size * 0.84}
 height={size}
 viewBox="0 0 84 100"
 fill="none"
 aria-hidden="true"
 class={className}
>
 <path
  d="M33 94 C 30 72 35 48 31 30 C 28 17 37 9 46 14 C 52 18 53 26 50 33"
  stroke={color}
  stroke-width="1.7"
  stroke-linecap="round"
 />
 <path
  d="M33 58 C 43 54 50 45 52 34 C 41 37 34 47 33 58 Z"
  transform="rotate(95 33 58)"
  stroke={color}
  stroke-width="1.5"
  stroke-linejoin="round"
 />
 <path
  d="M31 40 C 23 37 17 31 15 23 C 23 25 29 32 31 40 Z"
  transform="rotate(-80 31 40)"
  stroke={color}
  stroke-width="1.4"
  stroke-linejoin="round"
 />
 <path
  d="M33 4 C 36 6 37 10 35 13 C 32 12 31 7 33 4 Z"
  transform="translate(17 29) rotate(180 33 4)"
  stroke={color}
  stroke-width="1.4"
  stroke-linejoin="round"
 />
 <path
  d="M31.5 74 C 21 71 13 62 11 51 C 22 53 30 63 31.5 74 Z"
  transform="translate(14 19) rotate(128 31.5 74)"
  stroke={color}
  stroke-width="1.5"
  stroke-linejoin="round"
 />
</svg>
