import { postgresSslConfig } from "../lib/waitlist.js";

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

assert(
  postgresSslConfig("postgres://user:pass@dpg-abc123-a/signoff") === undefined,
  "internal Render URL should not require TLS"
);
assert(
  postgresSslConfig(
    "postgres://user:pass@dpg-abc123-a.oregon-postgres.render.com/signoff"
  )?.rejectUnauthorized === false,
  "external Render URL should enable TLS"
);
assert(
  postgresSslConfig("postgres://user:pass@localhost:5432/signoff?sslmode=require")
    ?.rejectUnauthorized === false,
  "sslmode=require should enable TLS"
);
assert(
  postgresSslConfig("postgres://user:pass@127.0.0.1:5432/signoff") === undefined,
  "local Postgres should not force TLS"
);

console.log("waitlist-store-check ok");
