import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const dynamic = "force-static";

export default async function HomePage() {
  const legacyHtml = await readFile(
    join(process.cwd(), "public", "index.html"),
    "utf8"
  );
  const body = legacyHtml.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1];

  if (!body) {
    throw new Error("LEGACY_HOME_DOCUMENT_INVALID");
  }

  return <div dangerouslySetInnerHTML={{ __html: body }} />;
}
