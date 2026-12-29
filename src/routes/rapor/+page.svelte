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
</script>

{#if !data.player}
	<p class="p-6">Tambah pemain dulu di menu Skuad.</p>
{:else}
	{#if !test}
		<Hero title={data.player.name}>Belum ada penilaian</Hero>
	{:else}
		<header class="bg-brand relative overflow-hidden px-6 py-6 text-white print:py-4">
			<div class="bg-club absolute -top-6 -right-7 h-[120%] w-16 rotate-[24deg]" aria-hidden="true"></div>
			<div class="relative">
				<div class="mb-3 flex items-center gap-2 text-sm text-white/75">
					{#if settings.logo}<img src={settings.logo} alt="Logo" class="h-10 w-10 object-contain" />{/if}
					<span>Rapor pemain {settings.club}<br />{settings.address}</span>
				</div>
				<h1 class="font-display max-w-[85%] text-5xl leading-[0.95] font-bold break-words print:text-4xl">{data.player.name}</h1>
				{#if average(rows)}
					<div class="mt-4 flex items-end gap-4">
						<strong class="font-display text-8xl leading-[0.8] font-bold print:text-6xl">{average(rows)}</strong>
						<p class="text-sm text-white/75">
							{#if trend}<span class="font-display block text-2xl font-bold text-white">{trend}</span>dari {previous.date}{:else}Rata-rata dari {top}{/if}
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
		<article class="space-y-4 px-6 py-4 text-sm print:space-y-2 print:px-0 print:py-3 print:text-[11px]">
			<div class="grid grid-cols-3 gap-x-4 gap-y-2 border-b border-slate-200 pb-3">
				{#each bio as [key, value]}<div><div class="text-xs text-slate-500">{key}</div><div class="font-semibold">{value}</div></div>{/each}
			</div>

			<div class="text-xs text-slate-500">
				<p>{previous ? `Penilaian ${test.date}, dibandingkan ${previous.date}` : `Penilaian ${test.date}, belum ada pembanding`}</p>
				<p class="flex flex-wrap gap-x-3">{#each parseScale(settings.scale) as s}<span>{s.value} = {s.label}</span>{/each}</p>
				{#if previous}
					<p class="mt-1 flex gap-4">
						<span><i class="bg-brand mr-1 inline-block h-2 w-3"></i>Tetap</span>
						<span><i class="mr-1 inline-block h-2 w-3 bg-[#1b9a5b]"></i>Naik</span>
						<span><i class="border-club mr-1 inline-block h-2 w-3 border-2"></i>Turun</span>
					</p>
				{/if}
			</div>

			<div class="print:columns-2 print:gap-8">
				{#each groups as [name, list] (name)}
					<section class="mb-4 break-inside-avoid print:mb-2">
						<h2 class="title border-brand flex justify-between border-b-2 pb-1 print:text-base"><span>{name}</span><span>{average(list)}</span></h2>
						{#each list as row (row.key)}
							<div class="flex items-center justify-between gap-3 border-b border-slate-100 py-1.5 print:py-1">
								<span>{row.score.name}</span>
								{#if row.score.unit}
									<span class="flex shrink-0 items-center gap-2">
										{#if row.before}<span class="text-slate-500">{show(row.before)}</span>{/if}
										<b>{show(row.score)}</b>
										{#if row.status}<span class={['text-xs font-semibold', row.status.tone === 'up' ? 'text-[#14784a]' : row.status.tone === 'down' ? 'text-club' : 'text-slate-500']}>{row.status.text}</span>{/if}
									</span>
								{:else}
									<Blocks score={row.score} before={row.before} />
								{/if}
							</div>
						{/each}
					</section>
				{/each}
			</div>

			{#if test.note}<div class="break-inside-avoid"><h3 class="title">Saran & pesan pelatih</h3><p class="whitespace-pre-wrap">{test.note}</p></div>{/if}
			{#if test.focus}<div class="break-inside-avoid"><h3 class="title">Fokus periode berikutnya</h3><p class="whitespace-pre-wrap">{test.focus}</p></div>{/if}

			<div class="break-inside-avoid pt-2 text-right print:pt-0">Pelatih,<div class="h-12 print:h-8"></div><b>{test.coach || '....................'}</b></div>

			<div class="flex gap-2 print:hidden">
				<button class="btn border-club bg-club font-display flex-1 py-3 text-lg text-white" onclick={() => window.print()}>Cetak / simpan PDF</button>
				<a class="btn" href="/nilai?p={data.player.id}&t={test.id}">Ubah nilai</a>
			</div>
		</article>
	{/if}
{/if}
