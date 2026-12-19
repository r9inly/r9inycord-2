/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import * as DataStore from "@api/DataStore";
import { Button } from "@components/Button";
import { Divider } from "@components/Divider";
import { Heading } from "@components/Heading";
import { Margins } from "@components/margins";
import { Notice } from "@components/Notice";
import { Paragraph } from "@components/Paragraph";
import { SettingsTab, wrapTab } from "@components/settings/tabs/BaseTab";
import { enforceSafety } from "@utils/r9Safety";
import {
    BADGE_TYPES,
    BadgeKey,
    badgeIcon,
    BadgesFile,
    BUILTIN_BLOCKED,
    R9_OWNER_ID,
    readRemote,
    SafetyFile,
    setBadgeUsers,
    setRemoteBlocked,
    writeRemote,
} from "@utils/r9Remote";
import { React, SearchableSelect, Select, showToast, TextInput, UserStore, useEffect, useState } from "@webpack/common";

import Plugins from "~plugins";

const TOKEN_KEY = "r9inycord_owner_github_key";
const GIVABLE: BadgeKey[] = ["supporter", "contributor", "tester", "helper"];
const isId = (id: string) => /^\d{17,20}$/.test(id.trim());

function toast(text: string, ok = true) {
    showToast({ text, variant: ok ? "success" : "critical", position: "bottom" });
}

function userLabel(id: string) {
    const user = UserStore.getUser(id);
    return user ? `${user.globalName || user.username} (@${user.username})` : id;
}

function GitHubKey({ token, setToken }: { token: string; setToken(t: string): void; }) {
    const [value, setValue] = useState("");
    const saved = token.length > 0;

    return (
        <section>
            <Heading>Your GitHub key</Heading>
            <Paragraph className={Margins.bottom8}>
                Badges and the block list are saved in your <b>r9inly/r9inycord-2</b> GitHub repo. The panel needs a GitHub key to change them. It stays on this computer only.
            </Paragraph>
            {saved
                ? (
                    <Notice.Positive className={Margins.bottom8}>
                        <strong>GitHub key saved.</strong> You can give badges and block plugins.
                    </Notice.Positive>
                )
                : (
                    <Notice.Info className={Margins.bottom8}>
                        On GitHub, go to Settings → Developer settings → Fine-grained tokens → Generate new token. Pick only the <b>r9inly/r9inycord-2</b> repo and set <b>Contents</b> to Read and write. Paste it below.
                    </Notice.Info>
                )}
            <div className="r9-owner-row">
                <TextInput
                    type="password"
                    placeholder={saved ? "Paste a new key to replace it" : "github_pat_..."}
                    value={value}
                    onChange={setValue}
                />
                <Button
                    disabled={!value.trim()}
                    onClick={async () => {
                        await DataStore.set(TOKEN_KEY, value.trim());
                        setToken(value.trim());
                        setValue("");
                        toast("GitHub key saved");
                    }}
                >
                    Save key
                </Button>
                {saved && (
                    <Button
                        variant="dangerSecondary"
                        onClick={async () => {
                            await DataStore.del(TOKEN_KEY);
                            setToken("");
                            toast("GitHub key removed");
                        }}
                    >
                        Remove key
                    </Button>
                )}
            </div>
        </section>
    );
}

