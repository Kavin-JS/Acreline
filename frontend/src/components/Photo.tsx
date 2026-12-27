import { ReactNode, useState } from "react";

/** Shows /photos/<name>.jpg when the owner has added it, otherwise the illustration passed as the fallback. */
export function Photo({ name, alt, fallback, className = "" }: { name: string; alt: string; fallback: ReactNode; className?: string }) {
  const [ok, setOk] = useState(true);
  if (!ok) return <>{fallback}</>;
  return <img src={`/photos/${name}.jpg`} alt={alt} loading="lazy" className={className} onError={() => setOk(false)} />;
}
