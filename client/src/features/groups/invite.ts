import { useLocation } from "react-router-dom";

// Keep the token out of request URLs, referrers and persistent storage.
export function useInviteHash() {
  const { hash } = useLocation();
  return /^#invite=[a-f0-9]{64}$/.test(hash) ? hash : "";
}
