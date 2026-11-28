import { describe, expect, it } from "vitest";
import { createProspectScenario } from "./roleplay-scenario.server";
import { prospectAgentConfig, prospectInitiation, prospectVoice } from "./elevenlabs-roleplay.server";

describe("ElevenLabs prospect roleplay", () => {
  const scenario = { ...createProspectScenario({ dayId: "00000000-0000-4000-8000-000000000000", leadType: "veteran", difficulty: "intermediate", coverage: "without" }), firstName: "Robert" };
  it("requires authentication for the shared agent", () => { expect(prospectAgentConfig().platform_settings.auth.enable_auth).toBe(true); });
  it("uses ElevenLabs George and Matilda for randomized prospects", () => { expect(prospectVoice(scenario)).toBe("JBFqnCBsd6RMkjVDRZzb"); expect(prospectVoice({ ...scenario, firstName: "Linda" })).toBe("XrExE9yKIg1WjnnlVkGX"); });
  it("injects the stored scenario server-side rather than using client overrides", () => { const init = prospectInitiation(scenario); expect(init.conversation_config_override.agent.prompt.prompt).toContain(JSON.stringify(scenario)); expect(init.conversation_config_override.tts.voice_id).toBe("JBFqnCBsd6RMkjVDRZzb"); });
});