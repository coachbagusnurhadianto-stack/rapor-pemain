<script>
	import { goto } from '$app/navigation';
	import PlayerSelect from '#lib/PlayerSelect.svelte';
	import Blocks from '#lib/Blocks.svelte';
	import Hero from '#lib/Hero.svelte';
	import { bmi, compare, ratio, lines, parseScale, parseTemplate } from '#lib/core.js';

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
		const rank = (key) => order.indexOf(key) + 1 || order.length + 1;
		const map = new Map();
		for (const [key, score] of Object.entries(test.scores).sort(([a], [b]) => rank(a) - rank(b))) {
			const before = previous?.scores[key];
			const row = { key, score, before, status: compare(score, before) };
			map.set(score.category, [...(map.get(score.category) ?? []), row]);
		}
		return [...map];
	});
	const rows = $derived(groups.flatMap(([, list]) => list));
	const top = $derived(parseScale(settings.scale)[0]?.value ?? 4);
	const average = (list) => {
		const value = ratio(list.map((r) => r.score));
		return value === null ? '' : (value * (list.find((r) => !r.score.unit)?.score.max ?? top)).toFixed(1);
	};
	const formatIdNum = (value) => Number(value).toFixed(1).replace(/\.0$/, '').replace('.', ',');
	const joinList = (items) => {
		if (items.length <= 1) return items[0] ?? '';
		if (items.length === 2) return `${items[0]} dan ${items[1]}`;
		return `${items.slice(0, -1).join(', ')}, dan ${items.at(-1)}`;
	};
	const formatDate = (iso) => {
		if (!iso) return '';
		const d = new Date(`${iso}T00:00:00`);
		return Number.isNaN(d.getTime())
			? iso
			: new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
	};
	const formatMonthYear = (iso, includeDay = false) => {
		if (!iso) return '';
		const d = new Date(`${iso}T00:00:00`);
		if (Number.isNaN(d.getTime())) return iso;
		const options = includeDay
			? { day: 'numeric', month: 'short', year: 'numeric' }
			: { month: 'short', year: 'numeric' };
		return new Intl.DateTimeFormat('id-ID', options).format(d).replace(/\./g, '');
	};
	const testScaledAvg = (t) => {
		if (!t) return null;
		const list = Object.values(t.scores ?? {}).filter((s) => s && !s.unit && s.max > 0);
		if (!list.length) return null;
		const r = ratio(list);
		const max = list[0].max;
		return r === null ? null : { value: r * max, max, ratio: r };
	};
	const shortName = $derived.by(() => {
		if (!data.player) return '';
		const nickname = String(data.player.data?.['Nama Panggilan'] ?? '').trim();
		if (nickname) return nickname;
		return String(data.player.name ?? '').trim().split(/\s+/)[0] || data.player.name;
	});

	const bio = $derived(
		data.player
			? [
					['Nama Pemain', data.player.name],
					['Cabang', data.player.sport],
					...lines(settings.fields).map((f) => [f, data.player.data[f]]),
					['IMT', bmi(data.player.data)]
				].filter(([, v]) => v)
			: []
	);
	const show = (s) => (s ? `${s.x} ${s.unit}`.trim() : '');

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

	const summary = $derived.by(() => {
		if (!test) return null;
		const currentStats = testScaledAvg(test);
		if (!currentStats) return null;

		const history = data.tests.slice(0, index + 1);
		const monthCounts = new Map();
		for (const t of history) {
			const m = formatMonthYear(t.date);
			monthCounts.set(m, (monthCounts.get(m) ?? 0) + 1);
		}
		const journey = history
			.map((t) => {
				const stats = testScaledAvg(t);
				if (!stats) return null;
				const month = formatMonthYear(t.date);
				return {
					id: t.id,
					label: formatMonthYear(t.date, (monthCounts.get(month) ?? 0) > 1),
					value: formatIdNum(stats.value),
					current: t.id === test.id
				};
			})
			.filter(Boolean)
			.slice(-6);

		const currText = formatIdNum(currentStats.value);
		const maxText = formatIdNum(currentStats.max);
		const prevStats = previous ? testScaledAvg(previous) : null;

		// No previous test (or scale changed)
		if (!prevStats || prevStats.max !== currentStats.max) {
			const dominant = strengths?.categories?.map((c) => c.name.replace(/^Kemampuan\s+/i, '').toLowerCase()) ?? [];
			const extra = dominant.length ? ` Kemampuan paling menonjol terlihat di ${joinList(dominant)}.` : '';
			return {
				avg: currText,
				max: maxText,
				diff: null,
				trendLabel: '',
				tone: 'same',
				text: `${shortName} menyelesaikan penilaian awal dengan nilai rata-rata ${currText} dari ${maxText}.${extra}`,
				journey
			};
		}

		const comparable = rows.filter(
			(r) =>
				r.before &&
				r.status &&
				r.score.unit === r.before.unit &&
				(r.score.unit || r.score.max === r.before.max)
		);
		const upRows = comparable
			.filter((r) => r.status.tone === 'up')
			.sort((a, b) => {
				const da = a.score.unit ? 0 : (a.score.x - a.before.x) / a.score.max;
				const db = b.score.unit ? 0 : (b.score.x - b.before.x) / b.score.max;
				return db - da;
			});
		const downRows = comparable
			.filter((r) => r.status.tone === 'down')
			.sort((a, b) => {
				const da = a.score.unit ? 0 : (a.score.x - a.before.x) / a.score.max;
				const db = b.score.unit ? 0 : (b.score.x - b.before.x) / b.score.max;
				return da - db;
			});

		const topUp = upRows.slice(0, 2).map((r) => r.score.name.toLowerCase());
		const topDown = downRows.slice(0, 2).map((r) => r.score.name.toLowerCase());
		const prevText = formatIdNum(prevStats.value);
		const diff = currentStats.value - prevStats.value;
		const totalComp = comparable.length;
		const upCount = upRows.length;
		const downCount = downRows.length;

		let text = '';
		let tone = 'same';
		let trendLabel = 'Stabil';

		if (diff >= 0.05) {
			tone = 'up';
			trendLabel = `+${formatIdNum(diff)}`;
			const level = diff / currentStats.max >= 0.12 ? 'perkembangan yang sangat baik' : 'perkembangan yang baik';
			text = `${shortName} menunjukkan ${level}. Nilai rata-rata naik dari ${prevText} menjadi ${currText}`;
			if (totalComp > 0) text += `, dengan ${upCount} dari ${totalComp} aspek meningkat`;
			text += '.';
			if (topUp.length) text += ` Kemajuan paling terlihat di ${joinList(topUp)}.`;
			if (topDown.length) text += ` Perlu sedikit perhatian pada ${joinList(topDown)}.`;
		} else if (diff <= -0.05) {
			tone = 'down';
			trendLabel = `-${formatIdNum(Math.abs(diff))}`;
			text = `${shortName} mengalami penurunan performa pada periode ini. Nilai rata-rata turun dari ${prevText} menjadi ${currText}`;
			if (totalComp > 0) text += `, dengan ${downCount} dari ${totalComp} aspek menurun`;
			text += '.';
			if (topDown.length) text += ` Perlu evaluasi dan latihan tambahan pada ${joinList(topDown)}.`;
			if (topUp.length) text += ` Perkembangan positif tetap terlihat di ${joinList(topUp)}.`;
		} else {
			tone = 'same';
			trendLabel = 'Stabil';
			text = `${shortName} menunjukkan performa yang stabil. Nilai rata-rata tetap di ${currText}`;
			if (totalComp > 0) {
				if (upCount > 0 && downCount > 0) {
					text += `, dengan ${upCount} aspek meningkat dan ${downCount} aspek menurun dari ${totalComp} aspek`;
				} else if (upCount > 0) {
					text += `, dengan ${upCount} dari ${totalComp} aspek meningkat`;
				} else if (downCount > 0) {
					text += `, dengan ${downCount} dari ${totalComp} aspek menurun`;
				} else {
					text += `, dengan seluruh ${totalComp} aspek bertahan stabil`;
				}
			}
			text += '.';
			if (topUp.length) text += ` Kemajuan paling terlihat di ${joinList(topUp)}.`;
			else if (topDown.length) text += ` Perlu perhatian pada ${joinList(topDown)}.`;
		}

		return {
			avg: currText,
			max: maxText,
			diff,
			trendLabel,
			tone,
			text,
			journey
		};
	});
