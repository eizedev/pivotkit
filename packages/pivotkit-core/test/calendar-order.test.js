// A text field of month or day names sorts in calendar order (#1297): encode() gives the column its
// order in the schema, and computePivot sorts a field the view does not sort in it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DESCRIBE_LABELS, computePivot, describeView, encode, normalize, validate } from "../src/index.js";

/** Rows with one text column `Month` (or the name given) and a number per row. */
const rowsOf = (values, name = "Month") => values.map((v, i) => ({ [name]: v, Amount: i + 1 }));

/** The order the schema gives a column, or undefined. */
const orderOf = (values, options) => encode(rowsOf(values), options).schema.fields.find((f) => f.name === "Month").order;

/** The items of the first row field as computePivot sorts them. */
const rowItems = (data, view) => computePivot(data, { values: [{ field: "Amount", agg: "sum" }], ...view }).rowRoot.children.map((n) => n.key);

test("English month names, short and long, any case, with a dot: the values in calendar order, the data's spelling kept", () => {
    assert.deepEqual(orderOf(["Mar", "Jan", "Jun", "Feb", "May", "Apr"]), ["Jan", "Feb", "Mar", "Apr", "May", "Jun"]);
    assert.deepEqual(orderOf(["DECEMBER", "october", "November"]), ["october", "November", "DECEMBER"]);
    assert.deepEqual(orderOf(["Sept.", "Aug.", "Oct."]), ["Aug.", "Sept.", "Oct."]);
    // short and long forms of one language mixed; two spellings of one month keep their first appearance
    assert.deepEqual(orderOf(["February", "Jan", "March", "January"]), ["Jan", "January", "February", "March"]);
});

test("German month names: März, Mär, Mrz and Mai, Okt and Dez", () => {
    assert.deepEqual(orderOf(["Mai", "März", "Januar", "Dezember"]), ["Januar", "März", "Mai", "Dezember"]);
    assert.deepEqual(orderOf(["Okt", "Mär", "Dez", "Feb"]), ["Feb", "Mär", "Okt", "Dez"]);
    assert.deepEqual(orderOf(["Mrz.", "Jänner", "Feb."]), ["Jänner", "Feb.", "Mrz."]);
});

test("day names, English and German, Monday first", () => {
    assert.deepEqual(orderOf(["Sun", "Wed", "Mon", "Fri"]), ["Mon", "Wed", "Fri", "Sun"]);
    assert.deepEqual(orderOf(["Sonntag", "Mittwoch", "Montag"]), ["Montag", "Mittwoch", "Sonntag"]);
    assert.deepEqual(orderOf(["So", "Di", "Mo", "Sonnabend"]), ["Mo", "Di", "Sonnabend", "So"]);
    assert.deepEqual(orderOf(["Mi", "Di", "Mo"]), ["Mo", "Di", "Mi"]);
    assert.deepEqual(orderOf(["Mi.", "Montag", "DIENSTAG"]), ["Montag", "DIENSTAG", "Mi."]);
    // the other English short forms: "Tues", "Thurs"
    assert.deepEqual(orderOf(["Thurs", "Tues", "Mon"]), ["Mon", "Tues", "Thurs"]);
    // English days need 3 letters: "Mo" is no English day
    assert.equal(orderOf(["Mo", "Tu", "We"]), undefined);
});

test("blanks do not count: null, undefined and the empty text are left out of the order", () => {
    assert.deepEqual(orderOf(["Feb", null, "Jan", "", undefined, "Mar"]), ["Jan", "Feb", "Mar"]);
});

test("not recognised: another value among the names, fewer than 3 months, two languages, no text column", () => {
    // a column of first names with one of them a month
    assert.equal(orderOf(["May", "Anna", "Tom", "June"]), undefined);
    // two distinct months, however many spellings
    assert.equal(orderOf(["Jan", "jan", "January", "Feb"]), undefined);
    // "Mai" is German, "May" English: no one language has both
    assert.equal(orderOf(["Jan", "Mai", "May", "Jun"]), undefined);
    assert.equal(orderOf(["Mon", "Dienstag", "Wed"]), undefined);
    // first names that begin like a month or a day are no names of the tables
    assert.equal(orderOf(["Marc", "Jan", "April"]), undefined);
    assert.equal(orderOf(["Sam", "Don", "Mo"]), undefined);
    // country codes are no German days: the 2-letter forms count only as written, "Mo", "Fr"
    assert.equal(orderOf(["FR", "SA", "DO", "MO"]), undefined);
    assert.equal(orderOf(["SO", "FR", "MI"]), undefined);
    assert.equal(orderOf(["mo", "di", "mi"]), undefined);
    // months and days in one column
    assert.equal(orderOf(["Jan", "Feb", "Mon"]), undefined);
    // a column the host types as a number keeps no order
    assert.equal(encode({ columns: ["Month"], types: ["number"], data: [[1, 2, 3]] }).schema.fields[0].order, undefined);
    // a field without an order has no `order` key in the schema
    assert.deepEqual(Object.keys(encode(rowsOf(["a", "b", "c"])).schema.fields[0]), ["name", "type", "detected"]);
});

