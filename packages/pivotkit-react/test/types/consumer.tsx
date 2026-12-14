// Compiled by `npm run test:types` against the generated declarations, through the package's own
// exports map: the published types must describe the component as a TypeScript user sees it.
import React from "react";
import { NOTICE_IDS, PivotReport, TIP_IDS, type CellClick, type DataLoad, type ExportFile, type FieldDefaults, type HelpTopicsInput, type PartialLabels, type PivotReportProps, type PivotView, type Template, type ViewInput } from "pivotkit-react";
import { LABELS } from "pivotkit-react/labels";
import "pivotkit-react/styles.css"; // the stylesheet as a strict project imports it, without a bundler's CSS types (TS2882 without its declaration)
import type { View } from "pivotkit-core";

const templates: Template[] = [{ name: "By region", view: { rows: ["Region"] } }, { file: '{"format":"pivotkit-view","formatVersion":1,"name":"From a file","view":{}}', scope: "shared" }, { name: "Mine", view: {}, scope: "user", deletable: true }];
const publish = (name: string, view: PivotView): Promise<string> => Promise.resolve(`${name}:${view.rows?.length ?? 0}`);
const store: PivotReportProps = { templates, templateStore: "browser", storageKey: "sales", canPublish: true, onPublishTemplate: publish, onSaveTemplate: (name, view, where) => [name, view.rows, where.scope], onDeleteTemplate: (name, where) => where.scope === "shared" && name };
const onCell = (c: CellClick): number => c.count + c.rows.length + c.row.length;
// a host checks the tips its users configured: known tips pass, a notice (which always shows) or a typo is reported
const configured = ["showAs", "filterEmpty", "cels"];
const allowed: string[] = configured.filter((id) => TIP_IDS.includes(id));
const rejected: string[] = configured.filter((id) => !TIP_IDS.includes(id)).map((id) => (NOTICE_IDS.includes(id) ? `${id}: a notice, always shown` : `${id}: no tip`));
const props: PivotReportProps = { data: [{ Region: "North", Units: 3 }], templates, theme: "dark", locale: "de-DE", height: 480, limits: { cells: 10_000 }, importLimits: { rows: 1_000 } };
const de: string = LABELS.de.zones.rows;
const helpTopics: HelpTopicsInput = { builtIn: ["filter"], own: [{ id: "vpn", question: "How do I reach the VPN?", answer: { en: "Open the portal.", de: "Öffne das Portal." }, group: "filter", docs: false, show: { target: "vpn-portal" } }] };
const menuText: string = LABELS.en.cancel;
const start: PivotView = { rows: ["Region"], values: [{ field: "Units", agg: "sum" }] };
// the old name (PK-DEP-0001) is the same type until 2.0.0
const old: ViewInput = start;
const back: PivotView = old;
const defaults: Record<string, FieldDefaults> = { Units: { agg: "average", format: "number:1" } };
const partial: PartialLabels = { zones: { rows: de }, undo: "Zurück" };
// @ts-expect-error a label is text, not a number
const wrong: PartialLabels = { undo: 5 };
// a host's busy texts as written before their counts took plural forms: one text for every count
const ownBusy: PartialLabels = { server: { busy: { title: "Serveur occupé", text: "Réessayez plus tard.", textAfter: "Réessayez dans {seconds} s.", textAuto: "Nouvel essai dans {seconds} s.", saidAuto: "Nouvel essai dans {seconds} secondes." } } };
// a count in plural forms: "other" alone, or with the forms of the host's language
const ownForms: PartialLabels = { server: { busy: { stoppedAfter: { other: "Réessayez dans {seconds} s." }, saidAuto: { one: "dans {seconds} seconde", few: "za {seconds} sekundy", other: "dans {seconds} secondes" } } } };
// @ts-expect-error a count's plural forms need "other"
const noOther: PartialLabels = { server: { busy: { textAfter: { one: "in {seconds} second" } } } };
// a count as one text for every count, or in the forms of the host's language; nested groups in part (#1073)
const ownCounts: PartialLabels = { rowsCount: "{count} rows", rowsFiltered: { other: "{shown} of {count}" }, chartSeries: { one: "{count} seria", few: "{count} serie", many: "{count} serii" } };
const ownImport: PartialLabels = { dataImport: { rows: "{count} Zeilen" }, zones: { rows: "Reihen" } };
// @ts-expect-error a count's form is text
const countNumber: PartialLabels = { rowsCount: { one: 1 } };
// @ts-expect-error a nested group's text is text, not a number
const nestedNumber: PartialLabels = { dataImport: { rows: 5 } };
// @ts-expect-error a nested group knows its keys
const nestedUnknown: PartialLabels = { zones: { nope: "x" } };
// @ts-expect-error a nested group is a table of texts, not a number
const groupNumber: PartialLabels = { dataImport: 5 };
const deleteLater = async (name: string): Promise<void> => void name;
const keepCsv = (f: ExportFile): boolean => (f.kind !== "csv" && f.kind !== "print") || f.blob.size < 0 || f.fileName === "";
// loading data: a reader plugin, columnar data, the host told (and refusing a large file)
const jsonl = { apiVersion: 1 as const, kind: "reader" as const, name: "jsonl", label: "JSON Lines", accept: [".jsonl"], load: async () => ({ read: async (): Promise<never> => { throw new Error("not in this test"); } }) };
const onLoad = (d: DataLoad): boolean => !(d.cause === "load" && (d.file?.size ?? 0) > 50e6) && d.columns.every((c) => c.name.length > 0);
const columnar: PivotReportProps["data"] = { columns: ["Region", "Units"], types: ["string", "number"], data: [["North"], [3]] };

