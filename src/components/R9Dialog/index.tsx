/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// R9inycord 2's own popup look, matching the update card in the corner of Discord:
// the logo, a short line above the title, plain words and rounded purple buttons.

import "./styles.css";

import { openModal, React, useEffect, useRef, useState } from "@webpack/common";
import type { ReactNode } from "react";

export const R9_LOGO = "https://raw.githubusercontent.com/r9inly/r9inycord-2/main/assets/logo.png";

export type R9DialogTone = "brand" | "warn" | "danger";

export interface R9DialogOptions {
    kicker: string;
    title: string;
    body: ReactNode;
    tone?: R9DialogTone;
    main: { text: string; onClick?(): void | Promise<void>; };
    second?: { text: string; onClick?(): void; };
    /** Called when the popup closes by X, Escape or clicking outside, without a button */
    onDismiss?(): void;
}

interface Props extends R9DialogOptions {
    transitionState: number;
    onClose(): void;
}

function R9Dialog({ kicker, title, body, tone = "brand", main, second, onDismiss, onClose }: Props) {
    const [busy, setBusy] = useState(false);
    const pressed = useRef(false);
    const mainRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        mainRef.current?.focus();
        return () => { if (!pressed.current) onDismiss?.(); };
    }, []);

    async function runMain() {
        pressed.current = true;
        setBusy(true);
        try {
            await main.onClick?.();
        } finally {
            onClose();
        }
    }

    return (
        <div className="r9-dialog-wrap">
            <div className={`r9-dialog r9-dialog-${tone}`} role="alertdialog" aria-label={title}>
                <button className="r9-dialog-x" aria-label="Close" onClick={onClose}>
                    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                        <path fill="currentColor" d="M18.4 4.2a1 1 0 0 1 1.4 1.4L13.4 12l6.4 6.4a1 1 0 0 1-1.4 1.4L12 13.4l-6.4 6.4a1 1 0 0 1-1.4-1.4l6.4-6.4-6.4-6.4a1 1 0 0 1 1.4-1.4l6.4 6.4z" />
                    </svg>
                </button>
                <div className="r9-dialog-head">
                    <img className="r9-dialog-logo" src={R9_LOGO} alt="" />
                    <div>
                        <div className="r9-dialog-kicker">{kicker}</div>
                        <div className="r9-dialog-title">{title}</div>
                    </div>
                </div>
                <div className="r9-dialog-body">{body}</div>
                <div className="r9-dialog-row">
                    {second && (
                        <button
                            className="r9-dialog-btn r9-dialog-second"
                            onClick={() => { pressed.current = true; second.onClick?.(); onClose(); }}
                        >
                            {second.text}
                        </button>
                    )}
                    <button ref={mainRef} className="r9-dialog-btn r9-dialog-main" disabled={busy} onClick={runMain}>
                        {busy ? "Working…" : main.text}
                    </button>
                </div>
            </div>
        </div>
    );
}

export function openR9Dialog(options: R9DialogOptions) {
    return openModal(props => <R9Dialog {...props} {...options} />);
}
