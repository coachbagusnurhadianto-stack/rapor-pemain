<script>
	import { goto } from '$app/navigation';

	let { players, value, path } = $props();

	let open = $state(false);
	let query = $state('');
	let activeIndex = $state(0);
	let rootEl = $state(null);
	let searchEl = $state(null);

	const selected = $derived(players.find((p) => p.id === value) ?? players[0] ?? null);
	const positionOf = (p) => String(p?.data?.['Posisi'] ?? '').trim();
	const filtered = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return players;
		return players.filter((p) => {
			const name = String(p.name ?? '').toLowerCase();
			const pos = positionOf(p).toLowerCase();
			return name.includes(q) || pos.includes(q);
		});
	});

	function openMenu() {
		open = true;
		query = '';
		const currentIdx = players.findIndex((p) => p.id === value);
		activeIndex = currentIdx >= 0 ? currentIdx : 0;
		queueMicrotask(() => searchEl?.focus());
	}

	function closeMenu() {
		open = false;
		query = '';
	}

	function selectPlayer(player) {
		closeMenu();
		if (player && player.id !== value) {
			goto(`${path}?p=${player.id}`);
		}
	}

	function handleKeydown(event) {
		if (!open) {
			if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
				event.preventDefault();
				openMenu();
			}
			return;
		}
		if (event.key === 'Escape') {
			event.preventDefault();
			closeMenu();
		} else if (event.key === 'ArrowDown') {
			event.preventDefault();
			if (filtered.length) activeIndex = (activeIndex + 1) % filtered.length;
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			if (filtered.length) activeIndex = (activeIndex - 1 + filtered.length) % filtered.length;
		} else if (event.key === 'Enter') {
			event.preventDefault();
			if (filtered[activeIndex]) selectPlayer(filtered[activeIndex]);
		}
	}

	function handleOutsideClick(event) {
		if (open && rootEl && !rootEl.contains(event.target)) {
			closeMenu();
		}
	}

	$effect(() => {
		if (activeIndex >= filtered.length) activeIndex = Math.max(0, filtered.length - 1);
	});
</script>

<svelte:window onclick={handleOutsideClick} />

<div bind:this={rootEl} class="relative min-w-0">
	<label class="label" for="player-combobox-trigger">Pemain</label>
	<button
		id="player-combobox-trigger"
		type="button"
		role="combobox"
		aria-haspopup="listbox"
		aria-expanded={open}
		aria-controls="player-combobox-list"
		onclick={() => (open ? closeMenu() : openMenu())}
		onkeydown={handleKeydown}
		class="mt-1 flex h-[46px] w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-slate-300 bg-white px-3 text-left text-base text-ink transition-colors hover:border-slate-400 focus:border-brand"
	>
		<span class="min-w-0 flex-1 truncate">
			{#if selected}
				<span class="font-medium text-ink">{selected.name}</span>
				{#if positionOf(selected)}
					<span class="ml-1.5 text-xs text-muted">· {positionOf(selected)}</span>
				{/if}
			{:else}
				<span class="text-muted">Pilih pemain</span>
			{/if}
		</span>
		<svg
			class={['h-4 w-4 shrink-0 text-muted transition-transform', open && 'rotate-180']}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<path d="m6 9 6 6 6-6" />
		</svg>
	</button>

	{#if open}
		<div class="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-lg border border-slate-300 bg-white shadow-lg">
			<div class="border-b border-slate-200 p-2">
				<div class="relative">
					<svg
						class="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-muted"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="1.75"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
					>
						<circle cx="11" cy="11" r="8" />
						<path d="m21 21-4.3-4.3" />
					</svg>
					<input
						bind:this={searchEl}
						type="search"
						placeholder="Cari nama atau posisi..."
						aria-label="Cari nama atau posisi pemain"
						bind:value={query}
						oninput={() => (activeIndex = 0)}
						onkeydown={handleKeydown}
						class="h-10 w-full rounded-md border border-slate-300 bg-white pr-3 pl-8 text-sm text-ink placeholder:text-slate-400 focus:border-brand focus:outline-none"
					/>
				</div>
			</div>

			<ul
				id="player-combobox-list"
				role="listbox"
				aria-label="Daftar pemain"
				class="max-h-64 overflow-y-auto py-1"
			>
				{#each filtered as p, i (p.id)}
					<li role="option" aria-selected={p.id === value}>
						<button
							type="button"
							onmouseenter={() => (activeIndex = i)}
							onclick={() => selectPlayer(p)}
							class={[
								'flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors',
								i === activeIndex ? 'bg-slate-100' : 'bg-white',
								p.id === value && 'font-semibold text-brand'
							]}
						>
							<span class="min-w-0 flex-1">
								<span class="block truncate text-ink">{p.name}</span>
								{#if positionOf(p)}
									<span class="block truncate text-xs font-normal text-muted">{positionOf(p)}</span>
								{/if}
							</span>
							{#if p.id === value}
								<svg
									class="h-4 w-4 shrink-0 text-brand"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
									stroke-linecap="round"
									stroke-linejoin="round"
									aria-hidden="true"
								>
									<path d="M20 6 9 17l-5-5" />
								</svg>
							{/if}
						</button>
					</li>
				{:else}
					<li class="px-3 py-4 text-center text-xs text-muted">Pemain tidak ditemukan.</li>
				{/each}
			</ul>
		</div>
	{/if}
</div>
