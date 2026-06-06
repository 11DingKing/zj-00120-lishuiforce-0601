import "reflect-metadata";
import { DataSource } from "typeorm";
import { User } from "../src/entities/User";
import { Enterprise } from "../src/entities/Enterprise";
import { ServiceItem } from "../src/entities/ServiceItem";
import { Application } from "../src/entities/Application";
import { ApplicationLog } from "../src/entities/ApplicationLog";
import { Evaluation } from "../src/entities/Evaluation";
import { CountersignRecord } from "../src/entities/CountersignRecord";

export const AppDataSource = new DataSource({
  type: "sqlite",
  database: ":memory:",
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

export const TestDataSource = AppDataSource;
