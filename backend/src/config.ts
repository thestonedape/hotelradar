export const taskQueue = "hotelradar";
export const namespace = process.env.TEMPORAL_NAMESPACE ?? "default";
export const connectionOptions = {
  address: process.env.TEMPORAL_ADDRESS ?? "localhost:7233",
  ...(process.env.TEMPORAL_API_KEY
    ? { tls: true, apiKey: process.env.TEMPORAL_API_KEY }
    : {}),
};
