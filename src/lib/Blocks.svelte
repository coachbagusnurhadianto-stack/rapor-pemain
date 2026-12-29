<script>
	let { score, before } = $props();
	const old = $derived(before && !before.unit && before.max === score.max ? before.x : score.x);
	const delta = $derived(Math.round((score.x - old) * 100) / 100);
	const tone = (i) =>
		i <= score.x
			? i > old ? 'bg-[#1b9a5b]' : 'bg-brand'
			: i <= old ? 'border-2 border-red-600' : 'bg-slate-200';
</script>

<span class="flex shrink-0 items-center gap-2 print:gap-1" aria-label="{score.x} dari {score.max}">
	<span class="flex gap-[3px] print:hidden" aria-hidden="true">
		{#each { length: score.max }, i}
			<i class={['block h-3 -skew-x-[18deg]', score.max > 5 ? 'w-2' : 'w-5', tone(i + 1)]}></i>
		{/each}
	</span>
	<b class="font-display w-4 text-right text-lg leading-none tabular-nums print:w-auto print:text-base">{score.x}</b>
	{#if delta}
		<span class={['w-6 text-xs font-semibold tabular-nums print:w-auto print:text-[11px]', delta > 0 ? 'text-[#14784a]' : 'text-red-600']}>{delta > 0 ? `+${delta}` : delta}</span>
	{:else}
		<span class="w-6 print:hidden" aria-hidden="true"></span>
	{/if}
</span>
