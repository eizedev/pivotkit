// A value's formats, calculations, colours and other menu topics.
import { CATALOG, COLOR_SCALES, aggregatorsFor, builtInScale, formatter, isFormat } from "pivotkit-core";
import { plural } from "./labels.js";
import { valueLabels } from "./names.js";
import { numericResult } from "./view-ops.js";
import { updateValue } from "./menu-ops.js";
import { moveTopic } from "./menu-move.js";

/** @typedef {import("./menu-topics.js").Topic} Topic */
/** @typedef {import("./menu-topics.js").Choice} Choice */

/** The formats the value menu offers first, and those under "More formats"; any other format of a view still works. */
const FORMAT_CHOICES = Object.freeze(["number", "number:0", "number:2", "currency", "percent"].filter(isFormat));
const MORE_FORMATS = Object.freeze(["compact", "bytes", "duration:h", "duration:s"].filter(isFormat));

/**
 * The offered format to check for a saved format. An integer matches number:0.
 * A currency named by its code matches Currency when both write the example alike.
 * @param {string | null | undefined} format
 * @param {(f: string) => string} example  a format's example in the report's locale
 */
function offeredAs(format, example) {
    if (format === "integer") {
        return "number:0";
    }
    return format && /^currency:/i.test(format) && example(format) === example("currency") ? "currency" : format;
}

/** The calculations offered first; the others are under "More calculations". */
const COMMON_SHOW_AS = CATALOG.showAs.filter((s) => ["percentOfGrandTotal", "percentOfRowTotal", "percentOfColumnTotal"].includes(s));
/**
 * The number a format's example shows, by the kind of number the format is for. Compact's is in the
 * millions: German and Japanese do not shorten thousands, so 1234.5 would show as a plain number
 * (#773). Its label names no example: the hint shows the one of the report's locale.
 */
const EXAMPLE = Object.freeze({ percent: 0.25, compact: 1234567, bytes: 1536000, "duration:h": 1.5, "duration:s": 3725 });

/**
 * A format in words: its own label, a number with other decimals ("Number, 1 decimal"), a currency
 * with its code ("Currency (USD)"), else the label of its kind, else its name.
 * @param {string} format
 */
export function formatLabel(format, labels, locale) {
    if (Object.hasOwn(labels.formats, format)) {
        return labels.formats[format];
    }
    const decimals = /^number:(\d+)$/.exec(format);
    if (decimals) {
        return plural(labels.formatDecimals, Number(decimals[1]), { lang: labels.lang, locale });
    }
    const [kind, code] = format.split(":");
    if (!Object.hasOwn(labels.formats, kind)) {
        return format;
    }
    if (kind === "currency" && code) {
        // the code tells it from the offered Currency (pivotkit-core's own, the euro)
        return `${labels.formats.currency} (${code.toUpperCase()})`;
    }
    return labels.formats[kind];
}

/** The theme's colour scale as a strip: its low, middle and high tokens (styles.css; table.jsx SCALE_MID). */
const THEME_SCALE = Object.freeze(["var(--pk-scale-low)", "var(--pk-scale-mid, color-mix(in srgb, var(--pk-scale-low), var(--pk-scale-high)))", "var(--pk-scale-high)"]);

/**
 * The colours of a value's colour scale (Highlight › Colour scale on): the theme's, then pivotkit-core's
 * COLOR_SCALES, each with its colours as a strip; a view's own colours (from a file or a link) stay
 * a choice of their own while they are set. A choice writes `conditional.colors`; the theme's writes none.
 * @param {string[]} colors  the value's own colours ([] for the theme's)
 * @param {(colors: string[]) => () => { view: any, note: any }} write
 * @returns {Topic}
 */
function scaleTopic(colors, write, labels) {
    const now = builtInScale(colors)?.name;
    /** @type {Choice[]} */
    const choices = [
        { id: "scale-theme", text: labels.scaleNames.theme, scale: [...THEME_SCALE], checked: colors.length === 0, change: colors.length === 0 ? () => null : write([]) },
        ...Object.entries(COLOR_SCALES).map(([key, light]) => {
            const checked = key === now;
            return { id: `scale-${key}`, text: labels.scaleNames[key], note: key === "redGreen" ? labels.scaleRedGreenHint : undefined, scale: [...light], scaleDark: builtInScale(light)?.dark, checked, change: checked ? () => null : write([...light]) };
        }),
        ...(colors.length > 0 && !now ? [{ id: "scale-own", text: labels.scaleOwn, scale: colors, checked: true, change: () => null }] : [])
    ];
    const current = choices.find((c) => c.checked);
    return { id: "scaleColors", title: labels.scaleColors, kind: "menu", icon: "heatmap", state: current?.text, changed: colors.length > 0, keywords: labels.scaleKeywords, groups: [{ choices }] };
}

