import { readFileSync } from "node:fs";
import { join } from "node:path";

const legacyHtml = readFileSync(
  join(process.cwd(), "public", "index.html"),
  "utf8"
);
const legacyBody = legacyHtml.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1];

if (typeof legacyBody !== "string" || legacyBody.length === 0) {
  throw new Error("LEGACY_HOME_DOCUMENT_INVALID");
}

export const dynamic = "force-dynamic";

export default function HomePage() {
  return <div dangerouslySetInnerHTML={{ __html: legacyBody as string }} />;
}