test("a partial year sorts the months present in calendar order, on rows and on columns", () => {
    const data = encode(rowsOf(["Jun", "Apr", "Jan", "May", "Feb", "Mar"]));
    assert.deepEqual(rowItems(data, { rows: ["Month"] }), ["Jan", "Feb", "Mar", "Apr", "May", "Jun"]);
    const cols = computePivot(data, { cols: ["Month"], values: [{ field: "Amount", agg: "sum" }] }).colRoot.children.map((n) => n.key);
    assert.deepEqual(cols, ["Jan", "Feb", "Mar", "Apr", "May", "Jun"]);
});

test("the view's sort wins: A to Z, Z to A, a custom order and a sort by a value", () => {
    const data = encode(rowsOf(["Jun", "Apr", "Jan", "May", "Feb", "Mar"]));
    assert.deepEqual(rowItems(data, { rows: ["Month"], sort: [{ field: "Month", by: "label" }] }), ["Apr", "Feb", "Jan", "Jun", "Mar", "May"]);
    assert.deepEqual(rowItems(data, { rows: ["Month"], sort: [{ field: "Month", by: "label", order: "desc" }] }), ["May", "Mar", "Jun", "Jan", "Feb", "Apr"]);
    // the host's order: its items first, the rest after them by name
    assert.deepEqual(rowItems(data, { rows: ["Month"], sort: [{ field: "Month", by: "custom", items: ["Jun", "May"] }] }), ["Jun", "May", "Apr", "Feb", "Jan", "Mar"]);
    // Amount is 1 for Jun, 2 for Apr, 3 for Jan ...
    assert.deepEqual(rowItems(data, { rows: ["Month"], sort: [{ field: "Month", by: "value", order: "desc" }] }), ["Mar", "Feb", "May", "Jan", "Apr", "Jun"]);
    // the schema's order as items of the view's own, descending
    const order = data.schema.fields[0].order;
    assert.deepEqual(rowItems(data, { rows: ["Month"], sort: [{ field: "Month", by: "custom", order: "desc", items: order }] }), ["Jun", "May", "Apr", "Mar", "Feb", "Jan"]);
});

test("a custom sort without items is the field's own order (#1410): desc reverses it, a later month falls into place", () => {
    const sort = [{ field: "Month", by: "custom", order: "desc" }];
    const view = { version: 2, rows: ["Month"], sort };
    const spring = encode(rowsOf(["Mar", null, "Jan", "Feb"]));
    const read = normalize(view, spring);
    assert.deepEqual([read.view.sort, read.issues], [sort, []], "the view keeps the sort without today's months");
    assert.deepEqual(validate(view, spring), { valid: true, errors: [], warnings: [] });
    assert.deepEqual(rowItems(spring, read.view), ["Mar", "Feb", "Jan", null]);
    assert.deepEqual(rowItems(encode(rowsOf(["Mar", "Jan", "Apr", "Feb"])), read.view), ["Apr", "Mar", "Feb", "Jan"]);
    assert.deepEqual(rowItems(spring, { ...view, sort: [{ field: "Month", by: "custom" }] }), ["Jan", "Feb", "Mar", null]);
    // on Columns too, and in words
    assert.deepEqual(computePivot(spring, { cols: ["Month"], values: [{ agg: "count" }], sort }).colRoot.children.map((n) => n.key), ["Mar", "Feb", "Jan", null]);
    assert.equal(describeView(view, spring).sort[0].text, "Month in its own order, descending");
    assert.equal(describeView(view, spring, { labels: DESCRIBE_LABELS.de }).sort[0].text, "Month in der Reihenfolge des Feldes, absteigend");
});

test("a custom sort without items on a field without an order goes by label; only validate() says so", () => {
    // two months are no calendar yet: the saved sort stays valid until the third comes
    const data = encode(rowsOf(["Jan", "Feb"]));
    const view = { version: 2, rows: ["Month"], sort: [{ field: "Month", by: "custom", order: "desc" }] };
    assert.deepEqual(rowItems(data, view), ["Jan", "Feb"]);
    assert.deepEqual(normalize(view, data).issues, []);
    const { valid, warnings } = validate(view, data);
    assert.deepEqual([valid, warnings.map((i) => [i.path, i.code, i.params.field])], [true, [["sort[0]", "sortNoItems", "Month"]]]);
    // a grouping has an order of its own, so there is nothing to say
    const dated = encode([{ Day: "2026-01-05" }, { Day: "2026-03-05" }]);
    for (const by of ["month", "weekday"]) {
        const grouped = { version: 2, rows: ["Part"], derived: [{ name: "Part", field: "Day", by }], sort: [{ field: "Part", by: "custom", order: "desc" }] };
        assert.deepEqual(validate(grouped, dated), { valid: true, errors: [], warnings: [] }, by);
    }
    // a schema without the data cannot tell
    assert.deepEqual(validate(view, [{ name: "Month", type: "string" }]).warnings, []);
});

test("blank rows of a month field sort last, after the calendar", () => {
    const data = encode(rowsOf(["Mar", null, "Jan", "Feb"]));
    assert.deepEqual(rowItems(data, { rows: ["Month"] }), ["Jan", "Feb", "Mar", null]);
});