/**
 * Whether a value is shown as a percentage of its number (0.05 as "5%"), so a middle is typed in
 * percent: by its calculation, else by its format. A rank keeps its own format.
 * @param {any} spec  a view's value
 */
export function shownAsShare(spec) {
    const showAs = spec.showAs?.type ?? "";
    return /^percent/.test(showAs) || (!/^rank/.test(showAs) && /^percent(?!100)/.test(spec.format ?? ""));
}

/**
 * The neutral middle of a scale of three colours: automatic, at 0, or a value typed in a level of its
 * own (chip-menus.jsx MiddleLevel).
 * @param {number | undefined} midpoint
 * @param {(midpoint: number | undefined) => () => { view: any, note: any }} write
 * @param {{ share: boolean, labels: any, locale: string }} how
 * @returns {Topic[]}
 */
function middleTopics(midpoint, write, { share, labels, locale }) {
    const own = midpoint ? midpoint.toLocaleString(locale, { style: share ? "percent" : "decimal", maximumFractionDigits: 10 }) : undefined;
    const choice = (id, text, value, note) => {
        const checked = midpoint === value;
        return { id, text, note, checked, change: checked ? () => null : write(value) };
    };
    const title = labels.scaleMiddle;
    return [
        {
            id: "scaleMiddle",
            title,
            kind: "menu",
            icon: "heatmap",
            state: own ?? (midpoint === 0 ? labels.scaleMiddleZero : labels.scaleMiddleAuto),
            changed: midpoint !== undefined,
            keywords: labels.scaleMiddleKeywords,
            groups: [
                {
                    choices: [
                        choice("middle-auto", labels.scaleMiddleAuto, undefined, labels.scaleMiddleAutoNote),
                        choice("middle-zero", labels.scaleMiddleZero, 0, labels.scaleMiddleZeroNote),
                        { id: "middle-own", text: labels.scaleMiddleOwn, hint: own, note: labels.scaleMiddleOwnNote, checked: Boolean(own), open: "scaleMiddleOwn" }
                    ]
                }
            ]
        },
        { id: "scaleMiddleOwn", title: labels.scaleMiddleOwn, kind: "panel", hidden: true, levelTitle: `${title} › ${labels.scaleMiddleOwn}` }
    ];
}

/**
 * The topics of a value's menu: Summarize by, Show as, Number format (each a level), Highlight (side
 * by side), Name, Move to. A value whose result is no number has no Show as, format or highlight.
 * @param {{ view: any, index: number, types: Map<string, string>, labels: any, locale: string, defaultsOf?: (field: string) => any,
 *   earlier?: () => any[] }} input  `earlier`: the history's views before this one, oldest first
 * @returns {Topic[]}
 */
