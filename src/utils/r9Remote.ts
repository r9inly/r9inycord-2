/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// Badges and the plugin block list live as two small JSON files in the
// r9inly/r9inycord-2 GitHub repo (data/badges.json and data/safety.json).
// Changing only those files doesn't publish a new release.
// Everyone reads them; only the owner panel writes them, with the owner's own
// GitHub key that is kept on the owner's computer.

import { Logger } from "@utils/Logger";

export const R9_OWNER_ID = "460181377338572810";

const REPO = "r9inly/r9inycord-2";
const API = `https://api.github.com/repos/${REPO}/contents/data/`;

export const remoteLogger = new Logger("R9inycord", "#8b6fd0");

export type BadgeKey = "owner" | "supporter" | "contributor" | "tester" | "helper";

export interface BadgeType {
    name: string;
    detail: string;
}

export const BADGE_TYPES: Record<BadgeKey, BadgeType> = {
    owner: { name: "R9inycord 2 Owner", detail: "Made R9inycord 2." },
    supporter: { name: "R9inycord 2 Supporter", detail: "Supported R9inycord 2. Thank you!" },
    contributor: { name: "R9inycord 2 Contributor", detail: "Helped build R9inycord 2." },
    tester: { name: "R9inycord 2 Tester", detail: "Tests new R9inycord 2 versions before everyone else." },
    helper: { name: "R9inycord 2 Helper", detail: "Helps people in the R9inycord 2 support server." },
};

export const badgeIcon = (key: BadgeKey) => `https://raw.githubusercontent.com/r9inly/r9inycord-2/main/assets/badges/${key}.png`;

export interface BadgesFile {
    users: Record<string, BadgeKey[]>;
}

export interface SafetyFile {
    blocked: Record<string, string>;
}

export interface RemoteFile<T> {
    data: T;
    sha?: string;
}

function decode(base64: string) {
    const bytes = Uint8Array.from(atob(base64.replace(/\s/g, "")), c => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
}

function encode(text: string) {
    let binary = "";
    for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
    return btoa(binary);
}

export async function readRemote<T>(file: string, fallback: T, token?: string): Promise<RemoteFile<T>> {
    const res = await fetch(`${API}${file}?ref=main&t=${Date.now()}`, {
        headers: {
            Accept: "application/vnd.github+json",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        cache: "no-store"
    });
    if (res.status === 404) return { data: fallback };
    if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
    const json = await res.json();
    return { data: { ...fallback, ...JSON.parse(decode(json.content)) }, sha: json.sha };
}

export async function writeRemote<T>(file: string, data: T, sha: string | undefined, token: string, message: string) {
    const res = await fetch(`${API}${file}`, {
        method: "PUT",
        headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            message,
            content: encode(JSON.stringify(data, null, 2) + "\n"),
            sha,
            branch: "main"
        })
    });
    if (!res.ok) {
        const reason = res.status === 401 || res.status === 403
            ? "your GitHub key doesn't have permission to change the r9inly/r9inycord-2 repo"
            : res.status === 409
                ? "someone changed the list at the same time, try again"
                : `GitHub answered ${res.status}`;
        throw new Error(reason);
    }
    return (await res.json()).content?.sha as string | undefined;
}

// ---------------------------------------------------------------- badges

let badgeUsers: Record<string, BadgeKey[]> = {};

export function getR9BadgeKeys(userId: string): BadgeKey[] {
    const keys = [...(badgeUsers[userId] ?? [])].filter(k => k in BADGE_TYPES);
    if (userId === R9_OWNER_ID && !keys.includes("owner")) keys.unshift("owner");
    return keys;
}

export function setBadgeUsers(users: Record<string, BadgeKey[]>) {
    badgeUsers = users ?? {};
}

export async function loadR9Badges() {
    try {
        const { data } = await readRemote<BadgesFile>("badges.json", { users: {} });
        setBadgeUsers(data.users);
    } catch (e) {
        remoteLogger.warn("Couldn't load R9inycord badges", e);
    }
}

// ---------------------------------------------------------------- safety

// Plugins that break Discord's rules (self-bots, spam, mass DMs, token or
// account theft). They never load, whatever the online list says.
export const BUILTIN_BLOCKED: Record<string, string> = {
    SelfBot: "Runs your account like a bot, which gets accounts banned.",
    MassDM: "Sends the same message to lots of people, which Discord treats as spam.",
    Spammer: "Spams messages, which Discord bans accounts for.",
    AutoSpam: "Spams messages, which Discord bans accounts for.",
    TokenLogger: "Steals account logins.",
    TokenGrabber: "Steals account logins.",
    NitroSniper: "Automatically claims gift links, which Discord bans accounts for.",
    GiveawaySniper: "Automatically joins giveaways, which Discord bans accounts for.",
    AutoBump: "Automatically sends bump commands, which Discord treats as self-botting.",
    RaidTool: "Used to raid servers.",
};

let remoteBlocked: Record<string, string> = {};
const blockedLower = () => {
    const out: Record<string, string> = {};
    for (const [name, reason] of Object.entries({ ...remoteBlocked, ...BUILTIN_BLOCKED }))
        out[name.toLowerCase()] = reason;
    return out;
};
let blockedIndex = blockedLower();

export function setRemoteBlocked(blocked: Record<string, string>) {
    remoteBlocked = blocked ?? {};
    blockedIndex = blockedLower();
}

export function getBlockReason(pluginName: string): string | undefined {
    return blockedIndex[pluginName.toLowerCase()];
}

export const isPluginBlocked = (pluginName: string) => getBlockReason(pluginName) !== undefined;

export async function loadSafetyList() {
    try {
        const { data } = await readRemote<SafetyFile>("safety.json", { blocked: {} });
        setRemoteBlocked(data.blocked);
        return true;
    } catch (e) {
        remoteLogger.warn("Couldn't load the R9inycord plugin block list", e);
        return false;
    }
}
