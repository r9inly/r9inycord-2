/*
 * Vencord, a Discord client mod
 * Copyright (c) 2024 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { openNotificationLogModal } from "@api/Notifications/notificationLog";
import { useSettings } from "@api/Settings";
import { Button } from "@components/Button";
import { ErrorCard } from "@components/ErrorCard";
import { Flex } from "@components/Flex";
import { FormSwitch } from "@components/FormSwitch";
import { Heading } from "@components/Heading";
import { Margins } from "@components/margins";
import { Paragraph } from "@components/Paragraph";
import { identity } from "@utils/misc";
import { Modal, openModal, Select, Slider } from "@webpack/common";

export function NotificationSection() {
    return (
        <section className={Margins.top16}>
            <Heading className={Margins.bottom8}>Notifications</Heading>
            <Paragraph className={Margins.bottom8}>
                Pop-ups that R9inycord 2 plugins send you. Your normal Discord notifications for messages and pings aren't changed here.
            </Paragraph>
            <Flex>
                <Button onClick={openNotificationSettingsModal}>
                    Notification Settings
                </Button>
                <Button onClick={openNotificationLogModal}>
                    Past Notifications
                </Button>
            </Flex>
        </section>
    );
}

export function openNotificationSettingsModal() {
    openModal(props => (
        <Modal
            {...props}
            size="lg"
            title="Notification Settings"
        >
            <NotificationSettings />
        </Modal>
    ));
}

function NotificationSettings() {
    const settings = useSettings(["notifications.*"]).notifications;

    return (
        <>
            <Heading className={Margins.bottom8}>Notification Style</Heading>
            {settings.useNative !== "never" && Notification?.permission === "denied" && (
                <ErrorCard style={{ padding: "1em" }} className={Margins.bottom8}>
                    <Heading className={Margins.bottom8}>Desktop notifications are blocked</Heading>
                    <Paragraph>Your computer isn't letting Discord show desktop notifications, so they won't appear. Allow notifications for Discord in your system settings, or pick "Always use R9inycord 2 pop-ups" below.</Paragraph>
                </ErrorCard>
            )}
            <Paragraph className={Margins.bottom8}>
                Some plugins send you notifications. They can show up in two ways:
                <ul>
                    <li><strong>R9inycord 2 pop-ups</strong>: shown inside Discord</li>
                    <li><strong>Desktop notifications</strong>: shown by your computer, like when you get a ping</li>
                </ul>
            </Paragraph>
            <Select
                placeholder="Notification Style"
                options={[
                    { label: "Desktop notifications only when Discord isn't open in front", value: "not-focused", default: true },
                    { label: "Always use desktop notifications", value: "always" },
                    { label: "Always use R9inycord 2 pop-ups", value: "never" },
                ] satisfies Array<{ value: typeof settings["useNative"]; } & Record<string, any>>}
                closeOnSelect={true}
                select={v => settings.useNative = v}
                isSelected={v => v === settings.useNative}
                serialize={identity}
            />

            <Heading className={Margins.top16 + " " + Margins.bottom8}>Where Pop-ups Appear</Heading>
            <Select
                isDisabled={settings.useNative === "always"}
                placeholder="Notification Position"
                options={[
                    { label: "Bottom Right", value: "bottom-right", default: true },
                    { label: "Top Right", value: "top-right" },
                ] satisfies Array<{ value: typeof settings["position"]; } & Record<string, any>>}
                select={v => settings.position = v}
                isSelected={v => v === settings.position}
                serialize={identity}
            />

            <Heading className={Margins.top16 + " " + Margins.bottom8}>Missed Notifications</Heading>
            <FormSwitch
                title="When you come back to Discord, show how many notifications you missed"
                value={settings.missed}
                onChange={(v: boolean) => settings.missed = v}
            />

            <Heading className={Margins.top16 + " " + Margins.bottom8}>How Long Pop-ups Stay</Heading>
            <Paragraph className={Margins.bottom16}>Set to 0s to keep pop-ups until you close them.</Paragraph>
            <Slider
                disabled={settings.useNative === "always"}
                markers={[0, 1000, 2500, 5000, 10_000, 20_000]}
                minValue={0}
                maxValue={20_000}
                initialValue={settings.timeout}
                onValueChange={v => settings.timeout = v}
                onValueRender={v => (v / 1000).toFixed(2) + "s"}
                onMarkerRender={v => (v / 1000) + "s"}
                stickToMarkers={false}
            />

            <Heading className={Margins.top16 + " " + Margins.bottom8}>Past Notifications to Keep</Heading>
            <Paragraph className={Margins.bottom16}>
                How many notifications to keep in Past Notifications before the oldest are removed.
                Set to <code>0</code> to keep none, or <code>∞</code> to keep them all.
            </Paragraph>
            <Slider
                markers={[0, 25, 50, 75, 100, 200]}
                minValue={0}
                maxValue={200}
                stickToMarkers={true}
                initialValue={settings.logLimit}
                onValueChange={v => settings.logLimit = v}
                onValueRender={v => v === 200 ? "∞" : v}
                onMarkerRender={v => v === 200 ? "∞" : v}
            />
        </>
    );
}
