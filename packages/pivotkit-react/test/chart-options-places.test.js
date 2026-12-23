// The places where the installed ECharts and zrender write HTML, a style, a link or an image source.
// cleanChartOptions (src/chart-options.js) knows the options that reach them by name, so an update that
// adds a place needs a look. Counted per file: code that only moves inside its file changes nothing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, sep } from "node:path";

const PLACES = {
    html: /\b(?:inner|outer)HTML\s*\+?=(?!=)|\binsertAdjacentHTML\b|\bdocument\.write\b|\bnew Function\b/g,
    style: /\bcssText\s*\+?=(?!=)|\bstyle\.(?:cursor|color|background\w*|border\w*)\s*=(?!=)|['"]cursor['"]/g,
    link: /\bwindowOpen\(|\bwindow\.open\(|\.href\s*=(?!=)/g,
    image: /['"]image:\/\/|\.src\s*=(?!=)|\bstyle\.image\s*=(?!=)|\bmakeImage\(/g
};
// not part of what the chart draws with: the SVG renderers (the chart is a canvas) and zrender's debug view
const LEFT_OUT = /^zrender\/(?:svg|svg-legacy|debug)\//;

/** File, kind and number of places, sorted. */
const KNOWN = [
    "echarts/chart/bar/BarView.js style 2",
    "echarts/chart/bar/PictorialBarView.js style 1",
    "echarts/chart/candlestick/CandlestickView.js style 4",
    "echarts/chart/graph/GraphView.js style 1",
    "echarts/chart/helper/Symbol.js style 2",
    "echarts/chart/helper/SymbolDraw.js style 1",
    "echarts/chart/pie/PieView.js style 2",
    "echarts/chart/sunburst/SunburstPiece.js style 2",
    "echarts/chart/sunburst/SunburstView.js link 1",
    "echarts/chart/treemap/TreemapView.js link 1",
    "echarts/chart/treemap/TreemapView.js style 2",
    "echarts/component/dataZoom/SliderZoomView.js image 1",
    "echarts/component/dataZoom/SliderZoomView.js style 2",
    "echarts/component/graphic/GraphicView.js style 1",
    "echarts/component/matrix/MatrixView.js style 2",
    "echarts/component/title/install.js link 2",
    "echarts/component/toolbox/feature/DataView.js html 4",
    "echarts/component/toolbox/feature/DataView.js style 12",
    "echarts/component/toolbox/feature/SaveAsImage.js html 1",
    "echarts/component/toolbox/feature/SaveAsImage.js link 2",
    "echarts/component/tooltip/TooltipHTMLContent.js html 4",
    "echarts/component/tooltip/TooltipHTMLContent.js style 3",
    "echarts/coord/geo/GeoJSONResource.js html 1",
    "echarts/core/echarts.js html 1",
    "echarts/util/format.js link 4",
    "echarts/util/graphic.js image 3",
    "echarts/util/symbol.js image 2",
    "zrender/canvas/Painter.js html 2",
    "zrender/canvas/Painter.js style 1",
    "zrender/core/dom.js style 1",
    "zrender/core/platform.js image 1",
    "zrender/dom/HandlerProxy.js style 1"
];

test("chartOptions: the installed ECharts writes HTML, styles, links and images only where the check knows it", () => {
    const echarts = createRequire(import.meta.resolve("echarts"));
    const found = [];
    for (const name of ["echarts", "zrender"]) {
        const lib = join(dirname(echarts.resolve(`${name}/package.json`)), "lib");
        for (const path of readdirSync(lib, { recursive: true, encoding: "utf8" })) {
            const file = `${name}/${path.split(sep).join("/")}`;
            if (!file.endsWith(".js") || LEFT_OUT.test(file)) {
                continue;
            }
            const code = readFileSync(join(lib, path), "utf8").replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
            for (const [kind, place] of Object.entries(PLACES)) {
                const count = code.match(place)?.length;
                if (count) {
                    found.push(`${file} ${kind} ${count}`);
                }
            }
        }
    }
    assert.deepEqual(found.sort(), KNOWN, "ECharts or zrender writes HTML, a style, a link or an image source in another place than before. "
        + "Look at each file of the difference: which option reaches the place? cleanChartOptions (src/chart-options.js) must drop or check it, with a test in share.test.js. Then update KNOWN.");
});
