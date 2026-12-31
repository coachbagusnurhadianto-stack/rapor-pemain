<script>
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import PlayerSelect from '#lib/PlayerSelect.svelte';
	import Hero from '#lib/Hero.svelte';
	import CoachShield from '#lib/CoachShield.svelte';
	import Spinner from '#lib/Spinner.svelte';
	import { bmi, compare, initials, ratio, lines, parseScale, parseTemplate, DEFAULTS } from '#lib/core.js';

	let { data, form } = $props();

	// Multi-select for Riwayat penilaian (hold row to select)
	let selectedTestIds = $state([]);
	let bulkDeletingTests = $state(false);
	let holdTimer = null;
	let holdStart = null;
	let suppressClickId = '';

	const settings = $derived(data.settings);
	const kopTitle = $derived((settings.coach || settings.club || settings.web || 'Football Coach').toUpperCase());
	const kopSubtitle = $derived((settings.web || 'Football Coach').toUpperCase());
	const kopInitials = $derived(initials(settings.coach || settings.club || settings.web || 'FC') || 'FC');
	const kopTagline = $derived((String(settings.tagline ?? '').trim() || DEFAULTS.tagline).toUpperCase());
	const customContacts = $derived(
		Array.isArray(settings.contacts)
			? settings.contacts.filter((c) => c?.label?.trim() && c?.value?.trim())
			: []
	);
	const kopContacts = $derived(
		[
			settings.phone ? `Telepon: ${settings.phone}` : '',
			settings.email ? `Email: ${settings.email}` : '',
			...customContacts.map((c) => `${c.label.trim()}: ${c.value.trim()}`)
		].filter(Boolean)
	);
	const footerMeta = $derived(
		[
			settings.address,
			settings.email ? `email: ${settings.email}` : '',
			...customContacts.map((c) => `${c.label.trim()}: ${c.value.trim()}`)
		].filter(Boolean)
	);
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
	const scaleList = $derived(parseScale(settings.scale));
	const scaleLabelMap = $derived(new Map(scaleList.map((s) => [s.value, s.label])));
	const top = $derived(scaleList[0]?.value ?? 4);
	const average = (list) => {
		const value = ratio(list.map((r) => r.score));
		return value === null ? '' : (value * (list.find((r) => !r.score.unit)?.score.max ?? top)).toFixed(1).replace(/\.0$/, '').replace('.', ',');
	};
	const predicateOf = (row) => {
		if (!row.score.unit) return scaleLabelMap.get(row.score.x) ?? '–';
		return row.status?.text ?? '–';
	};
	const changeCell = (row) => {
		if (!row.before || !row.status) return { text: '–', tone: 'none' };
		if (row.score.unit !== row.before.unit) return { text: 'Satuan beda', tone: 'same' };
		if (!row.score.unit && row.score.max !== row.before.max) return { text: 'Skala beda', tone: 'same' };
		const diff = Math.round((row.score.x - row.before.x) * 100) / 100;
		if (diff === 0) return { text: 'Tetap', tone: 'same' };
		if (row.score.unit) {
			const sign = diff > 0 ? '+' : '-';
			return { text: `${sign}${formatIdNum(Math.abs(diff))} ${row.score.unit}`, tone: row.status.tone };
		}
		return { text: `${diff > 0 ? '+' : '-'}${formatIdNum(Math.abs(diff))}`, tone: row.status.tone };
	};
	const groupColumns = $derived.by(() => {
		if (groups.length <= 1) return [groups];
		const weights = groups.map(([, list]) => list.length + 1.5);
		const total = weights.reduce((sum, w) => sum + w, 0);
		let bestSplit = groups.length - 1;
		let running = 0;
		for (let i = 0; i < groups.length - 1; i++) {
			running += weights[i];
			if (running >= total - running) {
				bestSplit = i + 1;
				break;
			}
		}
		return [groups.slice(0, bestSplit), groups.slice(bestSplit)];
	});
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
		const rawJourney = history
			.map((t) => {
				const stats = testScaledAvg(t);
				if (!stats) return null;
				const month = formatMonthYear(t.date);
				return {
					id: t.id,
					label: formatMonthYear(t.date, (monthCounts.get(month) ?? 0) > 1),
					value: formatIdNum(stats.value),
					raw: stats.value,
					max: stats.max,
					current: t.id === test.id
				};
			})
			.filter(Boolean);
		const journey = rawJourney
			.map((point, idx) => {
				const prev = rawJourney[idx - 1];
				let tone = 'base';
				if (prev && prev.max === point.max) {
					const diff = point.raw - prev.raw;
					if (diff >= 0.05) tone = 'up';
					else if (diff <= -0.05) tone = 'down';
				}
				return { ...point, tone };
			})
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
	const testHistory = $derived(
		[...data.tests].reverse().map((t) => {
			const stats = testScaledAvg(t);
			const att = t.attendance;
			const attTotal = att
				? (Number(att.present) || 0) + (Number(att.sick) || 0) + (Number(att.permit) || 0) + (Number(att.absent) || 0)
				: 0;
			return {
				...t,
				displayDate: formatDate(t.date),
				avg: stats ? formatIdNum(stats.value) : '',
				max: stats ? formatIdNum(stats.max) : '',
				attSummary: attTotal > 0 ? `Hadir ${Number(att.present) || 0}/${attTotal}` : '',
				active: t.id === test?.id
			};
		})
	);
	const selectingTests = $derived(selectedTestIds.length > 0);
	const allTestsSelected = $derived(
		testHistory.length > 0 && testHistory.every((t) => selectedTestIds.includes(t.id))
	);

	const clearTestSelection = () => {
		selectedTestIds = [];
	};
	const toggleTestSelect = (id) => {
		if (selectedTestIds.includes(id)) {
			selectedTestIds = selectedTestIds.filter((item) => item !== id);
		} else {
			selectedTestIds = [...selectedTestIds, id];
		}
	};
	const toggleSelectAllTests = () => {
		if (allTestsSelected) {
			selectedTestIds = [];
		} else {
			selectedTestIds = testHistory.map((t) => t.id);
		}
	};
	const cancelHold = () => {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = null;
		}
		holdStart = null;
	};
	const onHistoryPointerDown = (event, id) => {
		if (event.button !== undefined && event.button !== 0) return;
		cancelHold();
		holdStart = { x: event.clientX, y: event.clientY };
		holdTimer = setTimeout(() => {
			holdTimer = null;
			suppressClickId = id;
			if (!selectedTestIds.includes(id)) {
				selectedTestIds = [...selectedTestIds, id];
			}
			navigator.vibrate?.(15);
		}, 450);
	};
	const onHistoryPointerMove = (event) => {
		if (!holdStart || !holdTimer) return;
		if (Math.abs(event.clientX - holdStart.x) > 10 || Math.abs(event.clientY - holdStart.y) > 10) {
			cancelHold();
		}
	};
	const onHistoryClick = (id) => {
		if (suppressClickId === id) {
			suppressClickId = '';
			return;
		}
		if (selectingTests) {
			toggleTestSelect(id);
			return;
		}
		goto(`/rapor?p=${data.player.id}&t=${id}`);
	};
	const submitDeleteTests = ({ cancel }) => {
		if (!selectedTestIds.length) {
			cancel();
			return;
		}
		if (!confirm(`Hapus ${selectedTestIds.length} riwayat penilaian terpilih?`)) {
			cancel();
			return;
		}
		bulkDeletingTests = true;
		return async ({ result, update }) => {
			bulkDeletingTests = false;
			if (result.type === 'success') {
				selectedTestIds = [];
			}
			await update();
		};
	};

	$effect(() => {
		const validIds = new Set(data.tests.map((t) => t.id));
		if (selectedTestIds.some((id) => !validIds.has(id))) {
			selectedTestIds = selectedTestIds.filter((id) => validIds.has(id));
		}
	});
