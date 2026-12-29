<script>
	import { enhance } from '$app/forms';
	import Hero from '#lib/Hero.svelte';

	let { data, form } = $props();
	const s = $derived(data.settings);
	const names = $derived(Object.keys(s.sports));
	let chosen = $state('');
	let adding = $state(false);
	const sport = $derived(names.includes(chosen) ? chosen : names[0]);

	const keep = () => async ({ update }) => update({ reset: false });
</script>

<Hero title="Atur">Identitas, skala, form, dan backup</Hero>

<div class="space-y-4 p-4">

{#if form?.error}<p class="card text-sm text-red-600">{form.error}</p>{/if}
{#if form?.message}<p class="card text-sm text-emerald-700">{form.message}</p>{/if}

<form method="POST" action="?/general" enctype="multipart/form-data" {@attach enhance(keep)} class="card space-y-3">
	<h2 class="title">Identitas & penilaian</h2>
	<label class="label">Nama web<input class="input" name="web" required value={s.web} /></label>
	<label class="label">Nama SSB<input class="input" name="club" value={s.club} /></label>
	<label class="label">Alamat<input class="input" name="address" value={s.address} /></label>
	<label class="label">Nama coach<input class="input" name="coach" value={s.coach} /></label>
	<label class="label">Warna tema<input class="input h-11" type="color" name="color" value={s.color} /></label>
	<label class="label">Logo (maks. 300 KB)<input class="input" type="file" name="logo" accept="image/png,image/jpeg,image/webp" /></label>
	<label class="label">Skala nilai (angka=label)<textarea class="input" name="scale" rows="4" value={s.scale}></textarea></label>
	<label class="label">Field data pemain, satu per baris<textarea class="input" name="fields" rows="7" value={s.fields}></textarea></label>
	<button class="btn-primary">Simpan</button>
</form>

<section class="card space-y-3">
	<h2 class="title">Form per cabang</h2>
	<div class="flex gap-2">
		<select class="input mt-0" value={sport} onchange={(e) => { chosen = e.currentTarget.value; adding = false; }}>
			{#each names as n}<option>{n}</option>{/each}
		</select>
		<button type="button" class="btn shrink-0" onclick={() => (adding = !adding)}>{adding ? 'Batal' : '+ Cabang'}</button>
	</div>
	{#key `${sport}/${adding}`}
		<form method="POST" action="?/template" {@attach enhance(keep)} class="space-y-3">
			{#if adding}
				<label class="label">Nama cabang<input class="input" name="sport" required /></label>
			{:else}
				<input type="hidden" name="sport" value={sport} />
			{/if}
			<label class="label"># Kategori (opsional). Aspek ukuran: Sprint 20m | dtk | rendah
				<textarea class="input font-mono" name="template" rows="14" required value={adding ? '# Teknik\n' : s.sports[sport]}></textarea>
			</label>
			<button class="btn-primary">Simpan form</button>
		</form>
	{/key}
	{#if !adding && names.length > 1}
		<form method="POST" action="?/deleteSport" {@attach enhance(({ cancel }) => { if (!confirm(`Hapus cabang ${sport}?`)) cancel(); })}>
			<input type="hidden" name="sport" value={sport} />
			<button class="btn-danger">Hapus cabang</button>
		</form>
	{/if}
</section>

<section class="card space-y-3">
	<h2 class="title">Backup</h2>
	<a class="btn" href="/backup" download data-sveltekit-reload>Unduh JSON</a>
	<form method="POST" action="?/restore" enctype="multipart/form-data"
		{@attach enhance(({ cancel }) => { if (!confirm('Timpa semua data dengan isi file ini?')) cancel(); })} class="space-y-3">
		<label class="label">Pulihkan dari JSON<input class="input" type="file" name="file" accept=".json" required /></label>
		<button class="btn">Pulihkan</button>
	</form>
</section>
</div>
