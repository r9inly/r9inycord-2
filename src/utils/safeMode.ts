/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// Safe mode: one start of Discord with only the plugins R9inycord 2 needs, and no themes or custom
// CSS, to find out whether one of them causes a problem. Idea from Endcord's Diagnostics page.

import { Settings } from "@api/Settings";
import { relaunch } from "@utils/native";

export const IS_SAFE_MODE = (() => {
    try {
        return !IS_REPORTER && !!(Settings as any).r9SafeModeNextStart;
    } catch {
        return false;
    }
})();

// Only this one start is in safe mode: the next restart is a normal one again.
if (IS_SAFE_MODE) {
    try {
        (Settings as any).r9SafeModeNextStart = false;
    } catch { }
}

export function restartInSafeMode() {
    (Settings as any).r9SafeModeNextStart = true;
    setTimeout(relaunch, 300);
}
