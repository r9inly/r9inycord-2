/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// Saved values that must never leave this computer: not in backup files, not in Cloud Sync.
export const PRIVATE_DATASTORE_KEYS = new Set<string>([
    "r9inycord_owner_github_key",
]);

export const isPrivateDataStoreKey = (key: unknown) => typeof key === "string" && PRIVATE_DATASTORE_KEYS.has(key);
