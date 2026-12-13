import "server-only";

import { MongoClient } from "mongodb";
import { listAllUsers } from "@/lib/firebase";
import { buildPortal, type CloudTotals, type PortalStats, type ResearchSample } from "@/lib/cohort";

const globalMongo = globalThis as unknown as { femoraMongo?: Promise<MongoClient> };

function client() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) return null;
  globalMongo.femoraMongo ??= new MongoClient(uri, { serverSelectionTimeoutMS: 8000, connectTimeoutMS: 8000 }).connect();
  return globalMongo.femoraMongo;
}

async function cloudAndSamples(): Promise<{ cloud: CloudTotals; samples: ResearchSample[] }> {
  const empty: CloudTotals = {
    configured: false,
    error: null,
    backups: 0,
    backupBytes: 0,
    research: 0,
    improveOn: 0,
    backupOn: 0,
    audit: [],
  };
  const connecting = client();
  if (!connecting) return { cloud: empty, samples: [] };
  try {
    const db = (await connecting).db(process.env.MONGODB_DB?.trim() || "femora");
    const [backups, research, improveOn, backupOn, bytes, audit, docs] = await Promise.all([
      db.collection("health_records").countDocuments(),
      db.collection("research_samples").countDocuments(),
      db.collection("users").countDocuments({ improveAi: true }),
      db.collection("users").countDocuments({ backup: true }),
      db.collection("health_records").aggregate([{ $group: { _id: null, n: { $sum: "$bytes" } } }]).toArray(),
      db.collection("audit_log").aggregate([{ $group: { _id: "$action", n: { $sum: 1 } } }, { $sort: { n: -1 } }, { $limit: 8 }]).toArray(),
      db.collection("research_samples").find({}, { projection: { sample: 1, _id: 0 } }).limit(5000).toArray(),
    ]);
    return {
      cloud: {
        configured: true,
        error: null,
        backups,
        backupBytes: Number(bytes[0]?.n ?? 0),
        research,
        improveOn,
        backupOn,
        audit: audit.map((row) => ({ label: String(row._id ?? "unknown").replaceAll("_", " "), value: Number(row.n) })),
      },
      samples: docs.map((d) => (d.sample ?? {}) as ResearchSample),
    };
  } catch (e) {
    return { cloud: { ...empty, configured: true, error: e instanceof Error ? e.message : "The database did not answer." }, samples: [] };
  }
}

export async function loadPortal(): Promise<PortalStats> {
  const [users, stored] = await Promise.all([listAllUsers(), cloudAndSamples()]);
  return buildPortal(
    users.map((u) => ({
      provider: u.provider,
      disabled: u.disabled,
      createdAt: u.createdAt,
      lastSignIn: u.lastSignIn,
      lastActive: u.lastActive,
    })),
    stored.samples,
    stored.cloud,
  );
}
