<script>
	import { enhance } from '$app/forms';
	import Hero from '#lib/Hero.svelte';
	import Spinner from '#lib/Spinner.svelte';
	import { parseScale, parseTemplate } from '#lib/core.js';

	let { player, test, settings, today } = $props();

	// Komponen dibuat ulang lewat {#key} saat pemain atau penilaian berganti
	// svelte-ignore state_referenced_locally
	let values = $state(Object.fromEntries(Object.entries(test?.scores ?? {}).map(([k, s]) => [k, s.x])));
	// svelte-ignore state_referenced_locally
	let attFrom = $state(test?.attendance?.from ?? '');
	// svelte-ignore state_referenced_locally
	let attTo = $state(test?.attendance?.to ?? '');
	// svelte-ignore state_referenced_locally
	let attPresent = $state(test?.attendance?.present ? String(test.attendance.present) : '');
	// svelte-ignore state_referenced_locally
	let attSick = $state(test?.attendance?.sick ? String(test.attendance.sick) : '');
	// svelte-ignore state_referenced_locally
	let attPermit = $state(test?.attendance?.permit ? String(test.attendance.permit) : '');
	// svelte-ignore state_referenced_locally
	let attAbsent = $state(test?.attendance?.absent ? String(test.attendance.absent) : '');
	let saving = $state(false);
	let formError = $state('');

	const numOrZero = (raw) => {
		const n = Number(String(raw ?? '').trim());
		return Number.isInteger(n) && n >= 0 ? n : 0;
	};
	const attTotal = $derived(numOrZero(attPresent) + numOrZero(attSick) + numOrZero(attPermit) + numOrZero(attAbsent));
	const attPercent = $derived(attTotal > 0 ? Math.round((numOrZero(attPresent) / attTotal) * 100) : 0);

	const scale = $derived(parseScale(settings.scale).reverse());
	const categories = $derived(parseTemplate(settings.sports[player.sport]));
	const keeper = $derived(/kiper|gawang|\bgk\b/i.test(player.data['Posisi'] ?? ''));
	const filled = (items) => items.filter((i) => values[i.key] !== undefined && values[i.key] !== '').length;

	let extra = $state([]);
	let step = $state(0);
	const skipped = $derived(
		categories.filter((c) => c.optional && !keeper && !filled(c.items) && !extra.includes(c.name))
	);
	const steps = $derived(categories.filter((c) => !skipped.includes(c)));
	const current = $derived(steps[step]);
	const title = $derived(current?.name.replace(/^Kemampuan /, '') ?? 'Catatan');

	const go = (to) => {
		step = to;
		window.scrollTo({ top: 0 });
	};
	const include = (name) => {
		extra.push(name);
		go(categories.filter((c) => !skipped.includes(c)).findIndex((c) => c.name === name));
	};

	const submitScore = ({ formData, cancel }) => {
		formError = '';
		const date = String(formData.get('date') ?? '');
		if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
			formError = 'Tanggal penilaian wajib diisi.';
			go(0);
			cancel();
			return;
		}
		const entries = Object.entries(values).filter(([, v]) => v !== undefined && String(v).trim() !== '');
		if (!entries.length) {
			formError = 'Isi minimal satu aspek penilaian sebelum menyimpan.';
			cancel();
			return;
		}
		for (const [, v] of entries) {
			const num = Number(String(v).replace(',', '.').trim());
			if (!Number.isFinite(num)) {
				formError = 'Pastikan semua nilai angka diisi dengan format angka yang benar.';
				cancel();
				return;
			}
		}
		if (attFrom && attTo && attFrom > attTo) {
			formError = 'Tanggal mulai kehadiran tidak boleh lebih besar dari tanggal akhir.';
			cancel();
			return;
		}
		for (const raw of [attPresent, attSick, attPermit, attAbsent]) {
			if (String(raw).trim() !== '') {
				const n = Number(raw);
				if (!Number.isInteger(n) || n < 0) {
					formError = 'Jumlah kehadiran harus berupa angka bulat 0 atau lebih.';
					cancel();
					return;
				}
			}
		}
		saving = true;
		return async ({ update }) => {
			saving = false;
			await update({ reset: false });
		};
	};
</script>

