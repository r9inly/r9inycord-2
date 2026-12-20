/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// Diagnostics: memory, plugin health, how long each plugin takes, and safe mode.
// Based on Endcord's Diagnostics page (GPL-3.0-or-later).

import "./styles.css";

import { isPluginEnabled, pluginStartTimes, plugins as Plugins } from "@api/PluginManager";
import { Button } from "@components/Button";
import { Heading } from "@components/Heading";
import { Margins } from "@components/margins";
import { Notice } from "@components/Notice";
import { Paragraph } from "@components/Paragraph";
import { SettingsTab, wrapTab } from "@components/settings/tabs/BaseTab";
import { openPluginModal } from "@components/settings/tabs/plugins/PluginModal";
import { classNameFactory } from "@utils/css";
import { relaunch } from "@utils/native";
import { IS_SAFE_MODE, restartInSafeMode } from "@utils/safeMode";
import { React, useEffect, useMemo, useState } from "@webpack/common";
import { patchProblems, patchTimeByPlugin } from "@webpack/patchWebpack";

const cl = classNameFactory("r9-diag-");

const MEMORY_REFRESH = 3000;
const COLLAPSED_ROWS = 12;

const formatTime = (ms: number) => ms < 0.1 ? "< 0.1 ms" : `${ms.toFixed(1)} ms`;

/** Plugins that are on but some of whose changes to Discord didn't apply this session */
export function getBrokenPlugins() {
    return [...patchProblems.keys()].filter(name => isPluginEnabled(name)).sort();
}

function MemorySection() {
    const [stats, setStats] = useState<{ usedMb: number; freedMb: number; }>();
    const [freeing, setFreeing] = useState(false);
    const [lastFreed, setLastFreed] = useState<number>();

    const refresh = () => VencordNative.native.getMemoryStats().then(setStats).catch(() => { });

    useEffect(() => {
        refresh();
        const interval = setInterval(refresh, MEMORY_REFRESH);
        return () => clearInterval(interval);
    }, []);

    async function freeMemory() {
        setFreeing(true);
        try {
            setLastFreed(await VencordNative.native.trimMemory());
        } catch {
            setLastFreed(0);
        }
        await refresh();
        setFreeing(false);
    }

    return (
        <section className={Margins.bottom20}>
            <Heading>Memory</Heading>
            <div className={cl("tiles")}>
                <div className={cl("tile")}>
                    <span className={cl("value")}>{stats ? `${stats.usedMb} MB` : "…"}</span>
                    <span className={cl("label")}>Used by Discord right now</span>
                </div>
                <div className={cl("tile")}>
                    <span className={cl("value")}>{stats ? `${stats.freedMb} MB` : "…"}</span>
                    <span className={cl("label")}>Freed this session with the button below</span>
                </div>
            </div>
            <div className={cl("action")}>
                <Button disabled={freeing} onClick={freeMemory}>{freeing ? "Freeing memory…" : "Free memory now"}</Button>
                {lastFreed !== undefined && !freeing && (
                    <Paragraph>{lastFreed > 0 ? `Freed ${lastFreed} MB` : "Nothing to free right now"}</Paragraph>
                )}
            </div>
        </section>
    );
}

function PluginHealth() {
    const broken = useMemo(getBrokenPlugins, []);

    return (
        <section className={Margins.bottom20}>
            <Heading>Plugin health</Heading>
            {broken.length
                ? (
                    <>
                        <Notice.Warning className={Margins.bottom8}>
                            <strong>{broken.length === 1 ? "1 plugin needs a fix" : `${broken.length} plugins need a fix`} for this version of Discord.</strong> Discord changed code they rely on, so part of what they do may not work until R9inycord 2 updates them. Everything else they do keeps working.
                        </Notice.Warning>
                        <div className={cl("table")}>
                            {broken.map(name => (
                                <button key={name} className={cl("row", "health-row")} onClick={() => Plugins[name] && openPluginModal(Plugins[name])}>
                                    <span className={cl("name")}>{name}</span>
                                    <span className={cl("problem")}>
                                        {patchProblems.get(name)!.size === 1 ? "1 change didn't apply" : `${patchProblems.get(name)!.size} changes didn't apply`}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </>
                )
                : (
                    <Notice.Positive>
                        <strong>All good.</strong> Every plugin's changes applied on this version of Discord, so far this session.
                    </Notice.Positive>
                )}
        </section>
    );
}

function PluginTimes() {
    const [showAll, setShowAll] = useState(false);

    const rows = useMemo(() => {
        const names = new Set([...pluginStartTimes.keys(), ...patchTimeByPlugin.keys()]);
        return [...names]
            .map(name => {
                const start = pluginStartTimes.get(name) ?? 0;
                const patches = patchTimeByPlugin.get(name) ?? 0;
                return { name, start, patches, total: start + patches };
            })
            .sort((a, b) => b.total - a.total);
    }, []);

    const total = rows.reduce((sum, row) => sum + row.total, 0);
    const slowest = rows[0]?.total || 1;
    const visible = showAll ? rows : rows.slice(0, COLLAPSED_ROWS);

    return (
        <section className={Margins.bottom20}>
            <Heading>How long plugins take</Heading>
            <Paragraph className={Margins.bottom8}>
                {rows.length} plugins used {formatTime(total)} so far, measured on this computer. This counts starting up and changing Discord's code, not what a plugin does later. If Discord feels slow, the ones at the top are the first to try turning off.
            </Paragraph>
            <div className={cl("table")}>
                {visible.map(({ name, start, patches, total }) => (
                    <div key={name} className={cl("row")} title={`Starting: ${formatTime(start)}, changing Discord's code: ${formatTime(patches)}`}>
                        <span className={cl("name")}>{name}</span>
                        <span className={cl("meter")}><span style={{ width: `${total / slowest * 100}%` }} /></span>
                        <span className={cl("time")}>{formatTime(total)}</span>
                    </div>
                ))}
            </div>
            {rows.length > COLLAPSED_ROWS && (
                <Button className={Margins.top8} variant="secondary" onClick={() => setShowAll(v => !v)}>
                    {showAll ? "Show less" : `Show all ${rows.length}`}
                </Button>
            )}
        </section>
    );
}

function SafeModeSection() {
    return (
        <section className={Margins.bottom20}>
            <Heading>Safe mode</Heading>
            {IS_SAFE_MODE
                ? (
                    <Notice.Warning className={Margins.bottom8}>
                        <strong>Discord is in safe mode right now.</strong> R9inycord 2's plugins, themes and custom CSS are off for this start. Restart to bring them back.
                    </Notice.Warning>
                )
                : (
                    <Paragraph className={Margins.bottom8}>
                        Starts Discord once with R9inycord 2's plugins, themes and custom CSS off, to check whether one of them is causing a problem. The next restart after that is normal again.
                    </Paragraph>
                )}
            <Button variant="secondary" onClick={IS_SAFE_MODE ? relaunch : restartInSafeMode}>
                {IS_SAFE_MODE ? "Restart normally" : "Restart in safe mode"}
            </Button>
        </section>
    );
}

function Diagnostics() {
    return (
        <SettingsTab>
            <Paragraph className={Margins.bottom16}>
                Check how R9inycord 2 is running on this computer, and find out which plugin is behind a problem.
            </Paragraph>
            {!IS_WEB && <MemorySection />}
            <PluginHealth />
            <PluginTimes />
            <SafeModeSection />
        </SettingsTab>
    );
}

export default wrapTab(Diagnostics, "Diagnostics");
