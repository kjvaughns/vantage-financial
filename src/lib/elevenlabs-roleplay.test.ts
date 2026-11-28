import { describe, expect, it } from "vitest";
import { createProspectScenario } from "./roleplay-scenario.server";
import { prospectAgentConfig, prospectInitiation, prospectVoice } from "./elevenlabs-roleplay.server";

describe("ElevenLabs prospect roleplay", () => {
  const generated = createProspectScenario({ dayId: "00000000-0000-4000-8000-000000000000", leadType: "veteran", difficulty: "intermediate", coverage: "without" });
  const scenario = { ...generated, firstName: "Robert", age: 59, client: { ...generated.client, firstName: "Robert", age: 59, gender: "male" as const } };
  it("requires authentication for the shared agent", () => { expect(prospectAgentConfig().platform_settings.auth.enable_auth).toBe(true); });
  it("matches American voices to prospect gender and male age", () => {
    expect(prospectVoice(scenario)).toBe("CwhRBWXzGAHq8TQ4Fs17");
    expect(prospectVoice({ ...scenario, age: 71 })).toBe("pqHfZKP75CvOlQylNhV4");
    expect(prospectVoice({ ...scenario, client: { ...scenario.client, gender: "female" } })).toBe("XrExE9yKIg1WjnnlVkGX");
    expect(prospectAgentConfig().conversation_config.tts.voice_id).toBe("CwhRBWXzGAHq8TQ4Fs17");
  });
  it("injects the stored scenario server-side rather than using client overrides", () => { const init = prospectInitiation(scenario); expect(init.conversation_config_override.agent.prompt.prompt).toContain(JSON.stringify(scenario)); expect(init.conversation_config_override.tts.voice_id).toBe("CwhRBWXzGAHq8TQ4Fs17"); });
});