</script>

{#if !data.player}
	<p class="p-6">Tambah pemain dulu di menu Skuad.</p>
{:else}
	{#if !test}
		<Hero title={data.player.name}>Belum ada penilaian</Hero>
	{:else}
		<header class="bg-white px-6 pt-6 pb-4 text-ink print:px-0 print:pt-0 print:pb-3">
			<div class="flex items-center gap-4">
				{#if settings.logo}
					<img
						src={settings.logo}
						alt="Logo {settings.club || settings.web}"
						class="h-16 w-16 shrink-0 object-contain sm:h-20 sm:w-20 print:h-16 print:w-16"
					/>
				{/if}
				<div class={['min-w-0 flex-1', settings.logo ? 'text-left' : 'text-center']}>
					<p class="font-display text-3xl leading-[1.05] font-bold tracking-tight text-brand sm:text-4xl print:text-[28px]">
						{settings.club || settings.web}
					</p>
					{#if settings.club && settings.web && settings.web.toLowerCase() !== settings.club.toLowerCase()}
						<p class="mt-0.5 text-sm font-medium text-ink print:text-xs">{settings.web}</p>
					{/if}
					{#if settings.address}
						<p class="mt-0.5 text-xs text-muted print:text-[11px]">{settings.address}</p>
					{/if}
				</div>
			</div>

			<div class="mt-3 flex flex-col gap-[2px] print:mt-2.5" aria-hidden="true">
				<div class="h-[3px] w-full bg-brand"></div>
				<div class="h-[1px] w-full bg-club"></div>
			</div>

			<h1 class="font-display mt-3 text-center text-2xl leading-tight font-bold tracking-wide text-ink print:mt-2 print:text-2xl">
				Rapor Perkembangan Pemain
			</h1>
		</header>
	{/if}

	<div class="flex items-end gap-2 px-6 pt-2 print:hidden">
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
				{#each bio as [key, value]}<div><div class="text-xs text-muted print:text-[11px]">{key}</div><div class="font-semibold text-ink">{value}</div></div>{/each}
			</div>

			<div class="text-xs text-muted print:text-[11px]">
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
						<h2 class="title border-brand flex justify-between border-b-2 pb-1 text-ink print:pb-0.5 print:text-base">
							<span>{name}</span>
							<span class="text-club">{average(list)}</span>
						</h2>
						{#each list as row (row.key)}
							<div class="flex items-center justify-between gap-3 border-b border-slate-100 py-1.5 print:py-0.5">
								<span class="text-ink">{row.score.name}</span>
								{#if row.score.unit}
									<span class="flex shrink-0 items-center gap-2">
										{#if row.before}<span class="text-muted">{show(row.before)}</span>{/if}
										<b class="text-ink">{show(row.score)}</b>
										{#if row.status}<span class={['text-xs font-semibold', row.status.tone === 'up' ? 'text-[#14784a]' : row.status.tone === 'down' ? 'text-red-600' : 'text-muted']}>{row.status.text}</span>{/if}
									</span>
								{:else}
									<Blocks score={row.score} before={row.before} />
								{/if}
							</div>
						{/each}
					</section>
				{/each}
			</div>

			{#if summary}
				<section class="break-inside-avoid rounded-md border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 print:px-3 print:py-2">
					<div class="flex flex-col gap-3 sm:flex-row sm:items-stretch print:flex-row print:items-stretch print:gap-3">
						<div class="flex items-baseline gap-2 border-b border-slate-200 pb-2 sm:w-28 sm:shrink-0 sm:flex-col sm:justify-center sm:gap-0.5 sm:border-r sm:border-b-0 sm:pr-3 sm:pb-0 print:w-24 print:shrink-0 print:flex-col print:justify-center print:gap-0.5 print:border-r print:border-b-0 print:pr-3 print:pb-0">
							<span class="text-xs font-medium text-muted print:text-[11px]">Rata-rata</span>
							<strong class="font-display text-4xl leading-none font-bold text-brand tabular-nums print:text-3xl">{summary.avg}</strong>
							<span class="text-xs text-muted print:text-[10.5px]">dari {summary.max}</span>
							{#if summary.trendLabel}
								<span
									class={[
										'text-xs font-semibold tabular-nums print:text-[11px]',
										summary.tone === 'up' ? 'text-[#14784a]' : summary.tone === 'down' ? 'text-red-600' : 'text-muted'
									]}
								>
									{summary.trendLabel}
								</span>
							{/if}
						</div>

						<div class="min-w-0 flex-1 space-y-2 print:space-y-1.5">
							<p class="text-sm leading-relaxed text-ink print:text-xs print:leading-snug">
								<b class="text-brand">Kesimpulan.</b> {summary.text}
							</p>
							{#if summary.journey.length > 0}
								<p class="border-t border-slate-200 pt-1.5 text-xs text-muted print:pt-1 print:text-[11px]">
									Perjalanan nilai rata-rata:
									<span class="ml-1 inline-flex flex-wrap items-center gap-x-1 gap-y-0.5">
										{#each summary.journey as point, idx (point.id)}
											{#if idx > 0}<span aria-hidden="true">→</span>{/if}
											<span class={['tabular-nums', point.current ? 'font-semibold text-brand' : 'text-ink']}>
												{point.label} {point.value}
											</span>
										{/each}
									</span>
								</p>
							{/if}
						</div>
					</div>
				</section>
			{/if}

			{#if strengths}
				<section class="break-inside-avoid rounded-md border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 print:px-3 print:py-1.5">
					<div class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
						<h2 class="title text-brand text-base print:text-sm">Kekuatan</h2>
						<p class="text-xs text-muted print:text-[11px]">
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
							<span class="text-xs text-muted print:text-[11px]">{attendance.period}</span>
						{/if}
					</div>
					<dl class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 print:mt-1 print:grid-cols-4 print:gap-1.5">
						<div class="rounded border border-slate-200 bg-white px-2.5 py-1.5 print:px-2 print:py-1">
							<dt class="text-[11px] text-muted print:text-[10.5px]">Hadir</dt>
							<dd class="font-semibold text-brand tabular-nums print:text-xs">
								{attendance.present} dari {attendance.total}
								{#if attendance.total > 0}<span class="text-xs font-normal text-muted print:text-[10.5px]">({attendance.percent}%)</span>{/if}
							</dd>
						</div>
						<div class="rounded border border-slate-200 bg-white px-2.5 py-1.5 print:px-2 print:py-1">
							<dt class="text-[11px] text-muted print:text-[10.5px]">Sakit</dt>
							<dd class="font-semibold text-ink tabular-nums print:text-xs">{attendance.sick}</dd>
						</div>
						<div class="rounded border border-slate-200 bg-white px-2.5 py-1.5 print:px-2 print:py-1">
							<dt class="text-[11px] text-muted print:text-[10.5px]">Izin</dt>
							<dd class="font-semibold text-ink tabular-nums print:text-xs">{attendance.permit}</dd>
						</div>
						<div class="rounded border border-slate-200 bg-white px-2.5 py-1.5 print:px-2 print:py-1">
							<dt class="text-[11px] text-muted print:text-[10.5px]">Tanpa Keterangan</dt>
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

			<div class="break-inside-avoid pt-2 text-right text-ink print:pt-1">Pelatih,<div class="h-12 print:h-6"></div><b>{test.coach || '....................'}</b></div>

			<div class="flex gap-2 print:hidden">
				<button class="btn-club font-display flex-1 py-3 text-lg" onclick={() => window.print()}>Cetak / simpan PDF</button>
				<a class="btn" href="/nilai?p={data.player.id}&t={test.id}">Ubah nilai</a>
			</div>
		</article>
	{/if}
{/if}
