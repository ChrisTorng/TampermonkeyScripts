const test = require('node:test');
const assert = require('node:assert/strict');
const { layoutRows, scaledSize, buttonPosition } = require('../src/ImageTextOCR.user.js');

test('diagram labels on one horizontal row retain left-to-right order', () => {
    const para = (text, x, y) => ({ text, bbox: { x0: x, y0: y, x1: x+40, y1: y+20 } });
    const rows = layoutRows({ blocks: [{ paragraphs: [
        para('Right', 130, 12), para('Left', 10, 10), para('Below', 40, 70)
    ] }] }, 200, 100);
    assert.deepEqual(rows.map(row => row.map(item => item.text)), [['Left','Right'], ['Below']]);
});

test('fallback preserves paragraphs and line breaks', () => {
    const rows = layoutRows({text: 'First line\nSecond line\n\nNext paragraph'}, 300, 200);
    assert.deepEqual(rows.map(row => row[0].text), ['First line\nSecond line','Next paragraph']);
});

test('bounded pixel count and aspect ratio', () => {
    assert.deepEqual(scaledSize(640, 480), [640, 480]);
    const [w,h] = scaledSize(10000, 5000);
    assert.equal(w, 3200);
    assert.equal(h, 1600);
    assert.ok(w*h <= 8000000);
});


test('reported Substack slide extends eight pixels beyond the mobile viewport', () => {
    const viewport = { left: 0, top: 0, right: 288.205, bottom: 438.979 };
    const rect = { left: 15.999, right: 295.998, top: 262.416, bottom: 419.915 };
    const point = buttonPosition(rect, viewport);
    assert.ok(point);
    assert.ok(point.x + 26 <= viewport.right);
    assert.ok(point.y > rect.bottom && point.y < viewport.bottom);
});
test('image button uses gutter when available and otherwise remains below image', () => {
    const viewport = { left: 0, top: 0, right: 400, bottom: 600 };
    assert.deepEqual(buttonPosition({left: 10, right: 340, top: 100, bottom: 300}, viewport), {x:342,y:274});
    assert.deepEqual(buttonPosition({left: 10, right: 405, top: 100, bottom: 300}, viewport), {x:374,y:302});
    assert.equal(buttonPosition({left: 10, right: 405, top: 500, bottom: 700}, viewport), null);
});
