<script>
	import { goto } from '$app/navigation';
	import PlayerSelect from '#lib/PlayerSelect.svelte';
	import Blocks from '#lib/Blocks.svelte';
	import Hero from '#lib/Hero.svelte';
	import { bmi, change, compare, ratio, lines, parseScale, parseTemplate } from '#lib/core.js';

	let { data } = $props();

	const settings = $derived(data.settings);
	const index = $derived.by(() => {
		const i = data.tests.findIndex((t) => t.id === data.testId);
		return i < 0 ? data.tests.length - 1 : i;
	});
	const test = $derived(data.tests[index]);
	const previous = $derived(data.tests[index - 1]);

	const groups = $derived.by(() => {
		if (!test) return [];
		const order = parseTemplate(settings.sports[data.player.sport]).flatMap((c) => c.items.map((i) => i.key));
		const rank = (key) => (order.indexOf(key) + 1 || order.length + 1);
		const map = new Map();
		for (const [key, score] of Object.entries(test.scores).sort(([a], [b]) => rank(a) - rank(b))) {
			const before = previous?.scores[key];
			const row = { key, score, before, status: compare(score, before) };
			map.set(score.category, [...(map.get(score.category) ?? []), row]);
		}
		return [...map];
	});
	const rows = $derived(groups.flatMap(([, list]) => list));
	const top = $derived(parseScale(settings.scale)[0].value);
	const average = (list) => {
		const value = ratio(list.map((r) => r.score));
		return value === null ? '' : (value * (list.find((r) => !r.score.unit)?.score.max ?? top)).toFixed(1);
	};
	const delta = $derived(previous ? change(rows) : null);
	const trend = $derived(
		delta === null ? '' : Math.abs(delta) < 0.05 ? 'Stabil' : `${delta > 0 ? 'Naik' : 'Turun'} ${Math.abs(delta).toFixed(1)}`
	);
	const bio = $derived(
		data.player
			? [
					['Cabang', data.player.sport],
					...lines(settings.fields).map((f) => [f, data.player.data[f]]),
					['IMT', bmi(data.player.data)]
				].filter(([, v]) => v)
			: []
	);
	const show = (s) => (s ? `${s.x} ${s.unit}`.trim() : '');
	const formatDate = (iso) => {
		if (!iso) return '';
		const d = new Date(`${iso}T00:00:00`);
		return Number.isNaN(d.getTime())
			? iso
			: new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
	};
	const attendance = $derived.by(() => {
		const a = test?.attendance;
		if (!a) return null;
		const present = Number(a.present) || 0;
		const sick = Number(a.sick) || 0;
		const permit = Number(a.permit) || 0;
		const absent = Number(a.absent) || 0;
		const total = present + sick + permit + absent;
		const period = a.from && a.to ? `${formatDate(a.from)} – ${formatDate(a.to)}` : formatDate(a.from || a.to);
		if (!period && total === 0) return null;
		return {
			period,
			present,
			sick,
			permit,
			absent,
			total,
			percent: total > 0 ? Math.round((present / total) * 100) : 0
		};
	});
	const strengths = $derived.by(() => {
		const scoredCategories = groups
			.map(([name, list]) => {
				const value = ratio(list.map((r) => r.score));
				return value === null ? null : { name, value, avg: average(list) };
			})
			.filter(Boolean);
		if (!scoredCategories.length) return null;

		const maxCategoryValue = Math.max(...scoredCategories.map((c) => c.value));
		const dominantCategories = scoredCategories.filter((c) => Math.abs(c.value - maxCategoryValue) < 0.001);

		const scaledRows = rows.filter((r) => !r.score.unit && r.score.max > 0);
		if (!scaledRows.length) return null;
		const maxAspectRatio = Math.max(...scaledRows.map((r) => r.score.x / r.score.max));
		const topAspects = scaledRows.filter((r) => Math.abs(r.score.x / r.score.max - maxAspectRatio) < 0.001);

		return {
			categories: dominantCategories,
			aspects: topAspects
		};
	});
</script>

