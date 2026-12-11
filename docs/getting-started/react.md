---
title: Getting started with React
description: Install pivotkit-react, render <PivotReport> with your rows, keep the view in your app, offer saved views and react to clicks - for React 18 and 19, and PowerShell Universal.
---

# Getting started with React

`pivotkit-react` is the report builder as the React component `<PivotReport>`, for React 18 and 19.

You put a report into a React app in a few steps. Install the package and render `<PivotReport>`
with your rows. Then add what your app needs, such as keeping the view, saving views or reacting to
clicks. Each step adds one or two props to the one before it.

## 1. Install { #install }

```bash
npm install pivotkit-react react react-dom echarts
```

React, ReactDOM and Apache ECharts are **peer dependencies**. Your app provides them, so the page has
one copy of each. These dependencies come with the package:

- pivotkit-core and pivotkit-report, as caret ranges. The report loads pivotkit-report for the HTML
  report, the SVG and printing.
- `@dnd-kit/dom`, pinned exactly; its own dependencies come as caret ranges. The report loads it for
  drag and drop when a pointer or the focus first reaches a field, chip or header. Menus and "x"
  move fields without it.

| Peer | Range | Why it is a peer |
| --- | --- | --- |
| `react`, `react-dom` | `>=18.2 <20` | Hooks break with two copies of React in one page. Every browser test runs on React 18 and on React 19. |
| `echarts` | `>=6.1.0 <7` | About 1 MB. An app that draws its own charts has it already. The report loads it on the first chart, so a report that never shows one does not load it. |

!!! note "Using pivotkit-core directly as well"
    pivotkit-react depends on a caret range of pivotkit-core: the version it was released with, in
    its `package.json`. In 0.x a caret range spans patch versions only: `^0.y.z` is 0.y.z and later
    0.y patches. An app that imports pivotkit-core itself must use a version inside that range. npm
    shares one copy only when the ranges overlap. `npm ls pivotkit-core` lists the copies.

## A complete app to copy { #a-complete-app }