export function valueTopics({ view, index, types, labels, locale, defaultsOf, earlier }) {
    const spec = view.values[index];
    const type = spec.field ? types.get(spec.field.toLowerCase()) ?? "string" : "number";
    const defaults = spec.field ? defaultsOf?.(spec.field) : undefined;
    const name = valueLabels(view.values, labels)[index];
    const set = (patch) => () => ({ view: updateValue(view, index, patch, { defaults }), note: { step: "value", field: name } });
    const aggs = spec.field ? aggregatorsFor(type) : ["count"];
    // another aggregator is another chip (its key): the menu closes
    const agg = (a) => ({ id: `agg-${a}`, text: labels.core.aggregators[a] ?? a, checked: spec.agg === a, closes: true, change: set({ agg: a }) });
    const rare = aggs.filter((a) => !CATALOG.commonAggregators.includes(a));
    /** @type {Topic[]} */
    const topics = [
        {
            id: "summarize",
            title: labels.aggregation,
            kind: "menu",
            icon: "sigma",
            state: labels.core.aggregators[spec.agg] ?? spec.agg,
            groups: [{ choices: CATALOG.commonAggregators.filter((a) => aggs.includes(a)).map(agg) }, ...(rare.length ? [{ title: labels.moreStatistics, choices: rare.map(agg) }] : [])]
        }
    ];
    if (numericResult(spec, type)) {
        // the shares in percent are found as "percent" too, before the number format of that name
        const showAs = (s) => {
            const text = labels.showAsNames[s] ?? s;
            return { id: `showas-${s}`, text, keywords: text.includes("%") ? labels.showAsKeywords : undefined, checked: spec.showAs?.type === s, change: set({ showAs: { type: s, axis: spec.showAs?.axis ?? "rows" } }) };
        };
        const along = spec.showAs && CATALOG.showAsAlongAxis.includes(spec.showAs.type) ? spec.showAs : null;
        topics.push({
            id: "showAs",
            title: labels.showAs,
            kind: "menu",
            info: "showAs",
            icon: "table",
            state: spec.showAs ? labels.showAsNames[spec.showAs.type] ?? spec.showAs.type : labels.showAsNone,
            changed: Boolean(spec.showAs),
            groups: [
                { choices: [{ id: "showas-none", text: labels.showAsNone, checked: !spec.showAs, change: set({ showAs: null }) }, ...COMMON_SHOW_AS.map(showAs)] },
                { title: labels.moreCalculations, choices: CATALOG.showAs.filter((s) => !COMMON_SHOW_AS.includes(s)).map(showAs) },
                ...(along ? [{ title: labels.along, choices: ["rows", "cols"].map((axis) => ({ id: `along-${axis}`, text: labels.zones[axis], checked: along.axis === axis, change: set({ showAs: { ...along, axis } }) })) }] : [])
            ]
        });
        const example = (f) => formatter(f, { locale })(Object.hasOwn(EXAMPLE, f) ? EXAMPLE[f] : 1234.5);
        // Percent reads the value as a share (0.25 is 25%): its example shows both
        const hint = (f) => (f === "percent" ? `${formatter("number", { locale })(EXAMPLE.percent)} → ${example(f)}` : example(f));
        const own = offeredAs(spec.format, example);
        const format = (f) => ({ id: `format-${f}`, text: labels.formats[f] ?? f, hint: hint(f), keywords: labels.formatKeywords[f], checked: own === f, change: set({ format: f }) });
        const formatName = own ? formatLabel(own, labels, locale) : labels.formatAuto;
        // a format of the view that is not offered (number:1 from a host's defaults): checked, first
        const offered = !own || FORMAT_CHOICES.includes(own) || MORE_FORMATS.includes(own);
        topics.push({
            id: "format",
            title: labels.format,
            kind: "menu",
            icon: "number",
            state: formatName,
            changed: Boolean(spec.format) && spec.format !== defaults?.format,
            groups: [
                {
                    choices: [
                        ...(offered ? [] : [{ id: "format-current", text: formatName, hint: example(spec.format), checked: true, change: set({ format: spec.format }) }]),
                        { id: "format-auto", text: labels.formatAuto, checked: !spec.format, change: set({ format: null }) },
                        ...FORMAT_CHOICES.map(format)
                    ]
                },
                { title: labels.moreFormats, choices: MORE_FORMATS.map(format) }
            ]
        });
        /**
         * A highlight of the value: its own of that type when it had one (the view's colours; also an
         * earlier step's, so None and back keeps them), else the theme's colours (pivotkit-core's
         * DEFAULT_THEME gives them).
         */
        const ownOf = (type) => {
            const same = (v) => v.agg === spec.agg && (v.field ?? null) === (spec.field ?? null);
            for (const v of [view, ...[...(earlier?.() ?? [])].reverse()]) {
                const c = (v.values ?? []).find(same)?.conditional;
                if (c?.type === type) {
                    return c;
                }
            }
            return type === "colorScale" ? { type } : { type, color: null };
        };
        const highlight = (id, text, type) => {
            const checked = (spec.conditional?.type ?? null) === type;
            return { id, text, checked, change: checked ? () => null : set({ conditional: type ? ownOf(type) : null }) };
        };
        // three choices: side by side on the first level
        topics.push({
            id: "highlight",
            title: labels.conditional,
            kind: "segmented",
            icon: "sparkle",
            changed: Boolean(spec.conditional),
            groups: [
                {
                    // the one checked changes nothing; another brings back the value's own colours of that kind
                    choices: [
                        highlight("cond-none", labels.conditionalNone, null),
                        highlight("cond-colorScale", labels.colorScale, "colorScale"),
                        highlight("cond-dataBar", labels.dataBar, "dataBar")
                    ]
                }
            ]
        });
    }
    if (spec.conditional?.type === "colorScale") {
        const { colors = [], midpoint } = spec.conditional;
        // only three colours have a middle
        const scale = (list, middle) => set({ conditional: { type: "colorScale", colors: list, ...(middle !== undefined && list.length === 3 ? { midpoint: middle } : {}) } });
        topics.push(scaleTopic(colors, (list) => scale(list, midpoint), labels));
        if (colors.length === 3) {
            topics.push(...middleTopics(midpoint, (middle) => scale(colors, middle), { share: shownAsShare(spec), labels, locale }));
        }
    }
    topics.push({ id: "name", title: labels.rename, kind: "panel", icon: "text", state: name, changed: Boolean(spec.label), keywords: labels.nameKeywords });
    topics.push(moveTopic(view, "values", index, view.values.length, labels, name, type));
    return topics;
}
