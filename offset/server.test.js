import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import WebSocket from "ws";
test(
  "two clients share the simulation, separate rooms are isolated and bots backfill",
  { timeout: 12000 },
  async (t) => {
    const server = spawn(process.execPath, ["offset/server.js"], {
      env: { ...process.env, PORT: "0" },
    });
    t.after(() => server.kill());
    const address = String((await once(server.stdout, "data"))[0])
      .trim()
      .split(" ")
      .pop();
    const base = "127.0.0.1:" + address;
    const connect = async (room, kit, map) => {
      const client = new WebSocket("ws://" + base + "/play");
      t.after(() => client.terminate());
      await once(client, "open");
      client.send(JSON.stringify({ room, kit, map }));
      const id = JSON.parse((await once(client, "message"))[0]).id;
      return { client, id };
    };
    const { client: a, id: first } = await connect("ACID", 2, 1);
    const { client: b, id: second } = await connect("ACID", 1, 3);
    const { client: c, id: third } = await connect("NEW1", 0, 2);
    assert.deepEqual([first, second, third], [0, 1, 0]);
    const state = async (socket) =>
      JSON.parse((await once(socket, "message"))[0]);
    const s = await state(a);
    assert.equal(s.map, 1);
    assert.equal((await state(b)).map, 1);
    assert.equal((await state(c)).map, 2);
    assert.ok(s.players.every((p) => p.map === 1));
    assert.equal(s.players[1].kit, 1);
    assert.equal(s.players[0].kit, 2);
    assert.equal((await state(c)).players[1].bot, true);
    a.send(JSON.stringify({ yaw: 1.5, fire: true }));
    let result = await state(b);
    if (result.players[0].yaw !== 1.5) result = await state(b);
    assert.equal(result.players[0].yaw, 1.5);
    assert.ok(result.players[0].ammo[0] < 10);
    b.close();
    await once(b, "close");
    assert.equal((await state(a)).players[1].bot, true);
    assert.equal((await fetch("http://" + base + "/")).status, 200);
    assert.equal((await fetch("http://" + base + "/.git/config")).status, 404);
  },
);
