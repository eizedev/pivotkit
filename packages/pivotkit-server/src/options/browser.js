/*
 * The options of the browser path (records 0020 and 0021): the browser token a person's token is
 * exchanged for (POST /api/v1/sources/records/token), and the pages that may read rows with it.
 *
 *   "rest": { "browser": { "origins": ["https://intranet.example.com"], "minutes": 5,
 *                          "key": { "file": "secrets/browser.key" }, "levels": ["signedIn"] } }
 *
 * - origins: the pages that may call the rows route with a browser token (CORS). None by default:
 *   only a page on the server's own origin. rest.cors.origins keeps its own job.
 * - minutes: how long a browser token lives, never longer than the person's own token.
 * - key: the secret the token's key is derived from. With a state directory the server makes it at
 *   the first start (state.js planState); without either, a random key per process.
 * - levels: the access levels a live link may carry (link-access.js).
 * - viewer: the server's own page for a live link at /live/<source> (viewer.js), with the download
 *   links' sign-in client (output.downloads.signIn). Off by default.
 * - unchangedCsv: the Export menu of the viewer page's report has the CSV without the formula guard too.
 *   On by default.
 * - groupTitles: titles for groups of the groups claim, [{ group, title }]. create_link then takes a
 *   group link's group by its title too, within the maker's own groups (link-access.js). Off unless set.
 *
 * The browser path follows the rows route's right (policy.profiles.<p>.records): without it, nobody
 * gets a browser token. A key is declared here once, never also in config.js or another fragment.
 */

import { CREATABLE_SECRET_REF, ConfigError, checkOrigins, throwRange } from "./shared.js";
import { GROUP_MAX } from "pivotkit-report/operations";
import { TITLE_MAX, isTitle } from "../text.js";

export const NAME = "browser";

/** @type {Readonly<Partial<Record<import("./shared.js").Slot, Record<string, any>>>>} */
export const KEYS = Object.freeze({
    rest: { browser: { object: { origins: "strings", minutes: "integer", key: CREATABLE_SECRET_REF, levels: "strings", viewer: "boolean", unchangedCsv: "boolean", groupTitles: { list: { object: { group: "string", title: "string" } } } } } }
});

/** The access levels a live link may carry: only me, every signed-in person, a group of the sign-in. */
export const ACCESS_LEVELS = Object.freeze(["me", "signedIn", "group"]);

/** The settings where the operator writes none. */
export const BROWSER_DEFAULTS = Object.freeze({ minutes: 5, levels: Object.freeze(["signedIn"]) });

/** The longest lifetime of a browser token, in minutes. */
export const BROWSER_MAX_MINUTES = 60;

/** The most entries of rest.browser.groupTitles: create_link looks a title up among them. */
export const GROUP_TITLES_MAX = 1000;

/**
 * The browser path's settings of a server, with the defaults.
 * @param {import("../config.js").ServerOptions} options
 * @returns {{ origins: string[], minutes: number, key: { env?: string, file?: string } | null, levels: string[], viewer: boolean, unchangedCsv: boolean, groupTitles: Array<{ group: string, title: string }> }}
 */
export function browserSettingsOf(options) {
    const b = /** @type {any} */ (options.rest)?.browser ?? {};
    return { origins: [...(b.origins ?? [])], minutes: b.minutes ?? BROWSER_DEFAULTS.minutes, key: b.key ?? null, levels: [...(b.levels ?? BROWSER_DEFAULTS.levels)], viewer: b.viewer === true, unchangedCsv: b.unchangedCsv === undefined || b.unchangedCsv === true, groupTitles: [...(b.groupTitles ?? [])] };
}

/**
 * Whether any profile may read rows, so the browser path can be used at all.
 * @param {import("../config.js").ServerOptions} options
 */
export const browserPathUsed = (options) => Object.values(options.policy?.profiles ?? {}).some((p) => /** @type {any} */ (p)?.records?.length);

/**
 * Checks the settings; throws ConfigError. A value out of its range goes to `range`.
 * @param {import("../config.js").ServerOptions} options
 * @param {import("./shared.js").RangeProblem} [range]
 */
export function validate(options, range = throwRange) {
    const b = /** @type {any} */ (options.rest)?.browser;
    if (!b) {
        return;
    }
    if (b.minutes !== undefined && (b.minutes < 1 || b.minutes > BROWSER_MAX_MINUTES)) {
        range(`rest.browser.minutes: from 1 to ${BROWSER_MAX_MINUTES}`);
    }
    checkOrigins(b.origins, "rest.browser.origins", "https://intranet.example.com");
    if (b.viewer === true) {
        // the person signs in where the download links sign in: the same client, one more redirect address
        if (options.auth?.mode !== "oauth" || !(/** @type {any} */ (options.output)?.downloads?.signIn?.clientId)) {
            throw new ConfigError('rest.browser.viewer: needs auth.mode "oauth" and output.downloads.signIn.clientId (the viewer page signs the person in with that client)');
        }
        const publicUrl = options.http?.publicUrl;
        if (publicUrl !== undefined && !publicUrl.startsWith("https:")) {
            throw new ConfigError("rest.browser.viewer: needs http.publicUrl with https:// (the sign-in returns to it, and its cookie is only sent over https); without http.publicUrl, the server must listen on loopback");
        }
    }
    if (b.levels !== undefined) {
        if (!b.levels.length) {
            throw new ConfigError(`rest.browser.levels: at least one of ${ACCESS_LEVELS.join(", ")}, or leave it out`);
        }
        const unknown = b.levels.find((l) => !ACCESS_LEVELS.includes(l));
        if (unknown !== undefined) {
            throw new ConfigError(`rest.browser.levels: "${String(unknown).slice(0, 40)}" is no level; the levels are ${ACCESS_LEVELS.join(", ")}`);
        }
    }
    groupTitlesProblems(b.groupTitles);
}

/**
 * Checks rest.browser.groupTitles: a group of the groups claim at most once, each with a title as a
 * parameter's (one line, at most TITLE_MAX characters); throws ConfigError.
 * @param {Array<{ group?: unknown, title?: unknown }> | undefined} entries
 */
function groupTitlesProblems(entries) {
    if (entries === undefined) {
        return;
    }
    if (entries.length > GROUP_TITLES_MAX) {
        throw new ConfigError(`rest.browser.groupTitles: at most ${GROUP_TITLES_MAX} groups`);
    }
    const seen = new Set();
    for (const [i, entry] of entries.entries()) {
        if (typeof entry.group !== "string" || !entry.group || entry.group.length > GROUP_MAX) {
            throw new ConfigError(`rest.browser.groupTitles[${i}].group: a group as the groups claim carries it, 1 to ${GROUP_MAX} characters`);
        }
        if (!isTitle(entry.title)) {
            throw new ConfigError(`rest.browser.groupTitles[${i}].title: a name of 1 to ${TITLE_MAX} characters on one line`);
        }
        if (seen.has(entry.group)) {
            throw new ConfigError(`rest.browser.groupTitles[${i}].group: the group has a title already; give each group one`);
        }
        seen.add(entry.group);
    }
}
