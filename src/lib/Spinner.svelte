<script>
	let { class: className = 'h-4 w-4' } = $props();
</script>

<svg class={['animate-spin', className]} viewBox="0 0 24 24" fill="none" aria-hidden="true">
	<circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3"></circle>
	<path
		class="opacity-90"
		fill="currentColor"
		d="M4 12a8 8 0 0 1 8-8V1C5.925 1 1 5.925 1 12h3z"
	></path>
</svg>
