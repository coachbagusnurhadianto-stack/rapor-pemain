<script>
	import '../app.css';
	import { navigating, page } from '$app/state';
	import { resolveTextTheme } from '#lib/core.js';

	let { data, children } = $props();
	const menu = [['/', 'Skuad'], ['/rapor', 'Rapor'], ['/pengaturan', 'Settings']];
	const current = $derived(page.url.pathname === '/nilai' ? '/' : page.url.pathname);
	const theme = $derived(resolveTextTheme(data.settings));
</script>

<svelte:head><title>{data.settings.web}</title></svelte:head>

<div
	style:--brand={theme.brand}
	style:--on-brand={theme.onBrand}
	style:--on-brand-muted={theme.onBrandMuted}
	style:--on-brand-line={theme.onBrandLine}
	style:--club={theme.club}
	style:--on-club={theme.onClub}
	style:--ink={theme.ink}
	style:--muted={theme.muted}
>
	{#if navigating.to}
		<div
			role="status"
			aria-label="Memuat halaman"
			class="fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-brand/20 print:hidden"
		>
			<div class="h-full w-1/2 animate-pulse bg-club"></div>
		</div>
	{/if}
	{#if data.loggedIn}
		<nav class="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] print:hidden">
			<div class="mx-auto grid max-w-xl grid-cols-3">
				{#each menu as [href, text]}
					<a {href} aria-current={current === href ? 'page' : undefined} class={['font-display border-t-4 py-3.5 text-center text-lg font-semibold', current === href ? 'border-club text-brand' : 'border-transparent text-slate-500']}>{text}</a>
				{/each}
			</div>
		</nav>
	{/if}
	<main
		class={data.loggedIn
			? 'mx-auto min-h-dvh max-w-xl bg-white pb-24 print:min-h-0 print:max-w-none print:pb-0'
			: 'min-h-dvh print:min-h-0'}
	>
		{@render children()}
	</main>
</div>
