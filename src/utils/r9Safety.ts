/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { showNotification } from "@api/Notifications";
import { stopPlugin } from "@api/PluginManager";
import { Settings } from "@api/Settings";
import { relaunch } from "@utils/native";
import { getBlockReason, loadSafetyList, remoteLogger } from "@utils/r9Remote";

import Plugins from "~plugins";

// Turns off any plugin on the block list. Its setting is switched off too, so
// it stays off (and its patches don't load) the next time Discord starts.
export function enforceSafety() {
    const turnedOff: string[] = [];
    for (const name in Plugins) {
        const plugin = Plugins[name];
        if (plugin.required || !Settings.plugins[name]?.enabled) continue;
        const reason = getBlockReason(name);
        if (!reason) continue;

        try {
            if (plugin.started) stopPlugin(plugin);
        } catch (e) {
            remoteLogger.error(`Couldn't stop blocked plugin ${name}`, e);
        }
        Settings.plugins[name].enabled = false;
        turnedOff.push(name);
        remoteLogger.warn(`Turned off ${name}: ${reason}`);
    }

    if (turnedOff.length) {
        showNotification({
            title: "R9inycord 2 turned off a blocked plugin",
            body: `${turnedOff.join(", ")} ${turnedOff.length === 1 ? "breaks" : "break"} Discord's rules and could get your account banned. Restart Discord to finish removing ${turnedOff.length === 1 ? "it" : "them"}.`,
            color: "#f0585d",
            permanent: true,
            onClick: relaunch,
        });
    }
}

let started = false;

export function startSafetyChecks() {
    if (started) return;
    started = true;
    enforceSafety();
    const check = () => loadSafetyList().then(ok => ok && enforceSafety());
    check();
    setInterval(check, 1000 * 60 * 30);
}
