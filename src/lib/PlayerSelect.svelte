<script>
	import { goto } from '$app/navigation';
	let { players, value, path } = $props();
</script>

<label class="label">Pemain
	<select class="input" {value} onchange={(e) => goto(`${path}?p=${e.currentTarget.value}`)}>
		{#each players as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
	</select>
</label>
