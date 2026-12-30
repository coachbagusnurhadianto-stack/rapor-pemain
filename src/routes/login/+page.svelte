<script>
	import { enhance } from '$app/forms';
	import Spinner from '#lib/Spinner.svelte';

	let { data, form } = $props();
	let showPassword = $state(false);
	let submitting = $state(false);
	// svelte-ignore state_referenced_locally
	let username = $state(form?.username ?? '');
	let password = $state('');
	let clientError = $state('');
	const errorMessage = $derived(clientError || form?.error || '');

	const submitEnhance = ({ cancel }) => {
		clientError = '';
		if (!username.trim()) {
			clientError = 'Username wajib diisi.';
			cancel();
			return;
		}
		if (!password.trim()) {
			clientError = 'Password wajib diisi.';
			cancel();
			return;
		}
		submitting = true;
		return async ({ update }) => {
			submitting = false;
			await update();
		};
	};
</script>

<svelte:head>
	<title>Masuk — {data.settings.web}</title>
</svelte:head>

<div class="flex min-h-dvh flex-col bg-white sm:items-center sm:justify-center sm:bg-transparent sm:p-6 md:p-8">
	<div
		class="flex flex-1 flex-col bg-white sm:w-full sm:max-w-md sm:flex-none sm:overflow-hidden sm:rounded-2xl sm:border sm:border-slate-300/80 sm:shadow-sm md:grid md:max-w-3xl md:grid-cols-12"
	>
		<header
			class="relative overflow-hidden bg-brand px-6 pt-10 pb-8 text-on-brand sm:px-8 sm:pt-9 sm:pb-8 md:col-span-5 md:flex md:flex-col md:justify-between md:p-8"
		>
			<div
				class="pointer-events-none absolute -top-8 -right-8 h-[150%] w-16 rotate-[24deg] bg-club md:-top-10 md:-right-10 md:w-20"
				aria-hidden="true"
			></div>

			<div class="relative z-10">
				{#if data.settings.logo}
					<img src={data.settings.logo} alt="Logo" class="mb-3 h-12 w-12 object-contain" />
				{/if}
				<p class="text-sm font-medium text-on-brand-muted">Akses pelatih</p>
				<h1 class="font-display mt-2 max-w-[88%] text-5xl leading-[0.95] font-bold break-words md:max-w-none md:text-6xl">
					{data.settings.web}
				</h1>
				<p class="mt-3 max-w-xs text-sm leading-relaxed text-on-brand-muted">
					Kelola data skuad, catat hasil penilaian, dan cetak rapor perkembangan pemain.
				</p>
			</div>

			<div class="relative z-10 mt-6 border-t pt-4 text-xs text-on-brand-muted md:mt-12" style:border-color="var(--on-brand-line)">
				<span>{data.settings.club}</span>
			</div>
		</header>

		<section class="flex flex-1 flex-col justify-between px-6 py-8 pb-[max(2rem,env(safe-area-inset-bottom))] sm:flex-none sm:p-8 md:col-span-7 md:justify-center md:p-10">
			<form method="POST" novalidate {@attach enhance(submitEnhance)} class="w-full space-y-5">
				<div class="space-y-1">
					<h2 class="text-xl font-semibold text-ink">Masuk sebagai coach</h2>
					<p class="text-sm text-muted">Masukkan username dan password akun admin untuk membuka dasbor.</p>
				</div>

				<div class="space-y-2">
					<label class="label" for="username">Username</label>
					<input
						id="username"
						name="username"
						type="text"
						required
						bind:value={username}
						oninput={() => (clientError = '')}
						autocomplete="username"
						autocapitalize="none"
						spellcheck="false"
						enterkeyhint="next"
						placeholder="coach"
						aria-invalid={errorMessage ? 'true' : undefined}
						class="block h-12 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-base text-ink transition-colors placeholder:text-slate-400 focus:border-brand"
					/>
				</div>

				<div class="space-y-2">
					<label class="label" for="password">Password</label>
					<div class="relative">
						<input
							id="password"
							name="password"
							type={showPassword ? 'text' : 'password'}
							required
							bind:value={password}
							oninput={() => (clientError = '')}
							autocomplete="current-password"
							enterkeyhint="go"
							placeholder="Masukkan password"
							aria-invalid={errorMessage ? 'true' : undefined}
							aria-describedby={errorMessage ? 'login-error' : undefined}
							class="block h-12 w-full rounded-lg border border-slate-300 bg-white pr-12 pl-3.5 text-base text-ink transition-colors placeholder:text-slate-400 focus:border-brand"
						/>
						<button
							type="button"
							onclick={() => (showPassword = !showPassword)}
							aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
							aria-pressed={showPassword}
							class="absolute top-1/2 right-1 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted transition-colors hover:bg-slate-100 hover:text-ink"
						>
							{#if showPassword}
								<svg class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
									<path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49" />
									<path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
									<path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143" />
									<path d="m2 2 20 20" />
								</svg>
							{:else}
								<svg class="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
									<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0" />
									<circle cx="12" cy="12" r="3" />
								</svg>
							{/if}
						</button>
					</div>
				</div>

				{#if errorMessage}
					<div
						id="login-error"
						role="alert"
						class="flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-3 text-sm text-red-700"
					>
						<svg class="mt-0.5 h-[18px] w-[18px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
							<circle cx="12" cy="12" r="10" />
							<line x1="12" x2="12" y1="8" y2="12" />
							<line x1="12" x2="12.01" y1="16" y2="16" />
						</svg>
						<span>{errorMessage}</span>
					</div>
				{/if}

				<button
					type="submit"
					disabled={submitting}
					class="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand px-4 text-base font-semibold text-on-brand transition-colors hover:brightness-115 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
				>
					{#if submitting}<Spinner /><span>Memeriksa...</span>{:else}Masuk{/if}
				</button>
			</form>

			<p class="mt-8 text-xs text-muted sm:mt-6">
				Sesi aktif selama 30 hari di perangkat ini.
			</p>
		</section>
	</div>
</div>
