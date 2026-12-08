// The comparison of docs screenshots (scripts/screenshot-changes.js) and the PNG reader it uses
// (scripts/png.js), on small pictures written here: every filter of the PNG specification, a change
// the tolerance lets pass and one it reports.
import { test } from "node:test";
import assert from "node:assert/strict";
import { deflateSync } from "node:zlib";
import { decodePng, differingPixels } from "../scripts/png.js";
import { baselines, changedPictures, issueBody, MAX_BASELINES, mergeEntries, planLine, stillListed } from "../scripts/screenshot-changes.js";

/** CRC-32 of the PNG specification, for the chunks written below. */
function crc32(bytes) {
    let crc = ~0;
    for (const byte of bytes) {
        crc ^= byte;
        for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
    return ~crc >>> 0;
}

function chunk(type, body) {
    const out = Buffer.alloc(12 + body.length);
    out.writeUInt32BE(body.length, 0);
    out.write(type, 4, "latin1");
    body.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
    return out;
}

const paeth = (a, b, c) => {
    const p = a + b - c;
    const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
};

/**
 * A PNG of `pixels` (rows of channel bytes), row y written with filter `filters[y % 5]`.
 * @param {number} width
 * @param {number} channels  3 RGB, 4 RGBA
 * @param {number[][]} rows
 */
function png(width, channels, rows, { colour = channels === 4 ? 6 : 2, filters = [0, 1, 2, 3, 4] } = {}) {
    const stride = width * channels;
    const lines = rows.map((row, y) => {
        const filter = filters[y % filters.length];
        const line = [filter];
        for (let x = 0; x < stride; x++) {
            const left = x >= channels ? row[x - channels] : 0;
            const up = y > 0 ? rows[y - 1][x] : 0;
            const corner = y > 0 && x >= channels ? rows[y - 1][x - channels] : 0;
            const predicted = [0, left, up, (left + up) >> 1, paeth(left, up, corner)][filter];
            line.push((row[x] - predicted) & 0xff);
        }
        return line;
    });
    const header = Buffer.alloc(13);
    header.writeUInt32BE(width, 0);
    header.writeUInt32BE(rows.length, 4);
    header.set([8, colour, 0, 0, 0], 8);
    return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", header), chunk("IDAT", deflateSync(Buffer.from(lines.flat()))), chunk("IEND", Buffer.alloc(0))]);
}

/** A grey gradient of `width` x `height` RGB pixels, with a different value in every channel. */
const gradient = (width, height) => Array.from({ length: height }, (_, y) => Array.from({ length: width * 3 }, (_, x) => (x * 7 + y * 13) % 256));

test("decodePng reads RGB and RGBA through every filter type", () => {
    const rows = gradient(6, 10);
    const { width, height, rgba } = decodePng(png(6, 3, rows));
    assert.deepEqual([width, height], [6, 10]);
    for (let y = 0; y < 10; y++) {
        for (let x = 0; x < 6; x++) {
            assert.deepEqual([...rgba.subarray((y * 6 + x) * 4, (y * 6 + x) * 4 + 4)], [...rows[y].slice(x * 3, x * 3 + 3), 255], `pixel ${x},${y}`);
        }
    }
    const alpha = [[1, 2, 3, 4, 250, 251, 252, 253], [9, 8, 7, 6, 5, 4, 3, 2]];
    assert.deepEqual([...decodePng(png(2, 4, alpha)).rgba], alpha.flat());
    // a palette picture is not what Chromium writes: refused, not misread
    assert.throws(() => decodePng(png(2, 1, [[0, 1]], { colour: 3 })), /only 8-bit RGB or RGBA/);
    assert.throws(() => decodePng(Buffer.from("GIF89a")), /not a PNG/);
});

test("differingPixels counts the pixels beyond the channel tolerance; another size differs everywhere", () => {
    const rows = gradient(4, 4);
    const moved = rows.map((row) => [...row]);
    moved[1][0] = (moved[1][0] + 10) % 256; // within 16
    moved[2][3] = (moved[2][3] + 100) % 256; // beyond
    assert.equal(differingPixels(png(4, 3, rows), png(4, 3, moved), 16), 1);
    assert.equal(differingPixels(png(4, 3, rows), png(4, 3, moved), 0), 2);
    assert.equal(differingPixels(png(4, 3, rows), png(4, 3, rows.slice(0, 3)), 16), 16);
});

test("changedPictures reports a changed icon and a new shade, and lets antialiasing noise pass", () => {
    const rows = gradient(40, 40);
    const noise = rows.map((row) => [...row]);
    for (let y = 0; y < 15; y++) noise[y][y * 3] = (noise[y][y * 3] + 12) % 256;
    const changed = rows.map((row) => [...row]);
    // a 6 x 6 box of another colour, as a changed icon
    for (let y = 10; y < 16; y++) for (let x = 30; x < 48; x++) changed[y][x] = 255 - changed[y][x];
    // a new shade: every pixel of the lower half a little lighter, each within the channel tolerance
    const shaded = rows.map((row, y) => (y < 20 ? [...row] : row.map((v) => Math.min(255, v + 8))));
    const before = { "a.png": png(40, 3, rows), "b.png": png(40, 3, rows), "c.png": png(40, 3, rows), "d.png": png(40, 3, rows), "e.png": png(40, 3, rows) };
    // c.png the same bytes, d.png gone after the run
    const after = { "a.png": png(40, 3, noise, { filters: [1] }), "b.png": png(40, 3, changed), "c.png": before["c.png"], "e.png": png(40, 3, shaded) };
    assert.deepEqual(changedPictures(Object.keys(before), (name) => before[name], (name) => after[name]), [{ name: "b.png" }, { name: "e.png" }]);
});

test("a picture that cannot be read counts as changed, with the reason, instead of failing the run", () => {
    const good = png(4, 3, gradient(4, 4));
    const pictures = { "cut.png": good.subarray(0, good.length - 30), "palette.png": png(2, 1, [[0, 1]], { colour: 3 }) };
    const found = changedPictures(Object.keys(pictures), () => good, (name) => pictures[name]);
    assert.deepEqual(found.map((f) => f.name), ["cut.png", "palette.png"]);
    for (const { reason } of found) assert.equal(reason, "cannot be read");
});

test("each picture's baseline is the commit that last took it after the tag, else the tag; a plan line names its shots once", () => {
    const retaken = { "help-list-light.png": "c1", "help-list-dark.png": "c1" };
    const { plan, toTag } = baselines(["chart-dark.png", "chart-light.png", "help-list-dark.png", "help-list-light.png"], (name) => retaken[name], "tag");
    assert.deepEqual([...plan], [["tag", ["chart-dark.png", "chart-light.png"]], ["c1", ["help-list-dark.png", "help-list-light.png"]]]);
    assert.deepEqual(toTag, []);
    assert.equal(planLine("c1", plan.get("c1")), "c1 help-list");
});

test("a committed file named unlike a picture of docs-screenshots.js reaches neither the plan nor the issue", () => {
    const odd = ["a b-dark.png", "x\nevil-dark.png", "`x`-dark.png", "Chart-dark.png", "chart-dark.png.txt", "../chart-dark.png"];
    const { plan, toTag } = baselines(["chart-dark.png", ...odd], () => undefined, "tag");
    assert.deepEqual([...plan], [["tag", ["chart-dark.png"]]]);
    assert.deepEqual(toTag, []);
    assert.deepEqual([...baselines(odd, () => "c1", "tag").plan], []);
});

test("beyond MAX_BASELINES the smallest retakes are compared with the tag, and the issue says so", () => {
    assert.equal(MAX_BASELINES, 5);
    // six retake commits: r1 took three pictures, r2 to r6 one each
    const retaken = { "a-dark.png": "r1", "a-light.png": "r1", "b-dark.png": "r1", "c-dark.png": "r2", "d-dark.png": "r3", "e-dark.png": "r4", "f-dark.png": "r5", "g-dark.png": "r6", "h-dark.png": undefined };
    const { plan, toTag } = baselines(Object.keys(retaken), (name) => retaken[name], "tag");
    assert.deepEqual([...plan.keys()], ["tag", "r1", "r2", "r3", "r4"]);
    assert.deepEqual(toTag, ["f-dark.png", "g-dark.png"]);
    assert.deepEqual(plan.get("tag"), ["h-dark.png", "f-dark.png", "g-dark.png"]);
    assert.match(issueBody({ entries: [], toTag: 2 }), /2 retaken pictures were compared with the release tag, not with their retake: this run takes at most 5 baselines\./);
    assert.doesNotMatch(issueBody({ entries: [] }), /at most/);
});

test("the issue's body is read back as data: only names, baselines and the reason this script writes", () => {
    const body = [
        "- `a-light.png` against `--output=/tmp/x`",
        "- `b-light.png` against `HEAD~1`",
        "- `c-light.png` against `pivotkit-core@0.13.0` (<img src=x onerror=alert(1)>)",
        "- `../../d.png` against `pivotkit-core@0.13.0`",
        "- `e-light.png` against `abc1234` (cannot be read)",
        "- `f-light.png` against `0123456789abcdef0123456789abcdef01234567`"
    ].join("\n");
    const asked = [];
    const listed = stillListed(body, (name, since) => {
        asked.push(since);
        return false;
    });
    // an option, another revision syntax and a path never reach git; a foreign reason is dropped
    assert.deepEqual(asked, ["pivotkit-core@0.13.0", "abc1234", "0123456789abcdef0123456789abcdef01234567"]);
    assert.deepEqual(listed, [
        { name: "c-light.png", since: "pivotkit-core@0.13.0" },
        { name: "e-light.png", since: "abc1234", reason: "cannot be read" },
        { name: "f-light.png", since: "0123456789abcdef0123456789abcdef01234567" }
    ]);
});

test("a listed picture stays listed across releases until a commit after its baseline takes it again", () => {
    const body = issueBody({ entries: [{ name: "a-light.png", since: "pivotkit-core@0.13.0" }, { name: "b-dark.png", since: "abc1234", reason: "cannot be read" }, { name: "c-dark.png", since: "pivotkit-core@0.13.0" }] });
    // b-dark taken again since abc1234; a-light and c-dark not, though a newer tag exists
    const listed = stillListed(body, (name) => name === "b-dark.png");
    assert.deepEqual(listed, [{ name: "a-light.png", since: "pivotkit-core@0.13.0" }, { name: "c-dark.png", since: "pivotkit-core@0.13.0" }]);
    // found again against the newer tag: the first baseline stays; a new finding joins, sorted
    assert.deepEqual(mergeEntries(listed, [{ name: "c-dark.png", since: "pivotkit-core@0.14.0" }, { name: "b-light.png", since: "pivotkit-core@0.14.0" }]), [
        { name: "a-light.png", since: "pivotkit-core@0.13.0" },
        { name: "b-light.png", since: "pivotkit-core@0.14.0" },
        { name: "c-dark.png", since: "pivotkit-core@0.13.0" }
    ]);
    assert.deepEqual(stillListed("no list here", () => false), []);
});

test("the issue lists every picture with its baseline and the run", () => {
    const body = issueBody({ entries: [{ name: "chart-dark.png", since: "pivotkit-react@0.13.1" }, { name: "chart-light.png", since: "abc1234", reason: "cannot be read" }], run: "https://github.com/o/r/actions/runs/1" });
    assert.match(body, /^2 pictures in `docs\/assets\/screenshots\/`:$/m);
    assert.match(body, /^- `chart-dark\.png` against `pivotkit-react@0\.13\.1`\n- `chart-light\.png` against `abc1234` \(cannot be read\)$/m);
    assert.match(body, /Found by https:\/\/github\.com\/o\/r\/actions\/runs\/1\.$/);
});
