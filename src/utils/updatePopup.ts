/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// The small "Update R9inycord 2?" card in the bottom right corner of Discord.
// Plain DOM so it works before (and without) any React UI being ready.

const ID = "r9-update-popup";
const LOGO = "https://raw.githubusercontent.com/r9inly/r9inycord-2/main/assets/logo.png";

const CSS = `
#${ID} { position: fixed; right: 24px; bottom: 24px; z-index: 10000; box-sizing: border-box; width: min(340px, calc(100vw - 32px)); padding: 16px; border-radius: 14px;
  font-family: var(--font-primary, sans-serif); color: #f2f3f5; background: #1e1f22; border: 1px solid rgb(255 255 255 / 8%);
  box-shadow: 0 16px 40px rgb(0 0 0 / 45%); animation: r9up-in .28s cubic-bezier(.2, .9, .3, 1.1); }
#${ID} .r9up-head { display: flex; align-items: center; gap: 12px; }
#${ID} .r9up-logo { width: 40px; height: 40px; border-radius: 11px; flex: none; }
#${ID} .r9up-kicker { font-size: 12px; font-weight: 500; color: #a2a6af; }
#${ID} .r9up-title { font-size: 17px; font-weight: 700; margin-top: 1px; color: #fff; }
#${ID} .r9up-text { margin: 12px 0 14px; font-size: 14px; line-height: 1.45; color: #c4c7ce; }
#${ID} .r9up-row { display: flex; justify-content: flex-end; gap: 8px; }
#${ID} button { all: unset; cursor: pointer; padding: 8px 16px; border-radius: 10px; font-size: 14px; font-weight: 600; transition: background-color .12s ease, filter .12s ease; }
#${ID} .r9up-later { color: #f2f3f5; background: #2b2d31; }
#${ID} .r9up-later:hover { background: #35373c; }
#${ID} .r9up-go { color: #fff; background: #8b6fd0; }
#${ID} .r9up-go:hover { background: #9a80db; }
#${ID} button:focus-visible { outline: 2px solid #b9a6ee; outline-offset: 2px; }
#${ID} button[disabled] { opacity: .6; cursor: default; }
#${ID}.r9up-error .r9up-kicker { color: #f0585d; }
@keyframes r9up-in { from { opacity: 0; transform: translateY(14px); } }
@media (prefers-reduced-motion: reduce) { #${ID} { animation: none; } }
`;

export interface UpdatePopupButton {
    text: string;
    onClick(button: HTMLButtonElement): void | Promise<void>;
}

export interface UpdatePopupOptions {
    kicker: string;
    title: string;
    text: string;
    later?: string;
    main: UpdatePopupButton;
    error?: boolean;
}

export function closeUpdatePopup() {
    document.getElementById(ID)?.remove();
}

export function showUpdatePopup(options: UpdatePopupOptions) {
    closeUpdatePopup();

    const root = document.createElement("div");
    root.id = ID;
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-label", options.title);
    if (options.error) root.classList.add("r9up-error");

    const style = document.createElement("style");
    style.textContent = CSS;

    const head = document.createElement("div");
    head.className = "r9up-head";
    const logo = document.createElement("img");
    logo.className = "r9up-logo";
    logo.src = LOGO;
    logo.alt = "";
    const words = document.createElement("div");
    const kicker = document.createElement("div");
    kicker.className = "r9up-kicker";
    kicker.textContent = options.kicker;
    const title = document.createElement("div");
    title.className = "r9up-title";
    title.textContent = options.title;
    words.append(kicker, title);
    head.append(logo, words);

    const text = document.createElement("div");
    text.className = "r9up-text";
    text.textContent = options.text;

    const row = document.createElement("div");
    row.className = "r9up-row";
    const later = document.createElement("button");
    later.className = "r9up-later";
    later.textContent = options.later ?? "Later";
    later.onclick = closeUpdatePopup;
    const main = document.createElement("button");
    main.className = "r9up-go";
    main.textContent = options.main.text;
    main.onclick = () => options.main.onClick(main);
    row.append(later, main);

    root.append(style, head, text, row);
    (document.body ?? document.documentElement).appendChild(root);
}