</script>

{#if !data.player}
	<p class="p-6">Tambah pemain dulu di menu Skuad.</p>
{:else}
	{#if !test}
		<Hero title={data.player.name}>Belum ada penilaian</Hero>
		<div class="px-5 pt-4">
			<PlayerSelect players={data.players} value={data.player.id} path="/rapor" />
		</div>
		<div class="px-5 py-6">
			<a class="btn-primary" href="/nilai?p={data.player.id}">Mulai nilai</a>
		</div>
	{:else}
		<div class="relative bg-white print:block">
			<!-- Watermark latar belakang -->
			<div class="pointer-events-none fixed inset-0 z-0 hidden items-center justify-center print:flex" aria-hidden="true">
				{#if settings.logo}
					<img src={settings.logo} alt="" class="w-72 object-contain opacity-[0.06] grayscale" />
				{:else}
					<CoachShield initials={kopInitials} watermark class="w-72 opacity-50" />
				{/if}
			</div>

			<header class="relative z-10 bg-white px-5 pt-6 pb-3 text-ink print:px-0 print:pt-0 print:pb-1.5">
				<div class="grid grid-cols-[56px_1fr_56px] items-center gap-3 px-1 sm:grid-cols-[76px_1fr_76px] sm:px-3 print:grid-cols-[72px_1fr_72px] print:px-4">
					<div class="flex h-[64px] w-[56px] items-center justify-center sm:h-[84px] sm:w-[76px] print:h-[78px] print:w-[72px]">
						{#if settings.logo}
							<img
								src={settings.logo}
								alt="Logo {settings.coach || settings.club || settings.web}"
								class="max-h-full max-w-full object-contain"
							/>
						{:else}
							<CoachShield
								initials={kopInitials}
								brandColor={settings.color || DEFAULTS.color}
								accentColor={settings.accent || DEFAULTS.accent}
								class="h-full w-full"
							/>
						{/if}
					</div>

					<div class="min-w-0 text-center">
						<p
							class="text-2xl leading-[1.08] font-bold tracking-wide text-brand sm:text-[28px] print:text-[25px]"
							style="font-family: Georgia, 'Times New Roman', serif;"
						>
							{kopTitle}
						</p>
						<p class="mt-0.5 text-sm font-medium tracking-[0.22em] text-ink sm:text-base print:text-[13px]">
							{kopSubtitle}
						</p>
						{#if kopContacts.length}
							<p class="mt-1.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-[11px] leading-snug text-muted print:mt-1 print:text-[9.5px]">
								{#each kopContacts as item, idx (item)}
									{#if idx > 0}<span class="text-slate-300" aria-hidden="true">|</span>{/if}
									<span>{item}</span>
								{/each}
							</p>
						{/if}
						{#if settings.address}
							<p class="mt-0.5 text-[11px] leading-snug text-muted print:text-[9.5px]">Alamat: {settings.address}</p>
						{/if}
					</div>

					<div aria-hidden="true"></div>
				</div>

				<!-- Garis ganda dengan permata di tengah -->
				<div class="mt-3.5 flex items-center gap-2.5 print:mt-1.5" aria-hidden="true">
					<div class="flex flex-1 flex-col gap-[2px]">
						<div class="h-[1.5px] w-full bg-club"></div>
						<div class="h-[2.5px] w-full bg-brand"></div>
					</div>
					<div class="h-2.5 w-2.5 shrink-0 rotate-45 bg-club"></div>
					<div class="flex flex-1 flex-col gap-[2px]">
						<div class="h-[1.5px] w-full bg-club"></div>
						<div class="h-[2.5px] w-full bg-brand"></div>
					</div>
				</div>

				<h1 class="font-display mt-3 text-center text-2xl leading-tight font-bold tracking-wide text-ink print:mt-1.5 print:text-xl">
					Rapor Perkembangan Pemain
				</h1>
			</header>

			<div class="relative z-30 flex items-end gap-2 px-5 pt-2 print:hidden">
				<div class="min-w-0 flex-1"><PlayerSelect players={data.players} value={data.player.id} path="/rapor" /></div>
				{#if test}
					<label class="label">Periode
						<select class="input" value={test.id} onchange={(e) => goto(`/rapor?p=${data.player.id}&t=${e.currentTarget.value}`)}>
							{#each data.tests as t (t.id)}<option value={t.id}>{t.date}</option>{/each}
						</select>
					</label>
				{/if}
			</div>

			<article class="relative z-10 space-y-4 px-5 py-4 text-sm print:space-y-1.5 print:px-0 print:pt-1 print:pb-11 print:text-[11px]">
			<div class="grid grid-cols-3 gap-x-4 gap-y-2 border-b border-slate-200 pb-3 print:grid-cols-4 print:gap-x-3 print:gap-y-1 print:pb-1.5">
				{#each bio as [key, value]}<div><div class="text-xs text-muted print:text-[10px]">{key}</div><div class="font-semibold text-ink">{value}</div></div>{/each}
			</div>

			{#if scaleList.length}
				<p class="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted print:text-[10px]">
					{#each scaleList as s, idx (s.value)}
						{#if idx > 0}<span class="text-slate-300" aria-hidden="true">·</span>{/if}
						<span class="tabular-nums"><b class="text-ink">{s.value}</b> = {s.label}</span>
					{/each}
				</p>
			{/if}

			<div class="space-y-0 print:grid print:grid-cols-2 print:items-start print:gap-3 print:space-y-0">
				{#each groupColumns as colGroups, colIndex (colIndex)}
					<div
						class={[
							'overflow-x-auto border border-slate-200 print:overflow-visible print:rounded-none print:border print:border-slate-300',
							groupColumns.length === 1
								? 'rounded-md'
								: colIndex === 0
									? 'rounded-t-md border-b-0'
									: 'rounded-b-md border-t-0'
						]}
					>
						<table class="w-full min-w-[480px] border-collapse text-left text-xs print:min-w-0 print:text-[9.5px] print:leading-tight">
							<thead class={colIndex > 0 ? 'hidden print:table-header-group' : ''}>
								<tr class="bg-brand text-on-brand">
									<th class="w-8 border-r px-1.5 py-2 text-center font-semibold print:w-5 print:px-1 print:py-1" style:border-color="var(--on-brand-line)">No</th>
									<th class="border-r px-2 py-2 font-semibold print:px-1 print:py-1" style:border-color="var(--on-brand-line)">Aspek</th>
									<th class="w-20 border-r px-1.5 py-2 text-center font-semibold print:w-11 print:px-0.5 print:py-1 print:text-[8.5px]" style:border-color="var(--on-brand-line)">Sebelumnya</th>
									<th class="w-18 border-r px-1.5 py-2 text-center font-semibold print:w-10 print:px-0.5 print:py-1 print:text-[8.5px]" style:border-color="var(--on-brand-line)">Sekarang</th>
									<th class="w-20 border-r px-1.5 py-2 text-center font-semibold print:w-11 print:px-0.5 print:py-1 print:text-[8.5px]" style:border-color="var(--on-brand-line)">Perubahan</th>
									<th class="w-24 px-2 py-2 font-semibold print:w-14 print:px-1 print:py-1 print:text-[8.5px]">Predikat</th>
								</tr>
							</thead>
							{#each colGroups as [name, list] (name)}
								<tbody class="break-inside-avoid">
									<tr class="border-y border-slate-200 bg-slate-100 print:border-slate-300">
										<th colspan="6" class="px-2 py-1.5 font-display text-sm font-bold text-ink print:px-1.5 print:py-[3px] print:text-[10.5px]">
											<div class="flex items-center justify-between gap-2">
												<span>{name}</span>
												{#if average(list)}
													<span class="tabular-nums text-club">Rata-rata: {average(list)}</span>
												{/if}
											</div>
										</th>
									</tr>
									{#each list as row, rowIndex (row.key)}
										<tr class="border-b border-slate-100 even:bg-slate-50/50 print:border-slate-200">
											<td class="border-r border-slate-200 px-1.5 py-1.5 text-center text-muted tabular-nums print:border-slate-300 print:px-1 print:py-[2.5px]">{rowIndex + 1}</td>
											<td class="border-r border-slate-200 px-2 py-1.5 text-ink print:border-slate-300 print:px-1 print:py-[2.5px]">{row.score.name}</td>
											<td class="border-r border-slate-200 px-1.5 py-1.5 text-center text-muted tabular-nums print:border-slate-300 print:px-0.5 print:py-[2.5px]">
												{row.before ? show(row.before) : '–'}
											</td>
											<td class="border-r border-slate-200 px-1.5 py-1.5 text-center font-semibold text-ink tabular-nums print:border-slate-300 print:px-0.5 print:py-[2.5px]">
												{show(row.score)}
											</td>
											<td
												class={[
													'border-r border-slate-200 px-1.5 py-1.5 text-center tabular-nums print:border-slate-300 print:px-0.5 print:py-[2.5px]',
													changeCell(row).tone === 'up'
														? 'font-semibold text-[#14784a]'
														: changeCell(row).tone === 'down'
															? 'font-semibold text-red-600'
															: 'text-muted'
												]}
											>
												{changeCell(row).text}
											</td>
											<td class="px-2 py-1.5 text-ink print:px-1 print:py-[2.5px]">{predicateOf(row)}</td>
										</tr>
									{/each}
								</tbody>
							{/each}
						</table>
					</div>
				{/each}
			</div>

			{#if summary}
				<section class="break-inside-avoid rounded-md border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 print:px-2.5 print:py-1.5">
					<div class="flex flex-col gap-3 sm:flex-row sm:items-stretch print:flex-row print:items-stretch print:gap-2.5">
						<div class="flex items-baseline gap-2 border-b border-slate-200 pb-2 sm:w-28 sm:shrink-0 sm:flex-col sm:justify-center sm:gap-0.5 sm:border-r sm:border-b-0 sm:pr-3 sm:pb-0 print:w-20 print:shrink-0 print:flex-col print:justify-center print:gap-0 print:border-r print:border-b-0 print:pr-2.5 print:pb-0">
							<span class="text-xs font-medium text-muted print:text-[10px]">Rata-rata</span>
							<strong class="font-display text-4xl leading-none font-bold text-brand tabular-nums print:text-2xl">{summary.avg}</strong>
							<span class="text-xs text-muted print:text-[9.5px]">dari {summary.max}</span>
							{#if summary.trendLabel}
								<span
									class={[
										'text-xs font-semibold tabular-nums print:text-[10px]',
										summary.tone === 'up' ? 'text-[#14784a]' : summary.tone === 'down' ? 'text-red-600' : 'text-muted'
									]}
								>
									{summary.trendLabel}
								</span>
							{/if}
						</div>

						<div class="min-w-0 flex-1 space-y-2 print:space-y-1">
							<p class="text-sm leading-relaxed text-ink print:text-[10.5px] print:leading-snug">
								<b class="text-brand">Kesimpulan.</b> {summary.text}
							</p>
							{#if summary.journey.length > 0}
								<p class="border-t border-slate-200 pt-1.5 text-xs text-muted print:pt-1 print:text-[10px]">
									Perjalanan nilai rata-rata:
									<span class="ml-1 inline-flex flex-wrap items-center gap-x-1 gap-y-0.5">
										{#each summary.journey as point, idx (point.id)}
											{#if idx > 0}<span aria-hidden="true">→</span>{/if}
											<span
												class={[
													'tabular-nums',
													point.tone === 'up'
														? 'font-semibold text-[#14784a]'
														: point.tone === 'down'
															? 'font-semibold text-red-600'
															: 'text-ink',
													point.current && 'underline decoration-brand underline-offset-2'
												]}
											>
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
				<section class="break-inside-avoid rounded-md border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 print:px-2.5 print:py-1">
					<div class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
						<h2 class="title text-brand text-base print:text-xs">Kekuatan</h2>
						<p class="text-xs text-muted print:text-[10px]">
							Dominan di
							<b class="text-ink">{strengths.categories.map((c) => `${c.name} (${c.avg})`).join(', ')}</b>
						</p>
					</div>
					<div class="mt-1.5 flex flex-wrap items-center gap-1.5 print:mt-1 print:gap-1">
						{#each strengths.aspects as row (row.key)}
							<span class="rounded border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-ink print:px-1.5 print:py-0 print:text-[10px]">
								{row.score.name}
							</span>
						{/each}
					</div>
				</section>
			{/if}

			{#if attendance}
				<section class="break-inside-avoid rounded-md border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 print:px-2.5 print:py-1.5">
					<div class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
						<h2 class="title text-brand text-base print:text-xs">Kehadiran Latihan</h2>
						{#if attendance.period}
							<span class="text-xs text-muted print:text-[10px]">{attendance.period}</span>
						{/if}
					</div>
					<dl class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4 print:mt-1 print:grid-cols-4 print:gap-1.5">
						<div class="rounded border border-slate-200 bg-white px-2.5 py-1.5 print:px-2 print:py-0.5">
							<dt class="text-[11px] text-muted print:text-[9.5px]">Hadir</dt>
							<dd class="font-semibold text-brand tabular-nums print:text-[11px]">
								{attendance.present} dari {attendance.total}
								{#if attendance.total > 0}<span class="text-xs font-normal text-muted print:text-[9.5px]">({attendance.percent}%)</span>{/if}
							</dd>
						</div>
						<div class="rounded border border-slate-200 bg-white px-2.5 py-1.5 print:px-2 print:py-0.5">
							<dt class="text-[11px] text-muted print:text-[9.5px]">Sakit</dt>
							<dd class="font-semibold text-ink tabular-nums print:text-[11px]">{attendance.sick}</dd>
						</div>
						<div class="rounded border border-slate-200 bg-white px-2.5 py-1.5 print:px-2 print:py-0.5">
							<dt class="text-[11px] text-muted print:text-[9.5px]">Izin</dt>
							<dd class="font-semibold text-ink tabular-nums print:text-[11px]">{attendance.permit}</dd>
						</div>
						<div class="rounded border border-slate-200 bg-white px-2.5 py-1.5 print:px-2 print:py-0.5">
							<dt class="text-[11px] text-muted print:text-[9.5px]">Tanpa Keterangan</dt>
							<dd class="font-semibold text-ink tabular-nums print:text-[11px]">{attendance.absent}</dd>
						</div>
					</dl>
				</section>
			{/if}

			{#if test.note || test.focus}
				<div class={['space-y-3 print:grid print:gap-2 print:space-y-0', test.note && test.focus ? 'print:grid-cols-2' : 'print:grid-cols-1']}>
					{#if test.note}
						<section class="break-inside-avoid rounded-md border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 print:px-2.5 print:py-1">
							<h3 class="title text-brand text-base print:text-xs">Saran & pesan pelatih</h3>
							<p class="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap text-ink print:mt-0.5 print:text-[10.5px] print:leading-snug">{test.note}</p>
						</section>
					{/if}
					{#if test.focus}
						<section class="break-inside-avoid rounded-md border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 print:px-2.5 print:py-1">
							<h3 class="title text-brand text-base print:text-xs">Fokus periode berikutnya</h3>
							<p class="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap text-ink print:mt-0.5 print:text-[10.5px] print:leading-snug">{test.focus}</p>
						</section>
					{/if}
				</div>
			{/if}

			<div class="break-inside-avoid pt-5 text-right leading-tight text-ink print:pt-5 print:text-[11px]">
				<p>Pelatih,</p>
				<div class="h-16 print:h-14"></div>
				<b>{test.coach || '....................'}</b>
			</div>

			<div class="flex gap-2 print:hidden">
				<button class="btn-club font-display flex-1 py-3 text-lg" onclick={() => window.print()}>Cetak / simpan PDF</button>
				<a class="btn" href="/nilai?p={data.player.id}&t={test.id}">Ubah nilai</a>
			</div>

			<section class="space-y-3 border-t border-slate-200 pt-4 print:hidden">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<div>
						<h2 class="title text-base text-ink">Riwayat penilaian</h2>
						{#if !selectingTests}
							<p class="text-xs text-muted">Tahan baris penilaian untuk memilih beberapa riwayat.</p>
						{/if}
					</div>
				</div>

				{#if form?.error}
					<p role="alert" class="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">{form.error}</p>
				{/if}
				{#if form?.message}
					<p role="status" class="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{form.message}</p>
				{/if}

				{#if selectingTests}
					<div class="flex flex-wrap items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2">
						<span class="text-xs font-semibold text-brand tabular-nums">{selectedTestIds.length} dipilih</span>
						<button type="button" class="btn px-2.5 py-1 text-xs" onclick={toggleSelectAllTests}>
							{allTestsSelected ? 'Batal semua' : 'Pilih semua'}
						</button>
						<button type="button" class="btn px-2.5 py-1 text-xs" onclick={clearTestSelection}>Batal</button>
						<form method="POST" action="?/deleteMany" {@attach enhance(submitDeleteTests)} class="ml-auto">
							<input type="hidden" name="ids" value={JSON.stringify(selectedTestIds)} />
							<button
								type="submit"
								disabled={bulkDeletingTests}
								class="btn border-red-600 bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
							>
								{#if bulkDeletingTests}<Spinner /><span>Menghapus...</span>{:else}Hapus ({selectedTestIds.length}){/if}
							</button>
						</form>
					</div>
				{/if}

				<ul class="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-white">
					{#each testHistory as item (item.id)}
						<li class={[selectedTestIds.includes(item.id) ? 'bg-slate-100' : item.active ? 'bg-slate-50/70' : 'bg-white']}>
							<div class="flex items-center gap-2 px-3 py-2.5">
								<button
									type="button"
									class="flex min-w-0 flex-1 cursor-pointer items-center gap-3 text-left select-none"
									onpointerdown={(e) => onHistoryPointerDown(e, item.id)}
									onpointermove={onHistoryPointerMove}
									onpointerup={cancelHold}
									onpointercancel={cancelHold}
									onpointerleave={cancelHold}
									oncontextmenu={(e) => { if (selectingTests) e.preventDefault(); }}
									onclick={() => onHistoryClick(item.id)}
								>
									{#if selectingTests}
										<input
											type="checkbox"
											checked={selectedTestIds.includes(item.id)}
											aria-label="Pilih penilaian {item.displayDate}"
											tabindex="-1"
											class="pointer-events-none h-4 w-4 shrink-0 accent-brand"
										/>
									{/if}
									<span class="min-w-0 flex-1">
										<span class="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-ink">
											<span>{item.displayDate}</span>
											{#if item.active}
												<span class="rounded bg-brand/10 px-1.5 py-0.5 text-[10px] font-semibold text-brand">Aktif</span>
											{/if}
										</span>
										<span class="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted">
											{#if item.coach}<span>{item.coach}</span>{/if}
											{#if item.attSummary}<span>{item.attSummary}</span>{/if}
										</span>
									</span>
									{#if item.avg}
										<span class="font-display shrink-0 text-xl font-bold text-brand tabular-nums">{item.avg}</span>
									{/if}
								</button>
								{#if !selectingTests}
									<a class="btn shrink-0 px-2.5 py-1 text-xs" href="/nilai?p={data.player.id}&t={item.id}">Ubah</a>
								{/if}
							</div>
						</li>
					{/each}
				</ul>
			</section>
		</article>

			<footer class="relative z-10 mt-4 bg-white pb-4 print:fixed print:inset-x-0 print:bottom-0 print:mt-0 print:pb-0" aria-label="Footer rapor">
				<div class="flex items-center gap-2 sm:gap-3">
					<svg class="h-5 w-10 shrink-0 sm:w-20 print:w-24" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
						<polygon points="0,0 84,0 92,12 84,24 0,24" fill="var(--brand)" />
						<polygon points="0,0 90,0 98,12 90,24 84,24 92,12 84,0" fill="var(--club)" />
					</svg>
					<div class="min-w-0 flex-1 text-center">
						<p class="text-[9.5px] leading-tight font-bold tracking-[0.08em] text-ink sm:text-[10.5px] print:text-[9.5px]">
							{kopTagline}
						</p>
						{#if footerMeta.length}
							<p class="mt-0.5 text-[9px] leading-tight text-muted sm:text-[10px] print:text-[8.5px]">
								{footerMeta.join(' • ')}
							</p>
						{/if}
					</div>
					<svg class="h-5 w-10 shrink-0 sm:w-20 print:w-24" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">
						<polygon points="100,0 16,0 8,12 16,24 100,24" fill="var(--brand)" />
						<polygon points="100,0 10,0 2,12 10,24 16,24 8,12 16,0" fill="var(--club)" />
					</svg>
				</div>
			</footer>
		</div>
	{/if}
{/if}
