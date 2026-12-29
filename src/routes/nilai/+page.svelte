<script>
	import { enhance } from '$app/forms';
	import Spinner from '#lib/Spinner.svelte';
	import ScoreForm from './ScoreForm.svelte';

	let { data, form } = $props();
	let deletingId = $state('');
	const test = $derived(data.tests.find((t) => t.id === data.editId));

	const submitDelete = (id) => ({ cancel }) => {
		if (!confirm('Hapus penilaian ini?')) {
			cancel();
			return;
		}
		deletingId = id;
		return async ({ update }) => {
			deletingId = '';
			await update();
		};
	};
</script>

{#if !data.player}
	<p class="p-6">Tambah pemain dulu di menu Skuad.</p>
{:else}
	{#if form?.error}<p class="bg-red-50 px-6 py-3 text-sm text-red-700">{form.error}</p>{/if}

	{#key `${data.player.id}/${test?.id}`}
		<ScoreForm player={data.player} {test} settings={data.settings} today={data.today} />
	{/key}

	{#if data.tests.length}
		<section class="border-t border-slate-200 px-6 py-4">
			<h2 class="title mb-2">Riwayat</h2>
			{#each data.tests as t (t.id)}
				<div class="flex items-center justify-between gap-2 border-t border-slate-100 py-2 text-sm">
					<span>{t.date}</span>
					<div class="flex gap-2">
						<a class="btn" href="/nilai?p={data.player.id}&t={t.id}">Ubah</a>
						<form method="POST" action="?/delete" {@attach enhance(submitDelete(t.id))}>
							<input type="hidden" name="id" value={t.id} />
							<button type="submit" disabled={deletingId === t.id} class="btn-danger disabled:opacity-60">
								{#if deletingId === t.id}<Spinner /><span>Menghapus...</span>{:else}Hapus{/if}
							</button>
						</form>
					</div>
				</div>
			{/each}
		</section>
	{/if}
{/if}
