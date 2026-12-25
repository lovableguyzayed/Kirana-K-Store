import { getAppConfig } from "@workspace/api-client-react";
import { useEffect, useState } from "react";

/** Where to write for help. Null while loading, offline, or if not set up. */
export function useSupportEmail(): string | null {
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getAppConfig()
      .then((config) => {
        if (!cancelled) setEmail(config.supportEmail ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return email;
}
