// Secret Mission Assignment & Task Progress Engine
// Assigns distinct secret landmarks to each player; holding DO TASK for 2.0s inside a target landmark completes it.

import { TRANSLATIONS, getLang } from './i18n.js';

export const TASK_DURATION_SEC = 2.0;

/**
 * Formats a task label in the active language so switching VI/EN mid-match updates missions live.
 */
export function getTaskDisplayLabel(task, lang = getLang()) {
    const verbs = (TRANSLATIONS[lang] || TRANSLATIONS.vi).taskVerbs;
    const verb = verbs[(task.verbIndex ?? 0) % verbs.length];
    const lmName = lang === 'en' ? (task.landmarkNameEn || task.landmarkName) : task.landmarkName;
    return `${verb} ${lmName}`;
}

/**
 * Assigns `count` unique landmarks from `map.landmarks` to a player,
 * offsetting starts across players so players don't get identical lists.
 */
export function assignSecretTasks(map, count, playerIndex = 0) {
    const pool = [...map.landmarks];
    // Fisher-Yates shuffle
    for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    // Rotate pool slightly by playerIndex to diversify first destinations
    const offset = (playerIndex * 2) % pool.length;
    const selected = [];
    for (let i = 0; i < Math.min(count, pool.length); i++) {
        const lm = pool[(offset + i) % pool.length];
        const verbIndex = (i + playerIndex * 3) % TRANSLATIONS.vi.taskVerbs.length;
        const task = {
            landmarkId: lm.id,
            landmarkName: lm.name,
            landmarkNameEn: lm.nameEn || lm.name,
            verbIndex,
            done: false
        };
        task.label = getTaskDisplayLabel(task, getLang());
        selected.push(task);
    }
    return selected;
}

/**
 * Returns the landmark ID the player is currently standing inside, or null.
 */
export function findCurrentLandmark(player, map) {
    for (const lm of map.landmarks) {
        const dist = Math.hypot(player.x - lm.x, player.y - lm.y);
        if (dist <= lm.radius) {
            return lm;
        }
    }
    return null;
}

/**
 * Updates a player's task hold progress.
 * Returns { completedTask, nearTargetLandmarkId, progress }
 */
export function updatePlayerMission(player, map, isHoldingTask, dt) {
    if (!player.alive || !player.tasks) {
        player.isDoingTask = false;
        player.taskProgress = 0;
        return { completedTask: null, nearLandmarkId: null, progress: 0 };
    }

    const currentLm = findCurrentLandmark(player, map);
    const matchingTask = currentLm
        ? player.tasks.find((t) => !t.done && t.landmarkId === currentLm.id)
        : null;

    if (!matchingTask) {
        player.isDoingTask = false;
        player.taskProgress = 0;
        return {
            completedTask: null,
            nearLandmarkId: currentLm ? currentLm.id : null,
            nearTargetLandmarkId: null,
            progress: 0
        };
    }

    if (isHoldingTask && player.speed < 28) {
        player.isDoingTask = true;
        player.taskProgress = (player.taskProgress || 0) + dt / TASK_DURATION_SEC;

        if (player.taskProgress >= 1) {
            matchingTask.done = true;
            player.taskProgress = 0;
            player.isDoingTask = false;
            return {
                completedTask: matchingTask,
                nearLandmarkId: currentLm.id,
                nearTargetLandmarkId: null,
                progress: 1
            };
        }

        return {
            completedTask: null,
            nearLandmarkId: currentLm.id,
            nearTargetLandmarkId: matchingTask.landmarkId,
            progress: Math.min(1, player.taskProgress)
        };
    } else {
        player.isDoingTask = false;
        player.taskProgress = Math.max(0, (player.taskProgress || 0) - dt * 1.4);
        return {
            completedTask: null,
            nearLandmarkId: currentLm.id,
            nearTargetLandmarkId: matchingTask.landmarkId,
            progress: player.taskProgress
        };
    }
}
