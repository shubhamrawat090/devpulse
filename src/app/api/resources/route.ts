import { captureRequest } from "../../../server/capture-http";

function handle(request: Request) {
  return captureRequest(request, "RESOURCE");
}

export { handle as GET, handle as POST };