<Hero {title}>
	Menilai {player.name}, bagian {step + 1} dari {steps.length + 1}
	<div class="mt-3 flex gap-1">
		{#each { length: steps.length + 1 }, i}
			<button
				type="button"
				aria-label="Bagian {i + 1}"
				class="h-1.5 flex-1 cursor-pointer"
				style:background-color={i <= step ? 'var(--on-brand)' : 'var(--on-brand-line)'}
				onclick={() => go(i)}
			></button>
		{/each}
	</div>
</Hero>

<form method="POST" action="?/save" novalidate {@attach enhance(submitScore)} class="space-y-5 px-6 py-5">
	<input type="hidden" name="playerId" value={player.id} />
	<input type="hidden" name="id" value={test?.id ?? ''} />
	<input type="hidden" name="values" value={JSON.stringify(values)} />

	{#if formError}
		<p role="alert" class="rounded-md border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">{formError}</p>
	{/if}

	<div class={['grid grid-cols-2 gap-3', step !== 0 && 'hidden']}>
		<label class="label">Tanggal<input class="input" type="date" name="date" value={test?.date ?? today} /></label>
		<label class="label">Coach<input class="input" name="coach" value={test?.coach ?? settings.coach} /></label>
	</div>

	{#if current}
		{#each current.items as item (item.key)}
			<div>
				<p class="mb-2 font-semibold">{item.name}</p>
				{#if item.unit}
					<div class="flex items-center gap-2">
						<input class="input mt-0 w-32" inputmode="decimal" aria-label={item.name} bind:value={values[item.key]} />
						<span class="text-slate-500">{item.unit}</span>
					</div>
				{:else}
					<div class="grid gap-1.5" style:grid-template-columns="repeat({Math.min(scale.length, 5)}, minmax(0, 1fr))">
						{#each scale as s}
							<button type="button" aria-pressed={values[item.key] === s.value}
								class={['cursor-pointer rounded-md px-0.5 py-2', values[item.key] === s.value ? 'bg-brand text-on-brand' : 'bg-slate-100 text-ink']}
								onclick={() => (values[item.key] = values[item.key] === s.value ? undefined : s.value)}>
								<span class="font-display block text-2xl leading-none font-bold">{s.value}</span>
								{#if scale.length <= 5}<span class="mt-1 block text-[11px] opacity-70">{s.label}</span>{/if}
							</button>
						{/each}
					</div>
				{/if}
			</div>
		{/each}
	{/if}

	<div class={['space-y-4', current && 'hidden']}>
		<section class="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
			<div>
				<h2 class="text-sm font-semibold text-ink">Kehadiran Latihan (opsional)</h2>
				<p class="text-xs text-slate-500">Isi periode latihan dan jumlah hari hadir, sakit, izin, serta tanpa keterangan.</p>
			</div>
			<div class="grid grid-cols-2 gap-3">
				<label class="label text-xs">Tgl mulai<input class="input text-sm" type="date" name="attFrom" bind:value={attFrom} /></label>
				<label class="label text-xs">Tgl akhir<input class="input text-sm" type="date" name="attTo" bind:value={attTo} /></label>
			</div>
			<div class="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
				<label class="label text-xs">Hadir<input class="input text-sm tabular-nums" type="number" min="0" inputmode="numeric" name="attPresent" placeholder="0" bind:value={attPresent} /></label>
				<label class="label text-xs">Sakit<input class="input text-sm tabular-nums" type="number" min="0" inputmode="numeric" name="attSick" placeholder="0" bind:value={attSick} /></label>
				<label class="label text-xs">Izin<input class="input text-sm tabular-nums" type="number" min="0" inputmode="numeric" name="attPermit" placeholder="0" bind:value={attPermit} /></label>
				<label class="label text-xs">Tanpa Ket.<input class="input text-sm tabular-nums" type="number" min="0" inputmode="numeric" name="attAbsent" placeholder="0" bind:value={attAbsent} /></label>
			</div>
			{#if attTotal > 0}
				<p class="rounded-md bg-white px-3 py-2 text-xs text-slate-600">
					Hadir <b class="text-brand tabular-nums">{numOrZero(attPresent)} dari {attTotal}</b> hari latihan (<b class="tabular-nums">{attPercent}%</b>)
				</p>
			{/if}
		</section>

		<label class="label">Saran & pesan pelatih<textarea class="input" name="note" rows="4" value={test?.note ?? ''}></textarea></label>
		<label class="label">Fokus periode berikutnya<textarea class="input" name="focus" rows="3" value={test?.focus ?? ''}></textarea></label>
		{#each skipped as c (c.name)}
			<button type="button" class="btn w-full" onclick={() => include(c.name)}>Isi juga {c.name}</button>
		{/each}
	</div>

	<div class="flex gap-2 pt-2">
		{#if step > 0}<button type="button" class="btn" onclick={() => go(step - 1)}>Kembali</button>{/if}
		{#if current}
			<button type="button" class="btn-club font-display flex-1 py-3 text-lg" onclick={() => go(step + 1)}>Lanjut ke {steps[step + 1]?.name.replace(/^Kemampuan /, '') ?? 'Catatan'}</button>
		{:else}
			<button type="submit" disabled={saving} class="btn-club font-display flex-1 py-3 text-lg disabled:opacity-60">
				{#if saving}<Spinner /><span>Menyimpan...</span>{:else}Simpan penilaian{/if}
			</button>
		{/if}
	</div>
</form>
