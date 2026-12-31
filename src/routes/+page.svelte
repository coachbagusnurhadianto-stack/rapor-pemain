<script>
	import Hero from '#lib/Hero.svelte';
	import Spinner from '#lib/Spinner.svelte';
	import { toast } from '#lib/toast.svelte.js';
	import { enhance } from '$app/forms';
	import { GROUPS, groupOf, initials, lines } from '#lib/core.js';

	let { data, form } = $props();
	let search = $state('');
	let editing = $state(null);
	let panel = $state('');
	let formError = $state('');
	let saving = $state(false);
	let deletingId = $state('');

	// Multi-select (hold row to select)
	let selectedIds = $state([]);
	let bulkDeleting = $state(false);
	let holdTimer = null;
	let holdStart = null;
	let suppressClickId = '';

	const fields = $derived(lines(data.settings.fields));
	const sports = $derived(Object.keys(data.settings.sports));
	const shown = $derived(data.players.filter((p) => p.name.toLowerCase().includes(search.toLowerCase())));
	const selecting = $derived(selectedIds.length > 0);
	const allShownSelected = $derived(shown.length > 0 && shown.every((p) => selectedIds.includes(p.id)));

	const groups = $derived(
		[...new Set([...GROUPS, ...sports])]
			.map((name) => [name, shown.filter((p) => groupOf(p) === name)])
			.filter(([, list]) => list.length)
	);
	const assessed = $derived(data.players.filter((p) => p.assessed).length);

	const clearSelection = () => {
		selectedIds = [];
	};

	const toggleSelect = (id) => {
		if (selectedIds.includes(id)) {
			selectedIds = selectedIds.filter((item) => item !== id);
		} else {
			selectedIds = [...selectedIds, id];
		}
	};

	const toggleSelectAll = () => {
		if (allShownSelected) {
			const shownSet = new Set(shown.map((p) => p.id));
			selectedIds = selectedIds.filter((id) => !shownSet.has(id));
		} else {
			selectedIds = [...new Set([...selectedIds, ...shown.map((p) => p.id)])];
		}
	};

	const cancelHold = () => {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = null;
		}
		holdStart = null;
	};

	const onRowPointerDown = (event, id) => {
		if (event.button !== undefined && event.button !== 0) return;
		cancelHold();
		holdStart = { x: event.clientX, y: event.clientY };
		holdTimer = setTimeout(() => {
			holdTimer = null;
			suppressClickId = id;
			if (!selectedIds.includes(id)) {
				selectedIds = [...selectedIds, id];
			}
			navigator.vibrate?.(15);
		}, 450);
	};

	const onRowPointerMove = (event) => {
		if (!holdStart || !holdTimer) return;
		const dx = Math.abs(event.clientX - holdStart.x);
		const dy = Math.abs(event.clientY - holdStart.y);
		if (dx > 10 || dy > 10) cancelHold();
	};

	const onSummaryClick = (event, id) => {
		if (suppressClickId === id) {
			event.preventDefault();
			suppressClickId = '';
			return;
		}
		if (selecting) {
			event.preventDefault();
			toggleSelect(id);
		}
	};

	const open = (player) => {
		editing = player;
		panel = 'form';
		formError = '';
		window.scrollTo({ top: 0, behavior: 'smooth' });
	};
	const submitPlayer = ({ formData, cancel }) => {
		formError = '';
		if (!String(formData.get('name') ?? '').trim()) {
			formError = 'Nama lengkap wajib diisi.';
			cancel();
			return;
		}
		saving = true;
		return async ({ result, update }) => {
			saving = false;
			await update({ reset: result.type === 'success' });
			if (result.type === 'success') panel = '';
		};
	};
	const submitBulk = ({ formData, cancel }) => {
		formError = '';
		const text = String(formData.get('list') ?? '').trim();
		const file = formData.get('file');
		if (!text && (!(file instanceof File) || !file.size)) {
			formError = 'Isi daftar pemain atau pilih file Excel (.xlsx) / CSV terlebih dahulu.';
			cancel();
			return;
		}
		if (file instanceof File && file.size) {
			const name = file.name.toLowerCase();
			if (!name.endsWith('.xlsx') && !name.endsWith('.csv') && !name.endsWith('.txt')) {
				formError = 'Format file harus .xlsx, .csv, atau .txt.';
				cancel();
				return;
			}
			if (file.size > 5 * 1024 * 1024) {
				formError = 'Ukuran file maksimal 5 MB.';
				cancel();
				return;
			}
		}
		saving = true;
		return async ({ result, update }) => {
			saving = false;
			await update({ reset: result.type === 'success' });
			if (result.type === 'success') panel = '';
		};
	};
	const submitDelete = (player) => ({ cancel }) => {
		if (!confirm(`Hapus ${player.name} beserta penilaiannya?`)) {
			cancel();
			return;
		}
		deletingId = player.id;
		return async ({ result, update }) => {
			deletingId = '';
			if (result.type === 'success' && editing?.id === player.id) {
				panel = '';
				editing = null;
			}
			if (result.type === 'success') {
				selectedIds = selectedIds.filter((id) => id !== player.id);
			}
			await update();
		};
	};
	const submitDeleteMany = ({ cancel }) => {
		if (!selectedIds.length) {
			cancel();
			return;
		}
		if (!confirm(`Hapus ${selectedIds.length} pemain terpilih beserta seluruh penilaiannya?`)) {
			cancel();
			return;
		}
		bulkDeleting = true;
		return async ({ result, update }) => {
			bulkDeleting = false;
			if (result.type === 'success') {
				selectedIds = [];
			}
			await update();
		};
	};