{#if !data.player}
	<p class="p-6">Tambah pemain dulu di menu Skuad.</p>
{:else}
	{#if !test}
		<Hero title={data.player.name}>Belum ada penilaian</Hero>
	{:else}
		<header class="bg-brand border-club relative overflow-hidden border-b-4 px-6 py-6 text-white print:px-5 print:py-3">
			<div class="bg-club absolute -top-10 -right-8 h-[180%] w-16 rotate-[24deg] print:w-14" aria-hidden="true"></div>
			<div class="relative">
				<div class="mb-3 flex items-center gap-2 text-sm text-white/75 print:mb-1.5 print:text-xs">
					{#if settings.logo}<img src={settings.logo} alt="Logo" class="h-10 w-10 object-contain print:h-8 print:w-8" />{/if}
					<span>Rapor pemain {settings.club}<br />{settings.address}</span>
				</div>
				<h1 class="font-display max-w-[85%] text-5xl leading-[0.95] font-bold break-words print:text-4xl">{data.player.name}</h1>
				{#if average(rows)}
					<div class="mt-4 flex items-end gap-4 print:mt-2 print:gap-3">
						<strong class="font-display text-8xl leading-[0.8] font-bold print:text-6xl">{average(rows)}</strong>
						<p class="text-sm text-white/75 print:text-xs">
							{#if trend}<span class="font-display block text-2xl font-bold text-white print:text-xl">{trend}</span>dari {previous.date}{:else}Rata-rata dari {top}{/if}
						</p>
					</div>
				{/if}
			</div>
		</header>
	{/if}

	<div class="flex items-end gap-2 px-6 pt-4 print:hidden">
		<div class="min-w-0 flex-1"><PlayerSelect players={data.players} value={data.player.id} path="/rapor" /></div>
		{#if test}
			<label class="label">Periode
				<select class="input" value={test.id} onchange={(e) => goto(`/rapor?p=${data.player.id}&t=${e.currentTarget.value}`)}>
					{#each data.tests as t (t.id)}<option value={t.id}>{t.date}</option>{/each}
				</select>
			</label>
		{/if}
	</div>

	{#if !test}
		<div class="px-6 py-6"><a class="btn-primary" href="/nilai?p={data.player.id}">Mulai nilai</a></div>
	{:else}
		<article class="space-y-4 px-6 py-4 text-sm print:space-y-2 print:px-0 print:py-2 print:text-xs">
			<div class="grid grid-cols-3 gap-x-4 gap-y-2 border-b border-slate-200 pb-3 print:grid-cols-4 print:gap-x-3 print:gap-y-1 print:pb-2">
				{#each bio as [key, value]}<div><div class="text-xs text-slate-500 print:text-[11px]">{key}</div><div class="font-semibold">{value}</div></div>{/each}
			</div>

			<div class="text-xs text-slate-500 print:text-[11px]">
				<p>{previous ? `Penilaian ${test.date}, dibandingkan ${previous.date}` : `Penilaian ${test.date}, belum ada pembanding`}</p>
				<p class="flex flex-wrap gap-x-3">{#each parseScale(settings.scale) as s}<span>{s.value} = {s.label}</span>{/each}</p>
				{#if previous}
					<p class="mt-1 flex gap-4 print:hidden">
						<span><i class="bg-brand mr-1 inline-block h-2 w-3"></i>Tetap</span>
						<span><i class="mr-1 inline-block h-2 w-3 bg-[#1b9a5b]"></i>Naik</span>
						<span><i class="mr-1 inline-block h-2 w-3 border-2 border-red-600"></i>Turun</span>
					</p>
				{/if}
			</div>

			<div class="print:columns-2 print:gap-6">
				{#each groups as [name, list] (name)}
					<section class="mb-4 break-inside-avoid print:mb-2">
						<h2 class="title border-brand flex justify-between border-b-2 pb-1 print:pb-0.5 print:text-base">
							<span>{name}</span>
							<span class="text-club">{average(list)}</span>
						</h2>
						{#each list as row (row.key)}
							<div class="flex items-center justify-between gap-3 border-b border-slate-100 py-1.5 print:py-0.5">
								<span>{row.score.name}</span>
								{#if row.score.unit}
									<span class="flex shrink-0 items-center gap-2">
										{#if row.before}<span class="text-slate-500">{show(row.before)}</span>{/if}
										<b>{show(row.score)}</b>
										{#if row.status}<span class={['text-xs font-semibold', row.status.tone === 'up' ? 'text-[#14784a]' : row.status.tone === 'down' ? 'text-red-600' : 'text-slate-500']}>{row.status.text}</span>{/if}
									</span>
								{:else}
									<Blocks score={row.score} before={row.before} />
								{/if}
							</div>
						{/each}
					</section>
				{/each}
			</div>

			{#if strengths}
				<section class="break-inside-avoid rounded-md border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 print:px-3 print:py-1.5">
					<div class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
						<h2 class="title text-brand text-base print:text-sm">Kekuatan</h2>
						<p class="text-xs text-slate-600 print:text-[11px]">
							Dominan di
							<b class="text-ink">{strengths.categories.map((c) => `${c.name} (${c.avg})`).join(', ')}</b>
						</p>
					</div>
					<div class="mt-1.5 flex flex-wrap items-center gap-1.5 print:mt-1 print:gap-1">
						{#each strengths.aspects as row (row.key)}
							<span class="rounded border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-ink print:px-1.5 print:py-0.5 print:text-[11px]">
								{row.score.name}
							</span>
						{/each}
					</div>
				</section>
			{/if}

			{#if attendance}
				<section class="break-inside-avoid rounded-md border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 print:px-3 print:py-1.5">
					<div class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
						<h2 class="title text-brand text-base print:text-sm">Kehadiran Latihan</h2>
						{#if attendance.period}
							<span class="text-xs text-slate-600 print:text-[11px]">{attendance.period}</span>
						{/if}
					</div>
					<dl class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 print:mt-1 print:grid-cols-4 print:gap-1.5">
						<div class="rounded border border-slate-200 bg-white px-2.5 py-1.5 print:px-2 print:py-1">
							<dt class="text-[11px] text-slate-500 print:text-[10.5px]">Hadir</dt>
							<dd class="font-semibold text-brand tabular-nums print:text-xs">
								{attendance.present} dari {attendance.total}
								{#if attendance.total > 0}<span class="text-xs font-normal text-slate-500 print:text-[10.5px]">({attendance.percent}%)</span>{/if}
							</dd>
						</div>
						<div class="rounded border border-slate-200 bg-white px-2.5 py-1.5 print:px-2 print:py-1">
							<dt class="text-[11px] text-slate-500 print:text-[10.5px]">Sakit</dt>
							<dd class="font-semibold text-ink tabular-nums print:text-xs">{attendance.sick}</dd>
						</div>
						<div class="rounded border border-slate-200 bg-white px-2.5 py-1.5 print:px-2 print:py-1">
							<dt class="text-[11px] text-slate-500 print:text-[10.5px]">Izin</dt>
							<dd class="font-semibold text-ink tabular-nums print:text-xs">{attendance.permit}</dd>
						</div>
						<div class="rounded border border-slate-200 bg-white px-2.5 py-1.5 print:px-2 print:py-1">
							<dt class="text-[11px] text-slate-500 print:text-[10.5px]">Tanpa Keterangan</dt>
							<dd class="font-semibold text-ink tabular-nums print:text-xs">{attendance.absent}</dd>
						</div>
					</dl>
				</section>
			{/if}

			{#if test.note || test.focus}
				<div class={['space-y-3 print:grid print:gap-2 print:space-y-0', test.note && test.focus ? 'print:grid-cols-2' : 'print:grid-cols-1']}>
					{#if test.note}
						<section class="break-inside-avoid rounded-md border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 print:px-3 print:py-1.5">
							<h3 class="title text-brand text-base print:text-sm">Saran & pesan pelatih</h3>
							<p class="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap text-ink print:mt-1 print:text-xs print:leading-snug">{test.note}</p>
						</section>
					{/if}
					{#if test.focus}
						<section class="break-inside-avoid rounded-md border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 print:px-3 print:py-1.5">
							<h3 class="title text-brand text-base print:text-sm">Fokus periode berikutnya</h3>
							<p class="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap text-ink print:mt-1 print:text-xs print:leading-snug">{test.focus}</p>
						</section>
					{/if}
				</div>
			{/if}

			<div class="break-inside-avoid pt-2 text-right print:pt-1">Pelatih,<div class="h-12 print:h-6"></div><b>{test.coach || '....................'}</b></div>

			<div class="flex gap-2 print:hidden">
				<button class="btn border-club bg-club font-display flex-1 py-3 text-lg text-white" onclick={() => window.print()}>Cetak / simpan PDF</button>
				<a class="btn" href="/nilai?p={data.player.id}&t={test.id}">Ubah nilai</a>
			</div>
		</article>
	{/if}
{/if}
