import "reflect-metadata";
import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import { AppDataSource } from "./data-source";
import authRoutes from "./routes/auth";
import enterpriseRoutes from "./routes/enterprise";
import serviceItemRoutes from "./routes/serviceItems";
import applicationRoutes from "./routes/applications";
import statsRoutes from "./routes/stats";
import { runSeed } from "./seed";
import { User } from "./entities/User";

const PORT = process.env.PORT || 3001;
const dataDir = path.join(__dirname, "../data");

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/enterprise", enterpriseRoutes);
app.use("/api/service-items", serviceItemRoutes);
app.use("/api/applications", applicationRoutes);
app.use("/api/stats", statsRoutes);

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "丽水经开区经心办政企服务平台" });
});

AppDataSource.initialize()
  .then(async () => {
    console.log("Database connected");
    const userRepo = AppDataSource.getRepository(User);
    const userCount = await userRepo.count();
    if (userCount === 0) {
      console.log("Empty database detected, running seed...");
      await runSeed(true);
    }
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log(`API: http://localhost:${PORT}/api`);
    });
  })
  .catch((error) => {
    console.error("Database connection failed:", error);
    process.exit(1);
  });
