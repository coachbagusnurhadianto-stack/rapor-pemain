<script>
	let { title, children, logo = '' } = $props();
</script>

<header class="relative overflow-hidden bg-brand px-6 py-6 text-on-brand print:hidden">
	<div class="bg-club absolute -top-6 -right-7 h-[150%] w-16 rotate-[24deg]" aria-hidden="true"></div>
	<div class="relative">
		{#if logo}<img src={logo} alt="Logo" class="mb-3 h-14 w-14 object-contain" />{/if}
		<h1 class="font-display max-w-[85%] text-5xl leading-[0.95] font-bold break-words">{title}</h1>
		<div class="mt-2 text-sm text-on-brand-muted">{@render children?.()}</div>
	</div>
</header>
