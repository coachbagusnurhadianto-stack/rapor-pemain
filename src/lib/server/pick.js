import { getPlayers, getTests } from '#lib/server/db.js';

/** Pemain terpilih dari ?p= beserta riwayat penilaiannya */
export async function pickPlayer(url) {
	const players = await getPlayers();
	const player = players.find((p) => p.id === url.searchParams.get('p')) ?? players[0] ?? null;
	const tests = player ? await getTests(player.id, player.sport) : [];
	return { players, player, tests };
}
