import { handleError, ok } from "@/lib/api";
import { getTaxonomy } from "@/lib/taxonomy";

export async function GET() {
  try {
    const taxonomy = await getTaxonomy();
    return ok(taxonomy);
  } catch (error) {
    return handleError(error);
  }
}
