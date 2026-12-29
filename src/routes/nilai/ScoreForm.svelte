<script>
	import { enhance } from '$app/forms';
	import Hero from '#lib/Hero.svelte';
	import Spinner from '#lib/Spinner.svelte';
	import { parseScale, parseTemplate } from '#lib/core.js';

	let { player, test, settings, today } = $props();

	// Komponen dibuat ulang lewat {#key} saat pemain atau penilaian berganti
	// svelte-ignore state_referenced_locally
	let values = $state(Object.fromEntries(Object.entries(test?.scores ?? {}).map(([k, s]) => [k, s.x])));
	let saving = $state(false);
	let formError = $state('');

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
			<button type="button" aria-label="Bagian {i + 1}" class={['h-1.5 flex-1 cursor-pointer', i <= step ? 'bg-white' : 'bg-white/25']} onclick={() => go(i)}></button>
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
								class={['cursor-pointer rounded-md px-0.5 py-2', values[item.key] === s.value ? 'bg-brand text-white' : 'bg-slate-100']}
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
		<label class="label">Saran & pesan pelatih<textarea class="input" name="note" rows="4" value={test?.note ?? ''}></textarea></label>
		<label class="label">Fokus periode berikutnya<textarea class="input" name="focus" rows="3" value={test?.focus ?? ''}></textarea></label>
		{#each skipped as c (c.name)}
			<button type="button" class="btn w-full" onclick={() => include(c.name)}>Isi juga {c.name}</button>
		{/each}
	</div>

	<div class="flex gap-2 pt-2">
		{#if step > 0}<button type="button" class="btn" onclick={() => go(step - 1)}>Kembali</button>{/if}
		{#if current}
			<button type="button" class="btn border-club bg-club font-display flex-1 py-3 text-lg text-white" onclick={() => go(step + 1)}>Lanjut ke {steps[step + 1]?.name.replace(/^Kemampuan /, '') ?? 'Catatan'}</button>
		{:else}
			<button type="submit" disabled={saving} class="btn border-club bg-club font-display flex-1 py-3 text-lg text-white disabled:opacity-60">
				{#if saving}<Spinner /><span>Menyimpan...</span>{:else}Simpan penilaian{/if}
			</button>
		{/if}
	</div>
</form>
