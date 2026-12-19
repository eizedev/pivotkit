// A preload module for tests that start pivotkit-server as a process and need its viewer page
// without a build of pivotkit-element: it resolves "pivotkit-element/package.json" to the
// package.json that $PIVOTKIT_TEST_ELEMENT names, so the server serves the dist/ beside it
// (src/viewer/assets.js). Load it with `node --import <this file's URL>`. Without the variable it
// changes nothing. In-process tests pass `viewerFiles` to serve() instead.
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";

const fake = process.env.PIVOTKIT_TEST_ELEMENT;
if (fake) {
    registerHooks({
        resolve: (specifier, context, next) => (specifier === "pivotkit-element/package.json" ? { url: pathToFileURL(fake).href, shortCircuit: true } : next(specifier, context))
    });
}
