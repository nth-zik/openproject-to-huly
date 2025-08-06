import * as dotenv from "dotenv";
import * as path from "path";
import { Config } from "../types";

// Load environment variables
dotenv.config({ path: path.join(__dirname, "../../.env") });

const config: Config = {
  openproject: {
    url: process.env.OPENPROJECT_URL || "https://project.pmsolution.tech/",
    apiKey: process.env.OPENPROJECT_API_KEY || "",
    username: process.env.OPENPROJECT_USERNAME || "",
  },
  huly: {
    url: process.env.HULY_URL || "https://task.pmsolution.tech/",
    email: process.env.HULY_EMAIL || "",
    password: process.env.HULY_PASSWORD || "",
    workspace: process.env.HULY_WORKSPACE || "ws1",
  },
  app: {
    logLevel: process.env.LOG_LEVEL || "info",
    batchSize: parseInt(process.env.BATCH_SIZE || "50"),
    delayBetweenRequests: parseInt(
      process.env.DELAY_BETWEEN_REQUESTS || "1000"
    ),
  },
};

// Validate required configuration
const validateConfig = (): void => {
  const required = [
    "openproject.apiKey",
    "openproject.username",
    "huly.url",
    "huly.email",
    "huly.password",
  ];

  const missing = required.filter((key) => {
    const keys = key.split(".");
    let value: any = config;
    for (const k of keys) {
      value = value[k];
    }
    return !value;
  });

  if (missing.length > 0) {
    throw new Error(`Missing required configuration: ${missing.join(", ")}`);
  }
};

export { config, validateConfig };
