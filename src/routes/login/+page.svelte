<script>
	let { form } = $props();
</script>

<form method="POST" class="card mx-auto mt-16 max-w-sm space-y-3">
	<h1 class="title">Masuk</h1>
	<label class="label">Password<input class="input" type="password" name="password" required /></label>
	{#if form?.error}<p class="text-sm text-red-600">{form.error}</p>{/if}
	<button class="btn-primary w-full">Masuk</button>
</form>
