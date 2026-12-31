import { captureRequest } from "../../../../../server/capture-http";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return captureRequest(request, "STATUS", (await context.params).id);
}
