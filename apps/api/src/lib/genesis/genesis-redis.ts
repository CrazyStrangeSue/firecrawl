import { createClient } from "redis";
import { logger } from "../logger";

export interface GenesisSession {
  id: string;
  teamId: string;
  status: "processing" | "completed" | "failed";
  query: string;
  currentPhase: number;
  currentIteration: number;
  maxIterations: number;
  convergenceThreshold: number;
  discussionHistory: any[];
  activities: any[];
  expertVotes: any[][];
  convergenceScore: number;
  finalPlan: string | null;
  confidenceScore: number | null;
  createdAt: number;
  error?: string;
}

const redisOptions = (keyPrefix: string) => {
  return {
    url: process.env.REDIS_URL || "redis://localhost:6379",
    socket: {
      keepAlive: 300,
    },
    disableOfflineQueue: true,
    keyPrefix,
  };
};

let genesisRedis: ReturnType<typeof createClient> | null = null;

function getGenesisRedis() {
  if (!genesisRedis) {
    genesisRedis = createClient(redisOptions("genesis:"));
    genesisRedis.on("error", (err) => {
      logger.error("Genesis Redis error", { error: err });
    });
  }
  return genesisRedis;
}

export const genesisPrefix = "genesis:";

export async function connectGenesisRedis() {
  const client = getGenesisRedis();
  try {
    if (!client.isOpen) {
      await client.connect();
      logger.info("Genesis Redis connected");
    }
  } catch (error) {
    logger.error("Failed to connect Genesis Redis", { error });
  }
}

export async function saveGenesis(
  id: string,
  data: Omit<GenesisSession, "id">
): Promise<void> {
  const client = getGenesisRedis();
  try {
    await client.set(`${genesisPrefix}${id}`, JSON.stringify({ id, ...data }));
  } catch (error) {
    logger.error("Failed to save Genesis session", { id, error });
  }
}

export async function getGenesis(id: string): Promise<GenesisSession | null> {
  const client = getGenesisRedis();
  try {
    const data = await client.get(`${genesisPrefix}${id}`);
    if (!data) return null;
    return JSON.parse(data) as GenesisSession;
  } catch (error) {
    logger.error("Failed to get Genesis session", { id, error });
    return null;
  }
}

export async function updateGenesis(
  id: string,
  updates: Partial<Omit<GenesisSession, "id">>
): Promise<void> {
  const client = getGenesisRedis();
  try {
    const existing = await getGenesis(id);
    if (!existing) throw new Error(`Genesis session ${id} not found`);

    const updated = { ...existing, ...updates };
    await client.set(`${genesisPrefix}${id}`, JSON.stringify(updated));
  } catch (error) {
    logger.error("Failed to update Genesis session", { id, error });
  }
}

export async function deleteGenesis(id: string): Promise<void> {
  const client = getGenesisRedis();
  try {
    await client.del(`${genesisPrefix}${id}`);
  } catch (error) {
    logger.error("Failed to delete Genesis session", { id, error });
  }
}