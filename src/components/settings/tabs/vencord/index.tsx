/*
 * Vencord, a Discord client mod
 * Copyright (c) 2024 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./VencordTab.css";

import { openNotificationLogModal } from "@api/Notifications/notificationLog";
import { type Settings, useSettings } from "@api/Settings";
import { Button } from "@components/Button";
import { Divider } from "@components/Divider";
import { FormSwitch } from "@components/FormSwitch";
import { Heading } from "@components/Heading";
import { AppsIcon, FolderIcon, GithubIcon, LogIcon, PaintbrushIcon, RestartIcon } from "@components/Icons";
import { Margins } from "@components/margins";
import { Notice } from "@components/Notice";
import { Paragraph } from "@components/Paragraph";
import { openContributorModal, openPluginModal, SettingsTab, wrapTab } from "@components/settings";
import { QuickAction, QuickActionCard } from "@components/settings/QuickAction";
import { SpecialCard } from "@components/settings/SpecialCard";
import BadgeAPI from "@plugins/_api/badges";
import NoTrack from "@plugins/_core/noTrack";
import SettingsPlugin from "@plugins/_core/settings";
import { gitRemote } from "@shared/vencordUserAgent";
import { DONOR_ROLE_ID, GUILD_ID, IS_WINDOWS, VC_DONOR_ROLE_ID, VC_GUILD_ID } from "@utils/constants";
import { isAnyPluginDev } from "@utils/misc";
import { relaunch } from "@utils/native";
import { promptToRestart } from "@utils/promptToRestart";
import { getR9BadgeKeys } from "@utils/r9Remote";
import { GuildMemberStore, React, UserStore } from "@webpack/common";

import { DonateButtonComponent } from "./DonateButton";
import { MacOSVibrancySettings } from "./MacVibrancySettings";
import { NotificationSection } from "./NotificationSettings";
import { openPlayground } from "./playground";
import { WindowsMaterialSettings } from "./WindowsMaterialSettings";

const SHIGGY_DONATE_IMAGE = "https://raw.githubusercontent.com/r9inly/r9inycord-2/main/assets/logo.png";

const VENNIE_DONATOR_IMAGE = "https://cdn.discordapp.com/emojis/1238120638020063377.png";
const EQUICORD_DONOR_IMAGE = "https://cdn.discordapp.com/emojis/1026533090627174460.png";
const COZY_CONTRIB_IMAGE = "https://cdn.discordapp.com/emojis/1026533070955872337.png";

const DONOR_BACKGROUND_IMAGE = "https://media.discordapp.net/stickers/1311070116305436712.png?size=2048";
const CONTRIB_BACKGROUND_IMAGE = "https://media.discordapp.net/stickers/1311070166481895484.png?size=2048";

type KeysOfType<Object, Type> = {
    [K in keyof Object]: Object[K] extends Type ? K : never;
}[keyof Object];

export function getSwitches() {
    return [
        {
            key: "useQuickCss",
            title: "Use My Custom CSS",
            description: "Turns on the CSS you wrote in Quick CSS, so your own style changes show up in Discord."
        },
        {
            value: NoTrack.settings.store.disableAnalytics,
            updateSetting(newValue) {
                NoTrack.settings.store.disableAnalytics = newValue;
            },
            reactKey: "NoTrack::disableAnalytics",
            key: null!,
            title: "Stop Discord Tracking",
            description: NoTrack.settings.def.disableAnalytics.description,
            restartRequired: NoTrack.settings.def.disableAnalytics.restartNeeded,
        },
        IS_DISCORD_DESKTOP && {
            key: "blockPhoenix",
            title: "Block Discord Phoenix",
            description: "Stop Discord from switching to Phoenix, which isn't supported by R9inycord 2",
            restartRequired: true
        },
        IS_DISCORD_DESKTOP && {
            key: "disableBackgroundOptimization",
            title: "Keep Discord Running in the Background",
            description: "Stops Discord from pausing when its window isn't focused. Turn this on if Discord disconnects or reloads when you switch to another app. Uses a little more battery.",
            restartRequired: true
        },
        (!IS_WEB && !IS_DISCORD_DESKTOP || !IS_WINDOWS) && {
            key: "mainWindowFrameless",
            title: "Hide the Main Window's Frame",
            description: "Removes the border and title bar your computer adds around Discord, for a cleaner look. You can still move the window by dragging the top of it.",
            restartRequired: true,
        },
        !IS_WEB && (!IS_DISCORD_DESKTOP || !IS_WINDOWS
            ? {
                key: "frameless",
                title: "Hide All Window Frames",
                description: "Removes the border and title bar your computer adds around every Discord window, including pop-outs. You can still move windows by dragging the top of them.",
                restartRequired: true,
            }
            : {
                key: "nativeTitleBar",
                title: "Use the Normal Windows Title Bar",
                description: "Swaps Discord's own title bar for the regular Windows one, with the usual minimize, maximize and close buttons. Helps if a window snapping or management app doesn't work with Discord.",
                restartRequired: true,
            }
        ),
        IS_DISCORD_DESKTOP && {
            key: "noRoundCorners",
            title: "Square Window Corners",
            description: "Makes the corners of the Discord window square instead of rounded.",
            restartRequired: true
        },
        !IS_WEB && {
            key: "transparent",
            title: "See-Through Window",
            description: "Lets you see behind the Discord window. Only works with a theme made for transparency, otherwise nothing changes.",
            restartRequired: true,
            warning: IS_WINDOWS
                ? "While this is on, you can't resize the Discord window or snap it to the edges of your screen."
                : "While this is on, you can't resize the Discord window.",
        },
        IS_DISCORD_DESKTOP && {
            key: "disableMinSize",
            title: "Let the Window Get Smaller",
            description: "Lets you shrink the Discord window to any size, even smaller than Discord normally allows.",
            restartRequired: true
        },
        !IS_WEB && IS_WINDOWS && {
            key: "winCtrlQ",
            title: "Close Discord with Ctrl+Q",
            description: "Adds Ctrl+Q as a shortcut to fully close Discord, like Alt+F4.",
            restartRequired: true,
        },
        IS_DISCORD_DESKTOP && IS_WINDOWS && {
            key: "minimizeOnClose",
            title: "Minimize When Closing to Tray",
            description: "Minimizes Discord instead of hiding it when you close it to the tray, which can lower background CPU usage. Discord will still show up in Alt+Tab.",
            restartRequired: true
        },
        !IS_WEB && {
            key: "enableReactDevtools",
            title: "Developer Tools for Plugin Makers",
            description: "Adds React Developer Tools for people who make plugins. If you don't make plugins, leave this off.",
            restartRequired: true
        },
    ] satisfies Array<false | {
        key: KeysOfType<Settings, boolean>;
        reactKey?: string;
        title: string;
        description?: string;
        restartRequired?: boolean;
        warning?: string;
        updateSetting?(newValue: boolean): void;
        value?: boolean;
    }>;
}

function Switches() {
    const settings = useSettings([
        "useQuickCss",
        "blockPhoenix",
        "disableBackgroundOptimization",
        "enableReactDevtools",
        "mainWindowFrameless",
        "frameless",
        "nativeTitleBar",
        "noRoundCorners",
        "transparent",
        "winCtrlQ",
        "minimizeOnClose",
        "disableMinSize"
    ]);
    NoTrack.settings.use(["disableAnalytics"]);

    return getSwitches().map(setting => {
        if (!setting) {
            return null;
        }

        const { reactKey, key, value, title, description, restartRequired, warning, updateSetting = v => (settings[key] = v) } = setting;

        return (
            <FormSwitch
                key={reactKey ?? key}
                title={title}
                description={
                    warning ? (
                        <>
                            {description}
                            <Notice.Warning className={Margins.top8} style={{ width: "100%" }}>
                                {warning}
                            </Notice.Warning>
                        </>
                    ) : (
                        description
                    )
                }
                value={value ?? settings[key]}
                hideBorder
                onChange={v => {
                    updateSetting(v);

                    if (restartRequired) {
                        promptToRestart("relaunch");
                    }
                }}
            />
        );
    });
}

function EquicordSettings() {
    const donateImage = SHIGGY_DONATE_IMAGE;

    const user = UserStore?.getCurrentUser();

    return (
        <SettingsTab>
            {(isEquicordDonor(user?.id) || isVencordDonor(user?.id)) ? (
                <SpecialCard
                    className={isEquicordDonor(user?.id) && !isVencordDonor(user?.id) ? "vc-special-card-dark" : ""}
                    title="Donations"
                    subtitle="Thank you for donating!"
                    description={
                        isEquicordDonor(user?.id) && isVencordDonor(user?.id)
                            ? "Thank you for supporting R9inycord 2!"
                            : isVencordDonor(user?.id)
                                ? "Thank you for supporting R9inycord 2!"
                                : "Thank you for supporting R9inycord 2!"
                    }
                    cardImage={isEquicordDonor(user?.id) && !isVencordDonor(user?.id) ? EQUICORD_DONOR_IMAGE : VENNIE_DONATOR_IMAGE}
                    backgroundImage={DONOR_BACKGROUND_IMAGE}
                    backgroundColor={isEquicordDonor(user?.id) && !isVencordDonor(user?.id) ? "#232428" : "#ED87A9"}
                >
                    <DonateButtonComponent donated={true} />
                </SpecialCard>
            ) : (
                <SpecialCard
                    className="r9-support-card"
                    title="Support R9inycord 2"
                    description="Enjoying R9inycord 2? Give it a star on GitHub, get help in the support server, or check the website for news and downloads."
                    cardImage={donateImage}
                    backgroundImage={DONOR_BACKGROUND_IMAGE}
                    backgroundColor="#886bbf"
                >
                    <DonateButtonComponent />
                </SpecialCard>
            )}
            {isAnyPluginDev(user?.id) && (
                <SpecialCard
                    title="Contributions"
                    subtitle="Thank you for contributing!"
                    description="Since you've contributed, you now have a cool new badge!"
                    cardImage={COZY_CONTRIB_IMAGE}
                    backgroundImage={CONTRIB_BACKGROUND_IMAGE}
                    backgroundColor="#EDCC87"
                >
                    <Button
                        variant="none"
                        size="medium"
                        type="button"
                        onClick={() => openContributorModal(user)}
                        className="vc-contrib-button"
                    >
                        <GithubIcon aria-hidden fill={"#000000"} className={"vc-contrib-github"} />
                        See what you've contributed to
                    </Button>
                </SpecialCard>
            )}

            <Heading className={Margins.top16}>Shortcuts</Heading>
            <Paragraph className={Margins.bottom16}>
                One click to the things you use most.
            </Paragraph>

            <QuickActionCard>
                <QuickAction
                    Icon={LogIcon}
                    text="Past Notifications"
                    action={openNotificationLogModal}
                />
                <QuickAction
                    Icon={PaintbrushIcon}
                    text="Edit Custom CSS"
                    action={() => VencordNative.quickCss.openEditor()}
                />
                {!IS_WEB && (
                    <QuickAction
                        Icon={RestartIcon}
                        text="Restart Discord"
                        action={relaunch}
                    />
                )}
                {!IS_WEB && (
                    <QuickAction
                        Icon={FolderIcon}
                        text="Open Settings Folder"
                        action={() => VencordNative.settings.openFolder()}
                    />
                )}
                <QuickAction
                    Icon={GithubIcon}
                    text="R9inycord 2 on GitHub"
                    action={() =>
                        VencordNative.native.openExternal(
                            "https://github.com/" + gitRemote,
                        )
                    }
                />
                {IS_DEV && <QuickAction
                    Icon={AppsIcon}
                    text="Component Playground"
                    action={() => openPlayground()}
                />}
            </QuickActionCard>

            <Divider className={Margins.top20} />

            <Heading className={Margins.top20}>Discord Window & App</Heading>
            <Paragraph className={Margins.bottom16}>
                Change how the Discord app looks and behaves. Settings marked with a restart prompt apply after Discord restarts.
            </Paragraph>
            <Notice.Info className={Margins.bottom20} style={{ width: "100%" }}>
                Want these R9inycord 2 pages somewhere else in Discord's settings menu? Move them with the{" "}
                <a
                    role="button"
                    onClick={() => openPluginModal(SettingsPlugin)}
                    style={{ cursor: "pointer", color: "var(--text-link)" }}
                >
                    Settings plugin
                </a>.
            </Notice.Info>

            <Switches />

            <MacOSVibrancySettings />
            <WindowsMaterialSettings />

            <NotificationSection />
        </SettingsTab >
    );
}

export default wrapTab(EquicordSettings, "R9inycord 2 Settings");

export function isEquicordDonor(userId: string): boolean {
    const donorBadges = BadgeAPI.getEquicordDonorBadges(userId);
    // R9inycord 2 supporters get the same perks; their badge is shown once, by the R9inycord badges
    return GuildMemberStore.getMember(GUILD_ID, userId)?.roles.includes(DONOR_ROLE_ID) || !!donorBadges || getR9BadgeKeys(userId).includes("supporter");
}

export function isVencordDonor(userId: string): boolean {
    const donorBadges = BadgeAPI.getDonorBadges(userId);
    return GuildMemberStore.getMember(VC_GUILD_ID, userId)?.roles.includes(VC_DONOR_ROLE_ID) || !!donorBadges;
}