A new project with [Vite](https://vite.dev/) and four files runs in a minute. Each step below adds
to `Report.jsx`.

=== "Terminal"

    ```bash
    mkdir pivot-app && cd pivot-app
    npm init -y && npm pkg set type=module
    npm install pivotkit-react react react-dom echarts
    npm install --save-dev vite @vitejs/plugin-react
    # create the files of the other tabs, then:
    npx vite            # serves on http://localhost:5173
    ```

=== "index.html"

    ```html
    <!doctype html>
    <html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>Pivot report</title>
    </head>
    <body>
        <div id="root"></div>
        <script type="module" src="/src/main.jsx"></script>
    </body>
    </html>
    ```

=== "vite.config.js"

    ```js
    import { defineConfig } from "vite";
    import react from "@vitejs/plugin-react";

    export default defineConfig({ plugins: [react()] });
    ```

=== "src/main.jsx"

    ```jsx
    import { createRoot } from "react-dom/client";
    import { Report } from "./Report.jsx";

    createRoot(document.getElementById("root")).render(<Report />);
    ```

=== "src/Report.jsx"

    ```jsx
    import { PivotReport } from "pivotkit-react";
    import "pivotkit-react/styles.css";

    const rows = [
        { Region: "North", Product: "A", Sales: 120, Date: "2026-01-05" },
        { Region: "North", Product: "B", Sales: 80, Date: "2026-01-20" },
        { Region: "South", Product: "B", Sales: 340, Date: "2026-02-14" },
        { Region: "West", Product: "A", Sales: 210, Date: "2026-03-02" }
    ];

    export function Report() {
        return (
            <PivotReport
                data={rows}
                defaultView={{ rows: ["Region"], cols: ["Product"], values: [{ field: "Sales", agg: "sum" }] }}
                height={640}
            />
        );
    }
    ```

## 2. Render the first report { #the-first-report }

`Report.jsx` of the [app above](#a-complete-app) renders the first report:

- `data` is an array of plain objects. Every key is a field. The report recognises numbers, text,
  booleans and dates by itself. Dates can be `Date` objects or ISO strings such as `"2026-01-05"`.
- `defaultView` is the start: a [view](../concepts/views.md), plain JSON. Leave it out, and the
  report starts empty with a short guide.
- Import `pivotkit-react/styles.css` once. It ships its own type declaration, so a strict TypeScript
  project takes the import without a bundler's CSS types. Every colour, size and font weight is a
  `--pk-*` token you can [override](../reference/theming.md).
- `height` is the report's height, 640 px by default. The table and the field list scroll inside
  it.

## 3. Keep the view in your app { #keep-the-view-in-your-app }

To store the report, or start it from a saved one, make it **controlled**. Pass `view`, and set it
from `onViewChange`. The undo history stays inside the report however often your app renders.
`Report.jsx` of the app above becomes:

=== "Report.jsx"

    ```jsx
    import { useState } from "react";
    import { PivotReport } from "pivotkit-react";
    import "pivotkit-react/styles.css";

    const rows = [
        { Region: "North", Product: "A", Sales: 120, Date: "2026-01-05" },
        { Region: "South", Product: "B", Sales: 340, Date: "2026-02-14" }
    ];
    const presets = [
        { name: "Sales per region", view: { rows: ["Region"], cols: ["Product"], values: [{ field: "Sales", agg: "sum" }] } }
    ];

    export function Report() {
        const [view, setView] = useState(presets[0].view);
        return <PivotReport data={rows} view={view} onViewChange={setView} />;
    }
    ```

=== "Report.tsx"

    ```tsx
    import { useState } from "react";
    import { PivotReport, type PivotView } from "pivotkit-react";
    import "pivotkit-react/styles.css";

    const rows = [
        { Region: "North", Product: "A", Sales: 120, Date: "2026-01-05" },
        { Region: "South", Product: "B", Sales: 340, Date: "2026-02-14" }
    ];
    const presets = [
        { name: "Sales per region", view: { rows: ["Region"], cols: ["Product"], values: [{ field: "Sales", agg: "sum" }] } }
    ];

    export function Report() {
        const [view, setView] = useState<PivotView>(presets[0].view);
        return <PivotReport data={rows} view={view} onViewChange={setView} />;
    }
    ```

In TypeScript, type the state as `PivotView`. Without it, TypeScript infers the preset's own type,
and `tsc` refuses `onViewChange={setView}`. The web component's type has the same name. A
TypeScript project also needs `npm install --save-dev typescript @types/react @types/react-dom` and
a `tsconfig.json`.

The steps below add props to this `<PivotReport>` inside `Report`.

`view` is plain JSON. Store it wherever your app keeps settings.

## 4. Tell the report when the data is new { #data-key }

```jsx
<PivotReport data={rows} dataKey="sales" view={view} onViewChange={setView} />
```

`dataKey` tells the report when the data is new. An app that builds a new array on every render
passes a key. The report then encodes the rows again only when the key changes.

## 5. Offer saved views { #saved-views }

Without a server, the browser keeps them:

```jsx
<PivotReport data={rows} dataKey="sales" view={view} onViewChange={setView} templates={presets} templateStore="browser" storageKey="sales" />
```

With a server, your app keeps them and the report calls back. Add this inside `Report`, next to
`view`. Call your API with `fetch` where the comments say so:

```jsx
const [saved, setSaved] = useState([]);   // the user's views, as your server returns them: [{ name, view }]
const saveTemplate = async (template) => {
    // await fetch("/api/views", { method: "PUT", body: JSON.stringify(template) });
    setSaved((list) => [...list.filter((t) => t.name !== template.name), template]);
};
const deleteTemplate = async (name, scope) => {   // scope: the group of the view, "user" for the user's own
    // await fetch(`/api/views/${encodeURIComponent(name)}`, { method: "DELETE" });
    setSaved((list) => list.filter((t) => t.name !== name));
};

<PivotReport
    data={rows}
    dataKey="sales"
    view={view}
    onViewChange={setView}
    templates={[...presets, ...saved.map((t) => ({ ...t, scope: "user", deletable: true }))]}
    onSaveTemplate={(name, v) => saveTemplate({ name, view: v })}
    onDeleteTemplate={(name, { scope }) => deleteTemplate(name, scope)}
/>
```

`templates` fill the Views menu in two groups:

- Shared views: the presets.
- My views: the `deletable` ones.

`onSaveTemplate` adds "Save current view", and Save for a loaded view of the user's. A name may
already exist. Then replace that view. Both callbacks may return a promise. The report shows "Saved"
when the promise resolves and an error when it rejects.

Without a server, `templateStore="browser"` keeps the user's views in the browser.
[Templates and shared views](../concepts/templates.md) covers shared views, publishing and views
from an OpenAPI document.

## 6. Set what a field gets { #field-defaults }

```jsx
<PivotReport
    data={rows}
    fieldDefaults={{ Sales: { agg: "sum", format: "currency:EUR" } }}
/>
```

`fieldDefaults` set the aggregator and format a field gets when someone adds it to Values. They
also set the custom order of its items on Rows or Columns (`order`). Labels, descriptions and links
of fields are in [Field descriptions and names](../concepts/fields.md).

## 7. React to clicks { #cell-clicks }

```jsx
<PivotReport data={rows} onCellClick={({ row, col, count }) => console.log(row, col, count)} />
```

`onCellClick` gets the rows behind a value when someone clicks it in the table. For a chart point it
comes at **Show the rows** or a double click.

## 8. Language and the data's name { #locale-and-source }

```jsx
<PivotReport data={rows} locale="de-DE" source={{ id: "sales", name: "Sales" }} />
```

- `locale` sets numbers, dates and sorting, and the language of the labels. `de-*` is German.
- `source` (`{ id, name }`) names the data. Shared views carry it. A view made for other data asks
  before the report loads it. See
  [Sharing](../concepts/sharing.md#the-source-of-a-view-for-developers).

All props are listed in the [pivotkit-react reference](../reference/react.md).

## Bundlers and import maps

`dist/index.js` is an ES module whose imports stay bare:

- `react`, `react-dom`, `pivotkit-core`, `pivotkit-core/export` and `pivotkit-core/link`
- `pivotkit-core/templates`, with the menus
- `pivotkit-core/import`, with [`allowImport`](../reference/react.md#prop-allowimport), on the first
  use of loading data
- `pivotkit-report`, on the first HTML report, SVG or print of the Export menu
- `@dnd-kit/dom`, on the first sign of a drag

On the first chart it loads `./echarts.js` next to it. That file imports two things:

- `echarts/core`, `echarts/charts`, `echarts/components` and `echarts/renderers` by name, so a
  bundler keeps only the five chart types the report draws
- `pivotkit-core/chart`: the ECharts option, the chart's marks and label layout

Any bundler that understands ES modules resolves these imports. A page without a bundler maps each
bare name to a file with an
[import map](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/script/type/importmap).
Map `@dnd-kit/dom` to one module that bundles its own imports (`@dnd-kit/abstract` and the others),
built with `process.env.NODE_ENV` set to `"production"`. The browser tests load the package that way.
With [esbuild](https://esbuild.github.io/), in a project where `npm install pivotkit-react` ran:

```bash
npx esbuild @dnd-kit/dom --bundle --format=esm --minify --define:process.env.NODE_ENV='"production"' --outfile=vendor/dnd-kit-dom.js
```

The import map then names it: `"@dnd-kit/dom": "./vendor/dnd-kit-dom.js"`.

The build compiles JSX to `React.createElement`, so the app needs `react` and `react-dom` only, no
JSX runtime.

## PowerShell Universal

PowerShell Universal renders custom components with React 18.3.1, which it provides at runtime.
pivotkit-react fits that model:

- React and ECharts stay outside the package.
- The report follows the `data-theme="light|dark"` attribute that PowerShell Universal sets on
  `<html>`.
- The report keeps its undo history when the host renders it again on every change.

The browser tests run it on a host page that takes React from an import map and renders again all
the time, the way PowerShell Universal does.

A ready-made module is
[PowerShellUniversal.Component.Pivot](https://powershell-universal-components.eize.dev/pivot/)
(`New-UDPivotReport`), a separate project. It has the report with saved and shared views, roles, and
the app's theme. A component of your own bundles pivotkit-react with pivotkit-core, @dnd-kit and
ECharts. It leaves React and ReactDOM to PowerShell Universal.

## Next steps { #next }

- [Recipes](../embed/recipes.md): tasks such as links, the browser store, chart options, a strict
  Content-Security-Policy.
- [Views and saved views](../concepts/views.md): the JSON behind every report.
- [Theming](../reference/theming.md) and [Localisation](../reference/localisation.md).
- [Live rows](../reference/live-rows.md): the report reads its rows from pivotkit-server itself.
- [Use a report](../use/index.md): what the people using it can do; point them there.
