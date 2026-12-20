/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// Theme Studio: design your own colors, corners and glass menus. Based on Endcord's (GPL-3.0-or-later).

import { definePluginSettings } from "@api/Settings";
import { managedStyleRootNode } from "@api/Styles";
import { PencilSparkleIcon } from "@components/Icons";
import { openSettingsTabModal } from "@components/settings/tabs/BaseTab";
import SettingsPlugin from "@plugins/_core/settings";
import { Devs } from "@utils/constants";
import { createAndAppendStyle } from "@utils/css";
import { removeFromArray } from "@utils/misc";
import definePlugin, { OptionType, StartAt } from "@utils/types";

import { ColorScale, DISCORD_DESIGN, DiscordScales, generateThemeCss, isSameDesign, PRESETS, ThemeDesign } from "./design";
import { LookPreview } from "./LookPreview";

const STYLE_ID = "ec-theme-studio";

export const settings = definePluginSettings({
    design: {
        type: OptionType.CUSTOM,
        description: "",
        hidden: true,
        default: DISCORD_DESIGN as ThemeDesign
    }
});

let style: HTMLStyleElement | undefined;
let scales: DiscordScales | undefined;

function readScale(prefix: string) {
    const computed = getComputedStyle(document.documentElement);
    const scale: ColorScale = {};

    for (let step = 1; step <= 100; step++) {
        const name = `--${prefix}-${step}-hsl`;
        const lightness = computed.getPropertyValue(name).match(/([\d.]+)%\s*$/)?.[1];
        if (lightness) scale[name] = Number(lightness);
    }

    return scale;
}

// Read once and kept, because afterwards the page reports this plugin's own values back
function readScales() {
    if (scales) return scales;

    const read = { neutrals: readScale("neutral"), blurples: readScale("blurple") };
    if (Object.keys(read.neutrals).length) scales = read;

    return read;
}

export const getThemeCss = (design: ThemeDesign) => generateThemeCss(design, readScales());

export function applyDesign(design: ThemeDesign) {
    // The default look needs no stylesheet, and no reading of Discord's colors at startup
    if (!style && isSameDesign(design, DISCORD_DESIGN)) return;

    style ??= createAndAppendStyle(STYLE_ID, managedStyleRootNode);
    style.textContent = getThemeCss(design);
}

export function saveDesign(design: ThemeDesign) {
    settings.store.design = design;
    applyDesign(design);
}

export default definePlugin({
    name: "ThemeStudio",
    description: "Design your own Discord colors, corners, fonts and glass menus without writing any code. Opens as Theme Studio in R9inycord 2 settings",
    tags: ["Appearance", "Customisation"],
    authors: [Devs.Ven],
    enabledByDefault: true,
    settings,

    presets: PRESETS,
    LookPreview,
    saveDesign,
    isSameDesign,
    useDesign: () => settings.use(["design"]).design,
    openStudio: () => openSettingsTabModal(require("./StudioTab").default),

    startAt: StartAt.DOMContentLoaded,

    start() {
        SettingsPlugin.customEntries.push({
            key: "equicord_theme_studio",
            title: "Theme Studio",
            Component: require("./StudioTab").default,
            Icon: PencilSparkleIcon
        });

        applyDesign(settings.store.design);
        // Discord's styles can still be loading this early, and the background is worked out from them
        if (!scales) window.addEventListener("load", () => applyDesign(settings.store.design), { once: true });
    },

    stop() {
        removeFromArray(SettingsPlugin.customEntries, entry => entry.key === "equicord_theme_studio");
        style?.remove();
        style = undefined;
    }
});