function Badges({ token }: { token: string; }) {
    const [file, setFile] = useState<BadgesFile | null>(null);
    const [sha, setSha] = useState<string>();
    const [userId, setUserId] = useState("");
    const [badge, setBadge] = useState<BadgeKey>("supporter");
    const [busy, setBusy] = useState(false);

    const load = async () => {
        try {
            const res = await readRemote<BadgesFile>("badges.json", { users: {} }, token || undefined);
            setFile(res.data);
            setSha(res.sha);
            setBadgeUsers(res.data.users);
        } catch (e) {
            toast(`Couldn't load badges: ${(e as Error).message}`, false);
        }
    };
    useEffect(() => { load(); }, [token]);

    async function change(id: string, key: BadgeKey, give: boolean) {
        if (!file || !token) return;
        id = id.trim();
        const users = { ...file.users };
        const current = new Set(users[id] ?? []);
        if (give) current.add(key); else current.delete(key);
        if (current.size) users[id] = [...current]; else delete users[id];

        setBusy(true);
        try {
            const verb = give ? "Give" : "Remove";
            const newSha = await writeRemote("badges.json", { users }, sha, token, `Badges: ${verb} ${key} ${give ? "to" : "from"} ${id}`);
            setFile({ users });
            setSha(newSha);
            setBadgeUsers(users);
            toast(give ? `Gave ${BADGE_TYPES[key].name} to ${userLabel(id)}` : `Removed ${BADGE_TYPES[key].name} from ${userLabel(id)}`);
        } catch (e) {
            toast(`Couldn't save: ${(e as Error).message}`, false);
            load();
        } finally {
            setBusy(false);
        }
    }

    const entries = Object.entries(file?.users ?? {});

    return (
        <section>
            <Heading>Give a badge</Heading>
            <Paragraph className={Margins.bottom8}>
                Paste someone's Discord user ID, pick a badge and click Give badge. Everyone using R9inycord 2 sees it on their profile within about 30 minutes, or after they restart Discord.
            </Paragraph>
            <div className="r9-owner-row">
                <TextInput placeholder="Discord user ID, like 460181377338572810" value={userId} onChange={setUserId} />
                <div className="r9-owner-select">
                    <Select
                        options={GIVABLE.map(k => ({ label: BADGE_TYPES[k].name, value: k }))}
                        isSelected={v => v === badge}
                        select={v => setBadge(v)}
                        serialize={String}
                        closeOnSelect
                    />
                </div>
                <Button
                    variant="positive"
                    disabled={!token || busy || !isId(userId) || !file}
                    onClick={() => change(userId, badge, true).then(() => setUserId(""))}
                >
                    Give badge
                </Button>
            </div>
            {userId && !isId(userId) && (
                <Paragraph className={`${Margins.top8} r9-owner-error`}>
                    A Discord user ID is 17 to 20 numbers. Right-click someone with Developer Mode on and pick Copy User ID.
                </Paragraph>
            )}

            <Heading className={Margins.top16}>People with badges ({entries.length})</Heading>
            {!file
                ? <Paragraph>Loading…</Paragraph>
                : entries.length === 0
                    ? <Paragraph>No one has a badge yet.</Paragraph>
                    : (
                        <div className="r9-owner-list">
                            {entries.map(([id, keys]) => (
                                <div className="r9-owner-item" key={id}>
                                    <span className="r9-owner-name">{userLabel(id)}</span>
                                    <span className="r9-owner-badges">
                                        {keys.map(k => (
                                            <button
                                                key={k}
                                                className="r9-owner-chip"
                                                disabled={!token || busy}
                                                title={`Remove ${BADGE_TYPES[k]?.name ?? k}`}
                                                onClick={() => change(id, k, false)}
                                            >
                                                {BADGE_TYPES[k] && <img src={badgeIcon(k)} alt="" />}
                                                {BADGE_TYPES[k]?.name.replace("R9inycord 2 ", "") ?? k}
                                                <span aria-hidden>✕</span>
                                            </button>
                                        ))}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
        </section>
    );
}

function Safety({ token }: { token: string; }) {
    const [file, setFile] = useState<SafetyFile | null>(null);
    const [sha, setSha] = useState<string>();
    const [plugin, setPlugin] = useState("");
    const [reason, setReason] = useState("");
    const [busy, setBusy] = useState(false);

    const load = async () => {
        try {
            const res = await readRemote<SafetyFile>("safety.json", { blocked: {} }, token || undefined);
            setFile(res.data);
            setSha(res.sha);
            setRemoteBlocked(res.data.blocked);
        } catch (e) {
            toast(`Couldn't load the block list: ${(e as Error).message}`, false);
        }
    };
    useEffect(() => { load(); }, [token]);

    async function save(blocked: Record<string, string>, message: string, done: string) {
        if (!token) return;
        setBusy(true);
        try {
            const newSha = await writeRemote("safety.json", { blocked }, sha, token, message);
            setFile({ blocked });
            setSha(newSha);
            setRemoteBlocked(blocked);
            enforceSafety();
            toast(done);
        } catch (e) {
            toast(`Couldn't save: ${(e as Error).message}`, false);
            load();
        } finally {
            setBusy(false);
        }
    }

    const pluginOptions = Object.keys(Plugins)
        .filter(n => !Plugins[n].required && !Plugins[n].hidden)
        .sort((a, b) => a.localeCompare(b))
        .map(n => ({ label: n, value: n }));
    const blocked = Object.entries(file?.blocked ?? {});

    return (
        <section>
            <Heading>Block a plugin</Heading>
            <Paragraph className={Margins.bottom8}>
                Blocked plugins turn off for everyone using R9inycord 2 and can't be turned back on. Use this for plugins that break Discord's rules or get accounts banned. You can also type the name of a plugin people add themselves.
            </Paragraph>
            <Notice.Warning className={Margins.bottom8}>
                People see the reason you write here, so explain it plainly, like "Sends messages automatically, which Discord bans accounts for."
            </Notice.Warning>
            <div className="r9-owner-row">
                <div className="r9-owner-select r9-owner-grow">
                    <SearchableSelect
                        options={plugin && !pluginOptions.some(o => o.value === plugin) ? [{ label: plugin, value: plugin }, ...pluginOptions] : pluginOptions}
                        value={plugin || undefined}
                        onChange={v => setPlugin(v)}
                        placeholder="Pick a plugin"
                        closeOnSelect
                    />
                </div>
                <TextInput placeholder="Or type a plugin name" value={plugin} onChange={setPlugin} />
            </div>
            <div className={`r9-owner-row ${Margins.top8}`}>
                <TextInput placeholder="Why it's blocked" value={reason} onChange={setReason} />
                <Button
                    variant="dangerPrimary"
                    disabled={!token || busy || !plugin.trim() || !reason.trim() || !file}
                    onClick={() => {
                        const name = plugin.trim();
                        save({ ...file!.blocked, [name]: reason.trim() }, `Safety: block ${name}`, `Blocked ${name}`)
                            .then(() => { setPlugin(""); setReason(""); });
                    }}
                >
                    Block plugin
                </Button>
            </div>

            <Heading className={Margins.top16}>Blocked plugins ({blocked.length})</Heading>
            {!file
                ? <Paragraph>Loading…</Paragraph>
                : blocked.length === 0
                    ? <Paragraph>No plugins are blocked from this panel yet.</Paragraph>
                    : (
                        <div className="r9-owner-list">
                            {blocked.map(([name, why]) => (
                                <div className="r9-owner-item" key={name}>
                                    <span className="r9-owner-name">{name}<small>{why}</small></span>
                                    <Button
                                        size="small"
                                        variant="secondary"
                                        disabled={!token || busy}
                                        onClick={() => {
                                            const next = { ...file.blocked };
                                            delete next[name];
                                            save(next, `Safety: unblock ${name}`, `Unblocked ${name}. People can turn it on again.`);
                                        }}
                                    >
                                        Unblock
                                    </Button>
                                </div>
                            ))}
                        </div>
                    )}

            <Heading className={Margins.top16}>Always blocked</Heading>
            <Paragraph className={Margins.bottom8}>
                These are built into R9inycord 2 and can't be unblocked from here: {Object.keys(BUILTIN_BLOCKED).join(", ")}.
            </Paragraph>
        </section>
    );
}

function OwnerTab() {
    const [token, setToken] = useState("");
    useEffect(() => { DataStore.get<string>(TOKEN_KEY).then(t => setToken(t ?? "")); }, []);

    if (UserStore.getCurrentUser()?.id !== R9_OWNER_ID)
        return <SettingsTab><Paragraph>This page is only for the owner of R9inycord 2.</Paragraph></SettingsTab>;

    return (
        <SettingsTab>
            <Paragraph className={Margins.bottom16}>
                Only you can see this page. Give badges and block plugins for everyone using R9inycord 2.
            </Paragraph>
            <GitHubKey token={token} setToken={setToken} />
            <Divider className={Margins.top20 + " " + Margins.bottom20} />
            <Badges token={token} />
            <Divider className={Margins.top20 + " " + Margins.bottom20} />
            <Safety token={token} />
        </SettingsTab>
    );
}

export default wrapTab(OwnerTab, "Owner Panel");
