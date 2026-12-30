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
	const limitMeetings = $derived(settings.limitMeetings !== false);
	const maxMeetings = $derived(Math.max(1, Number(settings.meetingsPerMonth) || 4));
	const attPresentVal = $derived(numOrZero(attPresent));
	const attSickVal = $derived(numOrZero(attSick));
	const attPermitVal = $derived(numOrZero(attPermit));
	const attAbsentVal = $derived(numOrZero(attAbsent));
	const attTotal = $derived(attPresentVal + attSickVal + attPermitVal + attAbsentVal);
	const attRemaining = $derived(limitMeetings ? Math.max(0, maxMeetings - attTotal) : Infinity);
	const attDenom = $derived(limitMeetings ? maxMeetings : attTotal);
	const attPercent = $derived(attDenom > 0 && attTotal > 0 ? Math.round((attPresentVal / attDenom) * 100) : 0);

	const clampAttendance = (field, rawValue) => {
		const others = attTotal - numOrZero(
			field === 'present' ? attPresent : field === 'sick' ? attSick : field === 'permit' ? attPermit : attAbsent
		);
		const trimmed = String(rawValue ?? '').trim();
		const parsed = Math.max(0, Math.floor(Number(trimmed) || 0));
		const next =
			trimmed === ''
				? ''
				: String(limitMeetings ? Math.min(parsed, Math.max(0, maxMeetings - others)) : parsed);
		if (field === 'present') attPresent = next;
		else if (field === 'sick') attSick = next;
		else if (field === 'permit') attPermit = next;
		else attAbsent = next;
	};

	const stepAttendance = (field, delta) => {
		const currentVal = field === 'present' ? attPresentVal : field === 'sick' ? attSickVal : field === 'permit' ? attPermitVal : attAbsentVal;
		const next = currentVal + delta;
		clampAttendance(field, next <= 0 ? '' : String(next));
	};

	const attFields = $derived(
		[
			{ key: 'present', name: 'attPresent', label: 'Hadir', value: attPresent, val: attPresentVal },
			{ key: 'sick', name: 'attSick', label: 'Sakit', value: attSick, val: attSickVal },
			{ key: 'permit', name: 'attPermit', label: 'Izin', value: attPermit, val: attPermitVal },
			{ key: 'absent', name: 'attAbsent', label: 'Tanpa Ket.', value: attAbsent, val: attAbsentVal }
		].map((f) => ({
			...f,
			locked: limitMeetings && f.val === 0 && attRemaining === 0,
			fieldMax: limitMeetings ? f.val + attRemaining : undefined
		}))
	);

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
		if (limitMeetings && attTotal > maxMeetings) {
			formError = `Total kehadiran tidak boleh melebihi ${maxMeetings} pertemuan per bulan.`;
			cancel();
			return;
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
			<div class="flex flex-wrap items-start justify-between gap-2">
				<div>
					<h2 class="text-sm font-semibold text-ink">Kehadiran Latihan (opsional)</h2>
					{#if limitMeetings}
						<p class="text-xs text-muted">Maksimal <b class="text-ink tabular-nums">{maxMeetings} pertemuan</b> sesuai pengaturan bulan ini.</p>
					{:else}
						<p class="text-xs text-muted">Total pertemuan dihitung otomatis dari Hadir, Sakit, Izin, dan Tanpa Keterangan.</p>
					{/if}
				</div>
				{#if limitMeetings}
					<span
						class={[
							'rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums',
							attRemaining === 0 ? 'bg-brand text-on-brand' : 'bg-white text-muted border border-slate-200'
						]}
					>
						{attRemaining === 0 ? `Penuh (${attTotal}/${maxMeetings})` : `Sisa ${attRemaining} dari ${maxMeetings}`}
					</span>
				{:else}
					<span class="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-semibold text-muted tabular-nums">
						Total {attTotal} pertemuan
					</span>
				{/if}
			</div>
			<div class="grid grid-cols-2 gap-3">
				<label class="label text-xs">Tgl mulai<input class="input text-sm" type="date" name="attFrom" bind:value={attFrom} /></label>
				<label class="label text-xs">Tgl akhir<input class="input text-sm" type="date" name="attTo" bind:value={attTo} /></label>
			</div>
			<div class="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
				{#each attFields as f (f.key)}
					<div class={['space-y-1', f.locked && 'opacity-50']}>
						<label class="label text-xs" for={f.name}>{f.label}</label>
						<div class="flex items-center overflow-hidden rounded-md border border-slate-300 bg-white">
							<button
								type="button"
								aria-label="Kurangi {f.label}"
								disabled={f.val <= 0}
								onclick={() => stepAttendance(f.key, -1)}
								class="flex h-10 w-8 shrink-0 cursor-pointer items-center justify-center text-base font-semibold text-ink hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35"
							>
								−
							</button>
							<input
								id={f.name}
								name={f.name}
								type="number"
								min="0"
								max={f.fieldMax}
								inputmode="numeric"
								placeholder="0"
								disabled={f.locked}
								value={f.value}
								oninput={(e) => clampAttendance(f.key, e.currentTarget.value)}
								class="h-10 w-full min-w-0 border-x border-slate-200 bg-white px-1 text-center text-sm text-ink tabular-nums focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-100"
							/>
							<button
								type="button"
								aria-label="Tambah {f.label}"
								disabled={f.locked || (limitMeetings && attRemaining === 0)}
								onclick={() => stepAttendance(f.key, 1)}
								class="flex h-10 w-8 shrink-0 cursor-pointer items-center justify-center text-base font-semibold text-ink hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35"
							>
								+
							</button>
						</div>
					</div>
				{/each}
			</div>
			{#if attTotal > 0}
				<p class="rounded-md bg-white px-3 py-2 text-xs text-muted">
					Hadir <b class="text-brand tabular-nums">{attPresentVal} dari {attDenom}</b> pertemuan (<b class="tabular-nums">{attPercent}%</b>)
					{#if limitMeetings && attRemaining > 0} · <span class="tabular-nums">{attRemaining} belum terisi</span>{/if}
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
