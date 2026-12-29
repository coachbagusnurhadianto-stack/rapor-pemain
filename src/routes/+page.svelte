<script>
	import Hero from '#lib/Hero.svelte';
	import { enhance } from '$app/forms';
	import { GROUPS, groupOf, initials, lines } from '#lib/core.js';

	let { data, form } = $props();
	let search = $state('');
	let editing = $state(null);
	let panel = $state('');

	const fields = $derived(lines(data.settings.fields));
	const sports = $derived(Object.keys(data.settings.sports));
	const shown = $derived(data.players.filter((p) => p.name.toLowerCase().includes(search.toLowerCase())));

	const groups = $derived(
		[...new Set([...GROUPS, ...sports])]
			.map((name) => [name, shown.filter((p) => groupOf(p) === name)])
			.filter(([, list]) => list.length)
	);
	const assessed = $derived(data.players.filter((p) => p.assessed).length);
	const open = (player) => {
		editing = player;
		panel = 'form';
		window.scrollTo({ top: 0, behavior: 'smooth' });
	};
	const submit = () => async ({ result, update }) => {
		await update({ reset: result.type === 'success' });
		if (result.type === 'success') panel = '';
	};
</script>

<Hero title={data.settings.club || data.settings.web} logo={data.settings.logo}>
	{data.settings.web}<br />{assessed} dari {data.players.length} pemain sudah dinilai
</Hero>

<div class="space-y-4 p-4">
<div class="flex gap-2">
	<input class="input mt-0 min-w-0 flex-1" type="search" aria-label="Cari nama pemain" placeholder="Cari nama pemain" bind:value={search} />
	<button class="btn" onclick={() => (panel = panel === 'bulk' ? '' : 'bulk')}>Import</button>
	<button class="btn-primary" onclick={() => open(null)}>Tambah</button>
</div>

{#if form?.error}<p class="card text-sm text-red-600">{form.error}</p>{/if}
{#if form?.message}<p class="card text-sm text-emerald-700">{form.message}</p>{/if}

{#if panel === 'form'}
	{#key editing?.id}
		<form method="POST" action="?/save" {@attach enhance(submit)} class="card grid gap-3 sm:grid-cols-2">
			<input type="hidden" name="id" value={editing?.id ?? ''} />
			<label class="label">Nama Lengkap<input class="input" name="name" required value={editing?.name ?? ''} /></label>
			<label class="label">Cabang Olahraga
				<select class="input" name="sport" value={editing?.sport ?? sports[0]}>
					{#each sports as s}<option>{s}</option>{/each}
				</select>
			</label>
			{#each fields as field, i}
				<label class="label">{field}<input class="input" name="field{i}" value={editing?.data[field] ?? ''} /></label>
			{/each}
			<div class="flex gap-2 sm:col-span-2">
				<button class="btn-primary">Simpan</button>
				<button type="button" class="btn" onclick={() => (panel = '')}>Batal</button>
			</div>
		</form>
	{/key}
{:else if panel === 'bulk'}
	<form method="POST" action="?/bulk" enctype="multipart/form-data" {@attach enhance(submit)} class="card space-y-3">
		<p class="text-xs text-slate-500">Satu pemain per baris: Nama, {fields.join(', ')}. Pemisah koma, titik koma, atau tab.</p>
		<textarea class="input" name="list" rows="5" placeholder="Budi Santoso, Budi, , U12, Striker"></textarea>
		<label class="label">Atau file CSV<input class="input" type="file" name="file" accept=".csv,.txt" /></label>
		<label class="label">Cabang<select class="input" name="sport">{#each sports as s}<option>{s}</option>{/each}</select></label>
		<button class="btn-primary">Masukkan</button>
	</form>
{/if}

</div>

{#each groups as [name, list] (name)}
	<h2 class="title border-brand border-b-2 px-6 pt-4 pb-1.5 text-2xl">{name}</h2>
	{#each list as p (p.id)}
		<article class="relative border-b border-slate-200">
			<details>
				<summary class="flex cursor-pointer list-none items-center gap-3 px-6 py-3">
					<span class="font-display text-club w-10 shrink-0 text-3xl font-bold">{p.data['Nomor Punggung'] || initials(p.name)}</span>
					<span class="min-w-0 flex-1">
						<span class="font-display block truncate text-xl leading-tight font-semibold">{p.name}</span>
						<span class="flex gap-x-3 text-sm text-slate-500">
							{#each [p.data['Posisi'], p.data['Kelompok Umur']].filter(Boolean) as info}<span>{info}</span>{/each}
						</span>
					</span>
					{#if p.assessed}<span class="font-display text-3xl font-bold">{p.average || '✓'}</span>{/if}
				</summary>
				<div class="flex flex-wrap items-center gap-2 px-6 pb-3">
					<a class="btn-primary" href="/nilai?p={p.id}">{p.assessed ? 'Nilai lagi' : 'Mulai nilai'}</a>
					<a class="btn" href="/rapor?p={p.id}">Rapor</a>
					<button class="btn ml-auto border-transparent px-2" onclick={() => open(p)}>Ubah</button>
					<form method="POST" action="?/delete" {@attach enhance(({ cancel }) => { if (!confirm(`Hapus ${p.name} beserta penilaiannya?`)) cancel(); })}>
						<input type="hidden" name="id" value={p.id} />
						<button class="btn-danger px-2">Hapus</button>
					</form>
				</div>
			</details>
			{#if !p.assessed}
				<a class="btn border-club bg-club absolute top-3.5 right-6 text-white [details[open]~&]:hidden" href="/nilai?p={p.id}">Nilai</a>
			{/if}
		</article>
	{/each}
{:else}
	<p class="px-6 py-8 text-center text-slate-500">{search ? 'Tidak ada nama yang cocok.' : 'Belum ada pemain. Ketuk Tambah atau Import.'}</p>
{/each}
