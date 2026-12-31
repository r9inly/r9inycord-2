/*!
 * Vencord, a modification for Discord's desktop app
 * Copyright (c) 2022 Vendicated and contributors
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

// DO NOT REMOVE UNLESS YOU WISH TO FACE THE WRATH OF THE CIRCULAR DEPENDENCY DEMON!!!!!!!
import "~plugins";
import "./fixWeirdAppRegionBug.css";

import nativeTitleBarStyles from "./nativeTitleBar.css?managed";

export * as Api from "./api";
export * as Plugins from "./api/PluginManager";
export * as Components from "./components";
export * as Util from "./utils";
export * as Updater from "./utils/updater";
export * as Webpack from "./webpack";
export * as WebpackPatcher from "./webpack/patchWebpack";
export { PlainSettings, Settings };

import { enableStyle, initStyles } from "@api/Styles";
import { DiagnosticsTab, openSettingsTabModal, UpdaterTab } from "@components/settings";
import { getBrokenPlugins } from "@components/settings/tabs/diagnostics";
import { loadNewSettings } from "@components/settings/tabs/plugins/newSettings";
import { debounce } from "@shared/debounce";
import { StartAt } from "@utils/types";
import { SettingsRouter } from "@webpack/common";

import { get as dsGet, set as dsSet } from "./api/DataStore";
import { showNotice } from "./api/Notices";
import { showNotification } from "./api/Notifications";
import { initPluginManager, PMLogger, startAllPlugins } from "./api/PluginManager";
import { PlainSettings, Settings, SettingsStore } from "./api/Settings";
import { areLocalSettingsDirty, getCloudSettings, getCloudSyncDirection, markLocalSettingsDirty, putCloudSettings, shouldCloudSync } from "./api/SettingsSync/cloudSync";
import { relaunch } from "./utils/native";
import { startSafetyChecks } from "./utils/r9Safety";
import { IS_SAFE_MODE } from "./utils/safeMode";
import { checkForUpdates, update, UpdateLogger } from "./utils/updater";
import { closeUpdatePopup, showUpdatePopup } from "./utils/updatePopup";
import { onceReady } from "./webpack";
import { patches } from "./webpack/patchWebpack";

if (IS_REPORTER) {
    require("./debug/runReporter");
}

async function syncSettings() {
    const hasCloudAuth = await dsGet("Vencord_cloudSecret");
    if (!hasCloudAuth) {
        if (Settings.cloud.authenticated) {
            // User switched to an account that isn't connected to cloud
            showNotification({
                title: "Cloud Settings",
                body: "Cloud sync was disabled because this account isn't connected to the cloud App. You can enable it again by connecting this account in Cloud Settings. (note: it will store your preferences separately)",
                color: "var(--yellow-360)",
                onClick: () => SettingsRouter.openUserSettings("equicord_cloud_panel")
            });
            // Disable cloud sync globally
            Settings.cloud.authenticated = false;
        }
        return;
    }

    // pre-check for local shared settings
    if (
        Settings.cloud.authenticated &&
        !hasCloudAuth // this has been enabled due to local settings share or some other bug
    ) {
        // show a notification letting them know and tell them how to fix it
        showNotification({
            title: "Cloud Integrations",
            body: "We've noticed you have cloud integrations enabled in another client! Due to limitations, you will " +
                "need to re-authenticate to continue using them. Click here to go to the settings page to do so!",
            color: "var(--yellow-360)",
            onClick: () => SettingsRouter.openUserSettings("equicord_cloud_panel"),
            noPersist: true
        });
        return;
    }

    if (
        Settings.cloud.settingsSync && // if it's enabled
        Settings.cloud.authenticated && // if cloud integrations are enabled
        getCloudSyncDirection() !== "manual" // if we're not in manual mode
    ) {
        if (areLocalSettingsDirty() && shouldCloudSync("push")) {
            await putCloudSettings();
        } else if (shouldCloudSync("pull") && await getCloudSettings(false)) { // if we synchronized something (false means no sync)
            // we show a notification here instead of allowing getCloudSettings() to show one to declutter the amount of
            // potential notifications that might occur. getCloudSettings() will always send a notification regardless if
            // there was an error to notify the user, but besides that we only want to show one notification instead of all
            // of the possible ones it has (such as when your settings are newer).
            showNotification({
                title: "Cloud Settings",
                body: "Your settings have been updated! Click here to restart to fully apply changes!",
                color: "var(--green-360)",
                onClick: relaunch
            });
        }
    }

    const saveSettingsOnFrequentAction = debounce(async () => {
        if (Settings.cloud.settingsSync && Settings.cloud.authenticated && shouldCloudSync("push")) {
            await putCloudSettings();
        }
    }, 60_000);

    SettingsStore.addGlobalChangeListener(() => {
        markLocalSettingsDirty();
        saveSettingsOnFrequentAction();
    });
}

let notifiedForUpdatesThisSession = false;

// Once most of Discord has loaded, say if a Discord update broke part of some plugins. Only once per
// new set of plugins, usually right after a Discord update, so it doesn't nag.
function watchPluginHealth() {
    setTimeout(async () => {
        const broken = getBrokenPlugins();
        if (!broken.length) return;
        const key = broken.join(",");
        if (await dsGet("r9_notified_broken_plugins") === key) return;
        await dsSet("r9_notified_broken_plugins", key);
        showNotification({
            title: broken.length === 1 ? `${broken[0]} needs a fix for this Discord version` : `${broken.length} plugins need a fix for this Discord version`,
            body: "Discord changed code they rely on, so part of what they do may not work until R9inycord 2 updates them. Click to see which.",
            color: "#f0a63a",
            noPersist: true,
            onClick: () => openSettingsTabModal(DiagnosticsTab)
        });
    }, 30_000);
}

function showRestartPopup() {
    showUpdatePopup({
        kicker: "Update installed",
        title: "Restart to finish",
        text: "R9inycord 2 is updated. Restart Discord to start using the new version.",
        main: { text: "Restart now", onClick: () => relaunch() }
    });
}

async function runUpdateCheck() {
    if (IS_UPDATER_DISABLED) return;

    try {
        const isOutdated = await checkForUpdates();
        if (!isOutdated) return;

        if (Settings.autoUpdate) {
            await update();
            if (Settings.autoUpdateNotification) {
                if (notifiedForUpdatesThisSession) return;
                notifiedForUpdatesThisSession = true;

                showRestartPopup();
            }
            return;
        }

        if (notifiedForUpdatesThisSession) return;
        notifiedForUpdatesThisSession = true;

        showUpdatePopup({
            kicker: "Update available",
            title: "Update R9inycord 2?",
            text: "A new version is ready. It only takes a few seconds, then you restart Discord.",
            main: {
                text: "Update now",
                async onClick(button) {
                    button.disabled = true;
                    button.textContent = "Updating…";
                    try {
                        await update();
                        showRestartPopup();
                    } catch (err) {
                        UpdateLogger.error("Update from popup failed", err);
                        showUpdatePopup({
                            kicker: "Update failed",
                            title: "Couldn't update R9inycord 2",
                            text: "Something went wrong while downloading the update. Check your internet and try again from the Updates page.",
                            error: true,
                            main: {
                                text: "Open Updates",
                                onClick() {
                                    closeUpdatePopup();
                                    openSettingsTabModal(UpdaterTab!);
                                }
                            }
                        });
                    }
                }
            }
        });
    } catch (err) {
        UpdateLogger.error("Failed to check for updates", err);
    }
}

async function init() {
    await onceReady;
    startAllPlugins(StartAt.WebpackReady);

    if (!IS_REPORTER) startSafetyChecks();

    if (IS_SAFE_MODE) {
        showNotice("Safe mode: R9inycord 2's plugins, themes and custom CSS are off for this start.", "Restart normally", relaunch);
    } else if (!IS_REPORTER) {
        watchPluginHealth();
    }

    syncSettings();
    loadNewSettings();

    if (!IS_DEV && !IS_WEB && !IS_UPDATER_DISABLED) {
        runUpdateCheck();

        // this tends to get really annoying, so only do this if the user has auto-update without notification enabled
        if (Settings.autoUpdate && !Settings.autoUpdateNotification) {
            setInterval(runUpdateCheck, 1000 * 60 * 30); // 30 minutes
        }
    }

    if (IS_DEV) {
        const pendingPatches = patches.filter(p => !p.all && p.predicate?.() !== false);
        if (pendingPatches.length)
            PMLogger.warn(
                "Webpack has finished initialising, but some patches haven't been applied yet.",
                "This might be expected since some Modules are lazy loaded, but please verify",
                "that all plugins are working as intended.",
                "You are seeing this warning because this is a Development build of R9inycord 2.",
                "\nThe following patches have not been applied:",
                "\n\n" + pendingPatches.map(p => `${p.plugin}: ${p.find}`).join("\n")
            );
    }
}

initPluginManager();
initStyles();
startAllPlugins(StartAt.Init);
init();

document.addEventListener("DOMContentLoaded", () => {
    startAllPlugins(StartAt.DOMContentLoaded);

    if (IS_DISCORD_DESKTOP && Settings.nativeTitleBar) {
        enableStyle(nativeTitleBarStyles);
    }
}, { once: true });