</script>

<Hero title={data.settings.club || data.settings.web} logo={data.settings.logo}>
	{data.settings.web}<br />{assessed} dari {data.players.length} pemain sudah dinilai
</Hero>

<div class="space-y-4 p-4">
<div class="flex gap-2">
	<input class="input mt-0 min-w-0 flex-1" type="search" aria-label="Cari nama pemain" placeholder="Cari nama pemain" bind:value={search} />
	<button class="btn" onclick={() => { panel = panel === 'bulk' ? '' : 'bulk'; formError = ''; }}>Import</button>
	<button class="btn-primary" onclick={() => open(null)}>Tambah</button>
</div>

{#if formError || form?.error}<p role="alert" class="card border-red-300 bg-red-50 text-sm text-red-700">{formError || form?.error}</p>{/if}
{#if form?.message}<p role="status" class="card border-emerald-300 bg-emerald-50 text-sm text-emerald-800">{form.message}</p>{/if}

{#if panel === 'form'}
	{#key editing?.id}
		<div class="card space-y-4">
			<div class="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
				<h2 class="title">{editing ? `Edit pemain: ${editing.name}` : 'Tambah pemain'}</h2>
				<button type="button" class="btn px-3 py-1 text-xs" disabled={saving} onclick={() => { panel = ''; editing = null; }}>Tutup</button>
			</div>

			<form method="POST" action="?/save" novalidate {@attach enhance(submitPlayer)} class="grid gap-3 sm:grid-cols-2">
				<input type="hidden" name="id" value={editing?.id ?? ''} />
				<label class="label">Nama Lengkap <span class="text-club">*</span><input class="input" name="name" required value={editing?.name ?? ''} oninput={() => (formError = '')} /></label>
				<label class="label">Cabang Olahraga
					<select class="input" name="sport" value={editing?.sport ?? sports[0]}>
						{#each sports as s}<option>{s}</option>{/each}
					</select>
				</label>
				{#each fields as field, i}
					<label class="label">{field}<input class="input" name="field{i}" value={editing?.data[field] ?? ''} /></label>
				{/each}
				<div class="flex flex-wrap items-center gap-2 pt-1 sm:col-span-2">
					<button type="submit" disabled={saving} class="btn-primary disabled:opacity-60">
						{#if saving}<Spinner /><span>Menyimpan...</span>{:else}{editing ? 'Simpan perubahan' : 'Simpan pemain'}{/if}
					</button>
					<button type="button" class="btn" disabled={saving} onclick={() => { panel = ''; editing = null; }}>Batal</button>
				</div>
			</form>

			{#if editing}
				<form method="POST" action="?/delete" {@attach enhance(submitDelete(editing))} class="border-t border-slate-200 pt-3">
					<input type="hidden" name="id" value={editing.id} />
					<button type="submit" disabled={deletingId === editing.id} class="btn-danger px-2 disabled:opacity-60">
						{#if deletingId === editing.id}<Spinner /><span>Menghapus...</span>{:else}Hapus pemain{/if}
					</button>
				</form>
			{/if}
		</div>
	{/key}
{:else if panel === 'bulk'}
	<form method="POST" action="?/bulk" enctype="multipart/form-data" novalidate {@attach enhance(submitBulk)} class="card space-y-3">
		<div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
			<h2 class="title">Import pemain (.xlsx / .csv)</h2>
			<a class="btn shrink-0 px-3 py-1.5 text-xs" href="/template-pemain" download data-sveltekit-reload onclick={() => toast.info('Menyiapkan template Excel...')}>Unduh template (.xlsx)</a>
		</div>
		<p class="text-xs text-muted">Upload file Excel (.xlsx) atau CSV, atau tempel daftar satu pemain per baris.</p>
		<label class="label">File Excel (.xlsx) atau CSV<input class="input" type="file" name="file" accept=".xlsx,.csv,.txt" onchange={() => (formError = '')} /></label>
		<label class="label">Atau tempel daftar manual
			<textarea class="input" name="list" rows="4" placeholder="Budi Santoso, Budi, , U12, Striker" oninput={() => (formError = '')}></textarea>
		</label>
		<label class="label">Cabang<select class="input" name="sport">{#each sports as s}<option>{s}</option>{/each}</select></label>
		<div class="flex gap-2">
			<button type="submit" disabled={saving} class="btn-primary disabled:opacity-60">
				{#if saving}<Spinner /><span>Memasukkan...</span>{:else}Masukkan{/if}
			</button>
			<button type="button" class="btn" disabled={saving} onclick={() => (panel = '')}>Batal</button>
		</div>
	</form>
{/if}

{#if selecting}
	<div class="sticky top-2 z-20 flex flex-wrap items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2.5 shadow-sm">
		<span class="text-sm font-semibold text-brand tabular-nums">{selectedIds.length} dipilih</span>
		<button type="button" class="btn px-2.5 py-1 text-xs" onclick={toggleSelectAll}>
			{allShownSelected ? 'Batal semua' : 'Pilih semua'}
		</button>
		<button type="button" class="btn px-2.5 py-1 text-xs" onclick={clearSelection}>Batal</button>
		<form method="POST" action="?/deleteMany" {@attach enhance(submitDeleteMany)} class="ml-auto">
			<input type="hidden" name="ids" value={JSON.stringify(selectedIds)} />
			<button
				type="submit"
				disabled={bulkDeleting}
				class="btn border-red-600 bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
			>
				{#if bulkDeleting}<Spinner /><span>Menghapus...</span>{:else}Hapus ({selectedIds.length}){/if}
			</button>
		</form>
	</div>
{:else if shown.length > 0}
	<p class="px-1 text-xs text-muted">Tahan baris pemain untuk memilih beberapa pemain.</p>
{/if}

</div>

{#each groups as [name, list] (name)}
	<h2 class="title border-brand border-b-2 px-6 pt-4 pb-1.5 text-2xl">{name}</h2>
	{#each list as p (p.id)}
		<article class={['relative border-b border-slate-200 transition-colors', selectedIds.includes(p.id) && 'bg-slate-100']}>
			<details>
				<summary
					class="flex cursor-pointer list-none items-center gap-3 px-6 py-3 select-none"
					onpointerdown={(e) => onRowPointerDown(e, p.id)}
					onpointermove={onRowPointerMove}
					onpointerup={cancelHold}
					onpointercancel={cancelHold}
					onpointerleave={cancelHold}
					oncontextmenu={(e) => { if (selecting) e.preventDefault(); }}
					onclick={(e) => onSummaryClick(e, p.id)}
				>
					{#if selecting}
						<input
							type="checkbox"
							checked={selectedIds.includes(p.id)}
							aria-label="Pilih {p.name}"
							tabindex="-1"
							class="pointer-events-none h-4 w-4 shrink-0 accent-brand"
						/>
					{/if}
					<span class="font-display text-club w-10 shrink-0 text-3xl font-bold">{p.data['Nomor Punggung'] || initials(p.name)}</span>
					<span class="min-w-0 flex-1">
						<span class="font-display block truncate text-xl leading-tight font-semibold">{p.name}</span>
						<span class="flex gap-x-3 text-sm text-muted">
							{#each [p.data['Posisi'], p.data['Kelompok Umur']].filter(Boolean) as info}<span>{info}</span>{/each}
						</span>
					</span>
					{#if p.assessed}<span class="font-display text-3xl font-bold">{p.average || '✓'}</span>{/if}
				</summary>
				<div class="space-y-3 px-6 pb-4">
					<dl class="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border border-slate-200 bg-slate-50/70 p-3 text-xs">
						<div>
							<dt class="text-muted">Cabang</dt>
							<dd class="font-medium text-ink">{p.sport}</dd>
						</div>
						{#each fields as field}
							{#if p.data[field]}
								<div>
									<dt class="text-muted">{field}</dt>
									<dd class="font-medium text-ink">{p.data[field]}</dd>
								</div>
							{/if}
						{/each}
					</dl>
					<div class="flex flex-wrap items-center gap-2">
						<a class="btn-primary" href="/nilai?p={p.id}">{p.assessed ? 'Nilai lagi' : 'Mulai nilai'}</a>
						<a class="btn" href="/rapor?p={p.id}">Rapor</a>
						<button type="button" class="btn ml-auto" onclick={() => open(p)}>Ubah</button>
						<form method="POST" action="?/delete" {@attach enhance(submitDelete(p))}>
							<input type="hidden" name="id" value={p.id} />
							<button type="submit" disabled={deletingId === p.id} class="btn-danger px-2 disabled:opacity-60">
								{#if deletingId === p.id}<Spinner /><span>Menghapus...</span>{:else}Hapus{/if}
							</button>
						</form>
					</div>
				</div>
			</details>
			{#if !p.assessed && !selecting}
				<a class="btn-club absolute top-3.5 right-6 [details[open]~&]:hidden" href="/nilai?p={p.id}">Nilai</a>
			{/if}
		</article>
	{/each}
{:else}
	<p class="px-6 py-8 text-center text-muted">{search ? 'Tidak ada nama yang cocok.' : 'Belum ada pemain. Ketuk Tambah atau Import.'}</p>
{/each}
