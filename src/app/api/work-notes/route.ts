import { captureRequest } from "../../../server/capture-http";

function handle(request: Request) {
  return captureRequest(request, "NOTE");
}

export { handle as GET, handle as POST };