export const elements = [
    <PivotReport key="s" data={[]} {...store} />,
    <PivotReport key="a" {...props} onCellClick={onCell} onViewChange={(v: View) => v.rows.length} onSaveTemplate={(name: string, v: View) => [name, v]} labels={partial} />,
    <PivotReport key="b" data={[]} dataKey="v1" defaultView={start} fieldDefaults={defaults} onDeleteTemplate={deleteLater} onExport={keepCsv} />,
    <PivotReport key="c" view={start} onViewChange={() => undefined} labels={wrong} />,
    <PivotReport key="i" data={columnar} allowImport plugins={[jsonl]} onDataLoad={onLoad} importWorker={() => new Worker(new URL("pivotkit-react/import-worker", import.meta.url), { type: "module" })} />,
    <PivotReport key="t" data={[]} tips={allowed} />,
    <PivotReport key="l" data={[]} loading loadingIndicator={<span aria-hidden="true">…</span>} />,
    <PivotReport key="n" data={[]} loading loadingIndicator={null} />,
    <PivotReport key="h" data={[]} helpTopics={helpTopics} docsUrl={(topic) => `https://wiki.example/${topic}`} />,
    <PivotReport key="h3" data={[]} helpLink={{ url: "https://wiki.example/", text: { en: "Team wiki", de: "Team-Wiki" } }} docsUrl={(topic) => (topic === "export" ? undefined : null)} />,
    <PivotReport key="h4" data={[]} helpLink={false} />,
    // @ts-expect-error helpLink is an address, { url, text } or false
    <PivotReport key="h5" data={[]} helpLink={true} />,
    // @ts-expect-error builtIn is true, false or a list of ids
    <PivotReport key="h2" data={[]} helpTopics={{ builtIn: "all" }} />,
    <PivotReport key="l" data={[]} labels={ownBusy} />,
    <PivotReport key="m" data={[]} labels={ownForms} />,
    <PivotReport key="n" data={[]} labels={noOther} />,
    <PivotReport key="o" data={[]} labels={ownCounts} />,
    <PivotReport key="p" data={[]} labels={ownImport} />,
    <PivotReport key="d" data={[]} tips={["top", "cells"]} storageKey="sales" dismissedTips={["values"]} onTipDismiss={(c) => c.dismissed.length + (c.id ?? "").length} fieldDefaults={{ Units: { label: "Units sold", description: "How many.", href: "https://example.org", type: "number" } }} />
];
