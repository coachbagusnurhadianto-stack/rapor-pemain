<script>
	import '../app.css';
	import { page } from '$app/state';

	let { data, children } = $props();
	const menu = [['/', 'Skuad'], ['/rapor', 'Rapor'], ['/pengaturan', 'Atur']];
	const current = $derived(page.url.pathname === '/nilai' ? '/' : page.url.pathname);
</script>

<svelte:head><title>{data.settings.web}</title></svelte:head>

<div style:--brand={data.settings.color}>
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
			? 'mx-auto min-h-dvh max-w-xl bg-white pb-24 print:max-w-none print:pb-0'
			: 'min-h-dvh'}
	>
		{@render children()}
	</main>
</div>
