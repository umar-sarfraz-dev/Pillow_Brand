export function isLocalPillowMongoUri(value: string) {
  try {
    const uri = new URL(value);
    return (
      uri.protocol === "mongodb:" &&
      uri.hostname === "127.0.0.1" &&
      uri.port === "27017" &&
      uri.pathname === "/pillow"
    );
  } catch {
    return false;
  }
}
