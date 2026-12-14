const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME_BIN || "/usr/bin/chromium",
    args: ["--enable-unsafe-swiftshader"],
  });
  const server = require("node:child_process").spawn(
    process.execPath,
    ["offset/server.js"],
    { env: { ...process.env, PORT: "0" } },
  );
  try {
    const port = String(
      (await require("node:events").once(server.stdout, "data"))[0],
    )
      .trim()
      .split(" ")
      .pop();
    const p = await b.newPage({ viewport: { width: 860, height: 540 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.stack));
    p.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    await p.addInitScript(() => {
      window.controller = {
        mapping: "standard",
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, () => ({
          pressed: false,
          value: 0,
        })),
      };
      navigator.getGamepads = () => [controller];
    });
    await p.route("**/offset/app.js", async (route) =>
      route.fulfill({
        response: await route.fetch(),
        body:
          require("fs").readFileSync("offset/app.js", "utf8") +
          "\nwindow.inspectGame=s=>eval(s)",
      }),
    );
    await p.goto("http://localhost:" + port);
    const frame = () =>
      p.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          ),
      );
    const tap = async (i) => {
      for (const state of [true, false]) {
        await p.evaluate(
          ([i, state]) => (controller.buttons[i].pressed = state),
          [i, state],
        );
        await frame();
      }
    };
    const inspect = (s) => p.evaluate((s) => inspectGame(s), s);
    await p.click("#mapChoice");
    await p.click('[data-map="2"]');
    assert.equal(await inspect("ui.mapChoice"), 2);
    await p.click("#settings");
    await p.click("[data-key=jump]:not([data-pad])");
    await p.keyboard.press("f");
    assert.equal(await inspect("prefs.keys.jump[1]"), "KeyF");
    await p.click("#panel .primary");
    await tap(9);
    assert.equal(await inspect("ui.section"), "settings");
    await p.click('[data-key="jump"][data-pad]');
    await tap(5);
    assert.equal(await inspect("prefs.keys.jump[2]"), 5);
    await tap(1);
    await tap(13);
    assert.equal(await inspect("ui.selected"), 1);
    await tap(0);
    await p.waitForFunction(() => inspectGame("mode") === "play");
    console.log("deploy", await inspect("[self().kit,ui.padMode]"));
    assert.equal(await inspect("w.map"), 2);
    await tap(5);
    assert.ok(await inspect("self().y>0"));
    await tap(9);
    assert.equal(await inspect("ui.section"), "pause");
    await tap(0);
    await inspect("self().alive=false;self().respawn=.1");
    await p.waitForFunction(() => inspectGame("mode") === "choose");
    console.log("returned to kits");
    assert.ok(await p.isDisabled("#mapChoice"));
    await tap(13);
    await tap(0);
    assert.equal(await inspect("self().kit"), 2);
    await inspect("w.clock=.001");
    await p.waitForFunction(() => inspectGame("ui.section") === "end");
    console.log("match saved", await inspect("ui.history().length"));
    await tap(0);
    assert.equal(await inspect("mode"), "lobby");
    console.log("controller test passed");
    await tap(8);
    assert.equal(await inspect("ui.section"), "maps");
    await tap(13);
    await tap(0);
    assert.equal(await inspect("ui.mapChoice"), 3);
    await p.click("#network");
    await p.fill("#roomname", "NEON");
    await p.click("#panel .primary");
    await p.click("#start");
    await p.waitForFunction(() => inspectGame("mode") === "play");
    await p.waitForFunction(() => !!document.pointerLockElement);
    assert.equal(await inspect("w.map"), 3);
    await p.evaluate(() => document.exitPointerLock());
    await p.waitForFunction(() => inspectGame("ui.section") === "pause");
    const time = await inspect("w.clock");
    await p.waitForTimeout(500);
    assert.ok((await inspect("w.clock")) < time);
    await p.click("#leave");
    assert.equal(await inspect("mode"), "lobby");
    assert.deepEqual(errors, []);
    console.log("network join, pause and leave passed");
  } finally {
    server.kill();
    await b.close();
  }
})();
