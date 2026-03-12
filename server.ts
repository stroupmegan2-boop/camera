import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { createServer } from "http";
import { Server } from "socket.io";
import fetch from "node-fetch";
import fs from "fs/promises";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, "data");
const CAMERAS_FILE = path.join(DATA_DIR, "cameras.json");
const EVENTS_FILE = path.join(DATA_DIR, "events.json");
const RECORDINGS_FILE = path.join(DATA_DIR, "recordings.json");

async function ensureDataDir() {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    try {
      await fs.access(CAMERAS_FILE);
    } catch {
      await fs.writeFile(CAMERAS_FILE, JSON.stringify([]));
    }
    try {
      await fs.access(EVENTS_FILE);
    } catch {
      await fs.writeFile(EVENTS_FILE, JSON.stringify([]));
    }
    try {
      await fs.access(RECORDINGS_FILE);
    } catch {
      await fs.writeFile(RECORDINGS_FILE, JSON.stringify([]));
    }
  } catch (err) {
    console.error("Error ensuring data directory:", err);
  }
}

async function startServer() {
  await ensureDataDir();
  const app = express();
  app.use(express.json());
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });
  const PORT = 3000;

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
  });

  // Camera Persistence
  app.get("/api/cameras", async (req, res) => {
    try {
      const data = await fs.readFile(CAMERAS_FILE, "utf-8");
      res.json(JSON.parse(data));
    } catch (err) {
      res.status(500).json({ error: "Failed to load cameras" });
    }
  });

  app.post("/api/cameras", async (req, res) => {
    try {
      await fs.writeFile(CAMERAS_FILE, JSON.stringify(req.body, null, 2));
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: "Failed to save cameras" });
    }
  });

  // Event Persistence
  app.get("/api/events", async (req, res) => {
    try {
      const data = await fs.readFile(EVENTS_FILE, "utf-8");
      res.json(JSON.parse(data));
    } catch (err) {
      res.status(500).json({ error: "Failed to load events" });
    }
  });

  app.post("/api/events", async (req, res) => {
    try {
      await fs.writeFile(EVENTS_FILE, JSON.stringify(req.body, null, 2));
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: "Failed to save events" });
    }
  });

  // Recording Persistence
  app.get("/api/recordings", async (req, res) => {
    try {
      const data = await fs.readFile(RECORDINGS_FILE, "utf-8");
      res.json(JSON.parse(data));
    } catch (err) {
      res.status(500).json({ error: "Failed to load recordings" });
    }
  });

  app.post("/api/recordings", async (req, res) => {
    try {
      await fs.writeFile(RECORDINGS_FILE, JSON.stringify(req.body, null, 2));
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: "Failed to save recordings" });
    }
  });

  // CORS Proxy for remote camera feeds (MJPEG/Images)
  app.get("/api/proxy", async (req, res) => {
    const targetUrl = req.query.url as string;
    if (!targetUrl) {
      return res.status(400).send("URL parameter is required");
    }

    try {
      const response = await fetch(targetUrl);
      const contentType = response.headers.get("content-type");
      if (contentType) {
        res.setHeader("Content-Type", contentType);
      }
      response.body?.pipe(res);
    } catch (error) {
      console.error("Proxy error:", error);
      res.status(500).send("Error fetching remote stream");
    }
  });

  // Socket.io Signaling for WebRTC
  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.on("join-room", (roomId) => {
      socket.join(roomId);
      console.log(`User ${socket.id} joined room ${roomId}`);
      socket.to(roomId).emit("user-joined", socket.id);
    });

    socket.on("offer", ({ roomId, offer }) => {
      socket.to(roomId).emit("offer", { from: socket.id, offer });
    });

    socket.on("answer", ({ roomId, answer }) => {
      socket.to(roomId).emit("answer", { from: socket.id, answer });
    });

    socket.on("ice-candidate", ({ roomId, candidate }) => {
      socket.to(roomId).emit("ice-candidate", { from: socket.id, candidate });
    });

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        host: '0.0.0.0',
        port: 3000
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    app.use(express.static(path.join(__dirname, "dist")));
    
    // SPA fallback
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Error starting server:", err);
  process.exit(1);
});
