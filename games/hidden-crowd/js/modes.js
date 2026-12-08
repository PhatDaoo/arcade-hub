// Game Mode Rules & Win/Loss Evaluation
// Mode A: Assassin Brawl (2–6P Free-for-All)
// Mode B: Sniper vs Spies (1 vs Many, 2–6P)

import { t } from './i18n.js';

export const MODE_CONFIG = {
    assassin: {
        id: 'assassin',
        name: 'Assassin Brawl',
        roundDurationSec: 150,
        tasksPerPlayer: 3,
        strikeRange: 44,
        wrongStrikeRevealSec: 2.5,
        wrongStrikeCooldownSec: 8.0,
        smokeDurationSec: 3.0,
        smokeRadius: 115
    },
    sniper: {
        id: 'sniper',
        name: 'Sniper vs Spies',
        roundDurationSec: 90,
        tasksPerSpy: 4,
        shotHitRadius: 22,
        markRadius: 34,
        smokeDurationSec: 3.0,
        smokeRadius: 120
    }
};

/**
 * Selects which active player slot becomes the Sniper in Mode B.
 */
export function pickSniperSlot(activeSlots, sniperPref, lastSniperSlot) {
    if (activeSlots.length === 0) return null;

    if (sniperPref && sniperPref.startsWith('P')) {
        const chosen = Number(sniperPref.slice(1));
        if (activeSlots.includes(chosen)) return chosen;
    }

    if (sniperPref === 'rotate' && lastSniperSlot != null) {
        const idx = activeSlots.indexOf(lastSniperSlot);
        if (idx >= 0) {
            return activeSlots[(idx + 1) % activeSlots.length];
        }
    }

    return activeSlots[Math.floor(Math.random() * activeSlots.length)];
}

/**
 * Computes total shared tasks required for Spies to win in Mode B.
 */
export function getSniperModeTaskTarget(spyCount) {
    if (spyCount <= 1) return 4;
    // Scales smoothly so team has a crisp 90s target even if 1 spy gets eliminated
    return Math.min(spyCount * 4, 4 + (spyCount - 1) * 2);
}

/**
 * Computes starting Sniper ammo: N_spies + 1 (minimum 2).
 */
export function getSniperAmmo(spyCount) {
    return Math.max(2, spyCount + 1);
}

/**
 * Evaluates win conditions for both modes.
 * Returns null if match continues, or { winnerTeam, title, subtitle, winnerSlots }.
 */
export function evaluateWinCondition(state) {
    if (state.mode === 'assassin') {
        const players = state.players;
        // 1. Did anyone finish all 3 secret missions?
        const missionWinner = players.find((p) => p.alive && p.tasksDone >= p.tasksTotal);
        if (missionWinner) {
            return {
                winnerTeam: 'assassin',
                title: t('winPlayerTitle', { name: missionWinner.name }),
                subtitle: t('winAssassinTasksSub', { total: missionWinner.tasksTotal }),
                winnerSlots: [missionWinner.slot]
            };
        }

        // 2. Last player standing (if >= 2 players started)
        const alivePlayers = players.filter((p) => p.alive);
        if (players.length >= 2 && alivePlayers.length <= 1) {
            if (alivePlayers.length === 1) {
                const survivor = alivePlayers[0];
                return {
                    winnerTeam: 'assassin',
                    title: t('winPlayerTitle', { name: survivor.name }),
                    subtitle: t('winAssassinLastSub'),
                    winnerSlots: [survivor.slot]
                };
            }
            return {
                winnerTeam: 'draw',
                title: t('winDrawTitle'),
                subtitle: t('winDrawNoSurvivor'),
                winnerSlots: []
            };
        }

        // 3. Time expired -> highest tasks done, tiebreak by kills (draw if tied)
        if (state.timeLeft <= 0) {
            const sorted = [...alivePlayers].sort((a, b) => (b.tasksDone - a.tasksDone) || (b.kills - a.kills));
            const best = sorted[0];
            const second = sorted[1];
            if (best && (!second || best.tasksDone !== second.tasksDone || best.kills !== second.kills)) {
                return {
                    winnerTeam: 'assassin',
                    title: t('winTimeoutPlayerTitle', { name: best.name }),
                    subtitle: t('winTimeoutPlayerSub', { done: best.tasksDone, total: best.tasksTotal, kills: best.kills }),
                    winnerSlots: [best.slot]
                };
            }
            return {
                winnerTeam: 'draw',
                title: t('winTimeoutDrawTitle'),
                subtitle: t('winTimeoutDrawSub'),
                winnerSlots: []
            };
        }

        return null;
    }

    // Mode B: Sniper vs Spies
    const spies = state.players.filter((p) => p.role === 'spy');
    const sniper = state.players.find((p) => p.role === 'sniper');
    const aliveSpies = spies.filter((p) => p.alive);

    // 1. All spies eliminated -> Sniper wins
    if (spies.length > 0 && aliveSpies.length === 0) {
        return {
            winnerTeam: 'sniper',
            title: t('winSniperTitle', { name: sniper ? sniper.name : 'SNIPER' }),
            subtitle: t('winSniperElimSub'),
            winnerSlots: sniper ? [sniper.slot] : []
        };
    }

    // 2. Spies completed enough total tasks -> Spies win
    if (state.teamTasksDone >= state.teamTasksTotal) {
        return {
            winnerTeam: 'spies',
            title: t('winSpiesTitle'),
            subtitle: t('winSpiesTasksSub', { total: state.teamTasksTotal }),
            winnerSlots: spies.map((s) => s.slot)
        };
    }

    // 3. Sniper out of ammo while >= 1 spy is still alive -> Spies win
    if (state.sniper.ammoLeft <= 0 && aliveSpies.length > 0) {
        return {
            winnerTeam: 'spies',
            title: t('winSpiesTitle'),
            subtitle: t('winSpiesAmmoSub', { alive: aliveSpies.length }),
            winnerSlots: spies.map((s) => s.slot)
        };
    }

    // 4. Time expired -> Sniper wins
    if (state.timeLeft <= 0) {
        return {
            winnerTeam: 'sniper',
            title: t('winSniperTimeoutTitle', { name: sniper ? sniper.name : 'SNIPER' }),
            subtitle: t('winSniperTimeoutSub', { done: state.teamTasksDone, total: state.teamTasksTotal }),
            winnerSlots: sniper ? [sniper.slot] : []
        };
    }

    return null;
}
