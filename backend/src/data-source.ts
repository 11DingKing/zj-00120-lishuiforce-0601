import "reflect-metadata";
import { DataSource } from "typeorm";
import { User } from "./entities/User";
import { Enterprise } from "./entities/Enterprise";
import { ServiceItem } from "./entities/ServiceItem";
import { Application } from "./entities/Application";
import { ApplicationLog } from "./entities/ApplicationLog";
import { Evaluation } from "./entities/Evaluation";
import { CountersignRecord } from "./entities/CountersignRecord";
import path from "path";

export const AppDataSource = new DataSource({
  type: "sqlite",
  database: path.join(__dirname, "../data/app.db"),
  synchronize: true,
  logging: false,
  entities: [
    User,
    Enterprise,
    ServiceItem,
    Application,
    ApplicationLog,
    Evaluation,
    CountersignRecord,
  ],
  migrations: [],
  subscribers: [],
});
