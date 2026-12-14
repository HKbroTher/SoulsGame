import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import { world, step, spawn } from "./game.js";
const mime = {
  js: "text/javascript",
  html: "text/html",
  css: "text/css",
  png: "image/png",
  jpg: "image/jpeg",
  ttf: "font/ttf",
};
const server = createServer(async (req, res) => {
  let path = req.url.split("?")[0];
  if (path === "/") path = "/index.html";
  if (
    !/^\/(index\.html|(?:offset|lib)\/[\w.-]+\.(?:js|png|jpg|ttf|css))$/.test(
      path,
    ) ||
    path === "/offset/server.js"
  )
    return res.writeHead(404).end();
  try {
    const data = await readFile(
      fileURLToPath(new URL(".." + path, import.meta.url)),
    );
    res
      .writeHead(200, { "Content-Type": mime[path.split(".").pop()] })
      .end(data);
  } catch {
    res.writeHead(404).end();
  }
});
const rooms = new Map();
const sockets = new WebSocketServer({
  server,
  path: "/play",
  maxPayload: 1024,
});
sockets.on("connection", (ws, req) => {
  ws.on("error", () => ws.terminate());
  if (
    req.headers.origin &&
    (!URL.canParse(req.headers.origin) ||
      new URL(req.headers.origin).host !== req.headers.host)
  ) {
    ws.close();
    return;
  }
  let room,
    id,
    code,
    input = {},
    last = Date.now();
  ws.on("message", (raw) => {
    let cmd;
    try {
      cmd = JSON.parse(raw);
    } catch {
      return;
    }
    if (!cmd || typeof cmd !== "object") return;
    last = Date.now();
    if (!room) {
      if (typeof cmd.room !== "string" || !/^[A-Z0-9]{4,10}$/.test(cmd.room))
        return ws.close(4000);
      code = cmd.room;
      if (!rooms.has(code)) {
        if (rooms.size >= 24) return ws.close(4001);
        rooms.set(code, {
          state: world(cmd.map),
          users: new Map(),
          inputs: [],
        });
      }
      const r = rooms.get(code);
      const p = r.state.players.find((q) => q.bot);
      if (!p || r.state.over) return ws.close(4002);
      room = r;
      id = p.id;
      p.bot = false;
      p.name = "UNIT-" + (id + 1).toString().padStart(2, "0");
      p.kills = p.deaths = p.damage = p.assists = 0;
      spawn(r.state, p, [0, 1, 2].includes(cmd.kit) ? cmd.kit : 0);
      room.users.set(ws, id);
      room.inputs[id] = input;
      ws.send(JSON.stringify({ id }));
    } else {
      for (const key of ["yaw", "pitch", "x", "z"])
        if (Number.isFinite(cmd[key])) input[key] = cmd[key];
      for (const key of ["fire", "ads", "run", "duck"]) input[key] = !!cmd[key];
      for (const key of ["skill", "reload", "jump", "swap", "ping"])
        if (cmd[key]) input[key] = true;
      if ([0, 1, 2].includes(cmd.deploy)) input.deploy = cmd.deploy;
    }
  });
  const check = setInterval(() => {
    if (Date.now() - last > 15000) ws.terminate();
  }, 5000);
  ws.on("close", () => {
    clearInterval(check);
    if (!room) return;
    room.users.delete(ws);
    const player = room.state.players[id];
    player.bot = true;
    player.name = "CPU-" + (id + 1);
    room.inputs[id] = undefined;
    if (!room.users.size) rooms.delete(code);
  });
});
let tick = 0,
  previous = performance.now(),
  budget = 0;
setInterval(() => {
  const now = performance.now();
  budget += Math.min(100, now - previous);
  previous = now;
  while (budget >= 1000 / 60) {
    budget -= 1000 / 60;
    tick++;
    for (const r of rooms.values()) {
      const w = r.state;
      if (w.over) continue;
      step(w, r.inputs, 1 / 60);
      for (const i of r.inputs)
        if (i) {
          i.ping = i.jump = i.swap = i.skill = i.reload = false;
          delete i.deploy;
        }
      if (tick % 3 === 0 || w.over) {
        const data = JSON.stringify(w, (key, val) =>
          typeof val === "number" ? Math.round(val * 1000) / 1000 : val,
        );
        for (const ws of r.users.keys())
          if (ws.bufferedAmount < 128000) ws.send(data);
        w.events.length = 0;
      }
    }
  }
}, 8);
server.listen(Number(process.env.PORT ?? 3000), () =>
  console.log("OFFSET /", server.address().port),
);
