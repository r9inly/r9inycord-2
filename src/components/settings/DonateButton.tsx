/*
 * Vencord, a modification for Discord's desktop app
 * Copyright (c) 2022 Vendicated and contributors
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import { Button, ButtonProps } from "@components/Button";
import { Heart } from "@components/Heart";
import { GithubIcon, OpenExternalIcon } from "@components/Icons";
import { openInviteModal } from "@utils/discord";
import { R9_DONATE_URL, R9_INVITE_CODE, R9_REPO_URL, R9_WEBSITE_URL } from "@utils/r9";

export function DonateButton({
    equicord = false,
    className,
    variant = "none",
    ...props
}: Partial<ButtonProps> & { equicord?: boolean; }) {
    const link = equicord ? R9_DONATE_URL : "https://github.com/sponsors/Vendicated";
    return (
        <Button
            size="medium"
            type="button"
            variant={variant}
            {...props}
            onClick={() => VencordNative.native.openExternal(link)}
            className={className || "vc-donate-button"}
        >
            {equicord ? <GithubIcon height={18} width={18} /> : <Heart />}
            {equicord ? "GitHub" : "Donate"}
        </Button>
    );
}

export function InviteButton({
    className,
    variant = "none",
    ...props
}: Partial<ButtonProps>) {
    return (
        <Button
            size="medium"
            type="button"
            variant={variant}
            {...props}
            onClick={async e => {
                e.preventDefault();
                if (!R9_INVITE_CODE) return VencordNative.native.openExternal(R9_REPO_URL);
                openInviteModal(R9_INVITE_CODE).catch(() =>
                    VencordNative.native.openExternal("https://discord.gg/" + R9_INVITE_CODE),
                );
            }}
            className={className || "vc-donate-button"}
        >
            Support Server
            <OpenExternalIcon className="vc-invite-link" />
        </Button>
    );
}

export function WebsiteButton({
    className,
    variant = "none",
    ...props
}: Partial<ButtonProps>) {
    return (
        <Button
            size="medium"
            type="button"
            variant={variant}
            {...props}
            onClick={() => VencordNative.native.openExternal(R9_WEBSITE_URL)}
            className={className || "vc-donate-button"}
        >
            Website
            <OpenExternalIcon className="vc-invite-link" />
        </Button>
    );
}

export function TranslateButton({
    className,
    variant = "none",
    ...props
}: Partial<ButtonProps>) {
    const link = "https://weblate.equicord.org/projects/equicord/";
    return (
        <Button
            size="medium"
            type="button"
            variant={variant}
            {...props}
            onClick={() => VencordNative.native.openExternal(link)}
            className={className || "vc-translate-button"}
        >
            Translate Here
        </Button>
    );
}
