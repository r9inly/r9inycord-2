/*
 * Vencord, a Discord client mod
 * Copyright (c) 2025 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings, migratePluginSettings, Settings } from "@api/Settings";
import { ConfirmModal } from "@components/ConfirmModal";
import { openR9Dialog } from "@components/R9Dialog";
import { Devs, EquicordDevs, SUPPORT_CHANNEL_IDS, VC_SUPPORT_CHANNEL_IDS } from "@utils/constants";
import { openInviteModal } from "@utils/discord";
import { isAnyPluginDev } from "@utils/misc";
import { R9_INVITE_CODE } from "@utils/r9";
import definePlugin from "@utils/types";
import { RenderModalProps } from "@vencord/discord-types";
import { findByPropsLazy } from "@webpack";
import { GuildStore, openModal, UserStore } from "@webpack/common";

import { PluginButtons } from "./pluginButtons";
import { PluginCards } from "./pluginCards";

const GuildManagementActions = findByPropsLazy("leaveGuild", "deleteGuild");
// owns the vanity url
const UNOFFICIAL_GUILD_ID = "1547592274576285768";

const settings = definePluginSettings({}).withPrivateSettings<{
    dismissedUnofficialGuildWarning?: boolean;
}>();

function UnofficialGuildModal(props: RenderModalProps) {
    const { dismissedUnofficialGuildWarning } = settings.use(["dismissedUnofficialGuildWarning"]);

    return (
        <ConfirmModal
            {...props}
            title="Unofficial R9inycord 2 Server"
            subtitle="The discord.gg/equicord invite and the server behind it do not belong to us. To avoid impersonators, please join our only official server at discord.gg/wKgT9j2xfN."
            confirmText="Leave Server"
            cancelText="Dismiss"
            checkboxProps={{
                label: "Don't show this again",
                checked: dismissedUnofficialGuildWarning ?? false,
                onChange: checked => settings.store.dismissedUnofficialGuildWarning = checked,
            }}
            onConfirm={() => GuildManagementActions.leaveGuild(UNOFFICIAL_GUILD_ID)}
        />
    );
}

let clicked = false;
let warnedUnofficial = false;

migratePluginSettings("R9inycordHelper", "EquicordHelper");

export default definePlugin({
    name: "R9inycordHelper",
    description: "Used to provide support and fix discord caused crashes.",
    tags: ["Utility"],
    dependencies: ["MessageAccessoriesAPI"],
    authors: [
        Devs.thororen,
        Devs.nyx,
        EquicordDevs.Naibuu,
    ],
    required: true,
    settings,
    patches: [
        // Fixes Unknown Resolution/FPS Crashing
        {
            find: "Unknown resolution:",
            replacement: [
                {
                    match: /throw Error\(`Unknown resolution: \$\{(\i)\}`\)/,
                    replace: "return $1;"
                },
                {
                    match: /throw Error\(`Unknown frame rate: \$\{(\i)\}`\)/,
                    replace: "return $1;"
                }
            ]
        },
        {
            find: ".USE_OSX_NATIVE_TRAFFIC_LIGHTS",
            noWarn: IS_REPORTER,
            replacement: {
                match: /case \i\.\i\.WINDOWS:/,
                replace: 'case "WEB":'
            },
            predicate: () => IS_DISCORD_DESKTOP && Settings.nativeTitleBar,
        },
        {
            find: '"refresh-title-bar-small"',
            noWarn: IS_REPORTER,
            replacement: [
                {
                    match: /\i===\i\.\i\.WINDOWS/g,
                    replace: "false"
                },
                {
                    match: /\i===\i\.\i\.WEB/g,
                    replace: "true"
                }
            ],
            predicate: () => IS_DISCORD_DESKTOP && Settings.nativeTitleBar,
        },
        // gif-picker context menu doesnt get full context so give it
        {
            find: "renderEmptyFavorite",
            replacement: [
                {
                    match: /(?<=handleContextMenu.{0,400})gif:(\i)\}/,
                    replace: "gif:$1, ...$1}"
                }
            ]
        },
        // then use the passed full context in the context menu
        {
            find: '"gif-picker"',
            replacement: [
                {
                    match: /link:\i\.url(?=[,}])/g,
                    replace: "...arguments[0].gif,$&"
                },
            ]
        },
        {
            find: 'id:"quiet-mode"',
            replacement: {
                match: /(\i)\?(\(0,\i\.jsxs\)\(\i\.Fragment,\{children:\[.{0,150}?id:"quiet-mode".{0,200}?badge:)/,
                replace: "true?$2!$1?void 0:"
            }
        }
    ],
    renderMessageAccessory(props) {
        return (
            <>
                <PluginButtons message={props.message} />
                <PluginCards message={props.message} />
            </>
        );
    },
    flux: {
        POST_CONNECTION_OPEN() {
            if (warnedUnofficial || settings.store.dismissedUnofficialGuildWarning || !GuildStore.getGuild(UNOFFICIAL_GUILD_ID)) return;
            warnedUnofficial = true;

            openModal(props => <UnofficialGuildModal {...props} />);
        },
        async CHANNEL_SELECT({ channelId }) {
            const isSupportChannel = SUPPORT_CHANNEL_IDS.includes(channelId);
            if (!isSupportChannel) return;

            const selfId = UserStore.getCurrentUser()?.id;
            if (!selfId || isAnyPluginDev(selfId)) return;
            if (VC_SUPPORT_CHANNEL_IDS.includes(channelId) && !clicked) {
                openR9Dialog({
                    kicker: "Quick check",
                    title: "Is this an R9inycord 2 problem?",
                    body: (
                        <>
                            <p>This support channel isn't run by R9inycord 2, so they can't help with R9inycord 2 plugins or themes. Our support server can.</p>
                            <p>Make sure you're on the latest update first.</p>
                        </>
                    ),
                    main: {
                        text: "Go to R9inycord 2 support",
                        onClick() {
                            // The R9inycord 2 support server: joins it if needed, opens it if already in
                            openInviteModal(R9_INVITE_CODE).catch(() => VencordNative.native.openExternal(`https://discord.gg/${R9_INVITE_CODE}`));
                        },
                    },
                    second: { text: "Stay here", onClick() { clicked = true; } },
                    onDismiss() { clicked = true; },
                });
                return;
            }
        },
    }
});
