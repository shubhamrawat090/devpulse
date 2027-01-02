import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from "cloudflare:workers";

type Input = { failures: number };
export type Env = { SPIKE: Workflow<Input> };

// Bounded experiment settings. Change only between fresh simulator runs.
const policy = {
  retries: { limit: 2, delay: "1 second", backoff: "constant" },
  timeout: "5 seconds",
} as const;

export class SyntheticWorkflow extends WorkflowEntrypoint<Env, Input> {
  static readonly retryLimit = policy.retries.limit;

  async run(event: WorkflowEvent<Input>, step: WorkflowStep) {
    const seed = await step.do("prepare synthetic value", policy, async () => ({
      mark: crypto.randomUUID(), value: 20, preparedAt: Date.now(),
    }));
    await step.sleep("pause between steps", "2 seconds");
    return step.do("finish synthetic value", policy, async ({ attempt }) => {
      if (attempt <= event.payload.failures) throw new Error("Synthetic retry");
      return { mark: seed.mark, value: seed.value * 2, attempt, elapsedMs: Date.now() - seed.preparedAt };
    });
  }
}

// The CLI triggers the named Workflow directly. Never expose an HTTP control plane.
export default {
  fetch() {
    return new Response(null, { status: 404 });
  },
} satisfies ExportedHandler<Env>;
