<script>
	import '../app.css';
	import { navigating, page } from '$app/state';
	import Spinner from '#lib/Spinner.svelte';
	import { toast } from '#lib/toast.svelte.js';
	import { resolveTextTheme } from '#lib/core.js';

	let { data, children } = $props();
	const menu = [['/', 'Skuad'], ['/rapor', 'Rapor'], ['/pengaturan', 'Settings']];
	const current = $derived(page.url.pathname === '/nilai' ? '/' : page.url.pathname);
	const theme = $derived(resolveTextTheme(data.settings));

	let showLoadingPill = $state(false);
	let lastFormRef = null;

	// Tampilkan badge "Memuat..." hanya jika pindah halaman > 200ms agar transisi cepat tidak berkedip
	$effect(() => {
		if (!navigating.to) {
			showLoadingPill = false;
			return;
		}
		const timer = setTimeout(() => {
			showLoadingPill = true;
		}, 200);
		return () => clearTimeout(timer);
	});

	// Munculkan toast otomatis untuk setiap hasil form (sukses / error)
	$effect(() => {
		const f = page.form;
		if (!f || f === lastFormRef) return;
		lastFormRef = f;
		if (f.error) toast.error(f.error);
		else if (f.message) toast.success(f.message);
	});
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
			class="fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-brand/15 print:hidden"
		>
			<div class="animate-progress h-full w-1/3 bg-club"></div>
		</div>
	{/if}

	{#if showLoadingPill}
		<div
			role="status"
			aria-live="polite"
			class="fixed top-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-slate-200 bg-white/95 px-3.5 py-1.5 text-xs font-semibold text-ink shadow-md backdrop-blur-sm print:hidden"
		>
			<Spinner class="h-3.5 w-3.5 text-brand" />
			<span>Memuat...</span>
		</div>
	{/if}

	{#if toast.current}
		<div
			class={[
				'pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4 print:hidden',
				data.loggedIn
					? 'bottom-[calc(4.5rem+env(safe-area-inset-bottom))]'
					: 'bottom-[calc(1rem+env(safe-area-inset-bottom))]'
			]}
		>
			<div
				role={toast.current.tone === 'error' ? 'alert' : 'status'}
				aria-live={toast.current.tone === 'error' ? 'assertive' : 'polite'}
				class={[
					'animate-toast-in pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm shadow-lg',
					toast.current.tone === 'error'
						? 'border-red-300 bg-red-50 text-red-800'
						: toast.current.tone === 'success'
							? 'border-emerald-300 bg-emerald-50 text-emerald-900'
							: 'border-slate-300 bg-white text-ink'
				]}
			>
				<span class="min-w-0 flex-1 leading-snug">{toast.current.message}</span>
				<button
					type="button"
					aria-label="Tutup notifikasi"
					onclick={() => toast.dismiss()}
					class="-my-0.5 -mr-1 shrink-0 cursor-pointer rounded px-1.5 py-0.5 text-base leading-none opacity-60 hover:opacity-100"
				>
					×
				</button>
			</div>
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
