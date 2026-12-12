import express, { type Express } from "express";
import path from "path";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { authMiddleware } from "./middlewares/authMiddleware";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
// The website and the API are served from one address
const webDir = path.resolve(process.cwd(), "artifacts/student-hub/dist/public");

// Proves to Android that the APK belongs to this site
app.get("/.well-known/assetlinks.json", (_req, res) => {
  res.type("application/json").send(process.env.ANDROID_ASSETLINKS ?? "[]");
});
app.use(express.static(webDir));
app.use(cookieParser());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(authMiddleware);

app.use("/api", router);

app.use((req, res, next) => {
  if (req.method !== "GET" || req.path.startsWith("/api")) {
    next();
    return;
  }
  res.sendFile(path.join(webDir, "index.html"));
});

export default app;
