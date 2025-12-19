const http = require("http");

const port = process.env.PORT || 5000;
const host = process.env.HOST || "127.0.0.1";
const path = process.env.HEALTH_PATH || "/ready";

const opts = { host, port, path, timeout: 2000 };

const req = http.request(opts, (res) => {
  if (res.statusCode === 200) {
    console.log("OK");
    process.exit(0);
  } else {
    console.error("NOT OK", res.statusCode);
    process.exit(1);
  }
});

req.on("error", (err) => {
  console.error("ERROR", err.message);
  process.exit(2);
});

req.end();
