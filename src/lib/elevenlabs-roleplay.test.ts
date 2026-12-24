import { afterEach, describe, expect, it, vi } from "vitest";
import { createProspectScenario, ADVANCED_STORYLINES, ADVANCED_INTRO_REACTIONS, INTERMEDIATE_INTRO_REACTIONS, INTERMEDIATE_PERSONALITIES, ADVANCED_PERSONALITIES } from "./roleplay-scenario.server";
import { prospectAgentConfig, prospectInitiation, prospectModelConfig, prospectVoice, PROSPECT_VOICES, DEFAULT_PROSPECT_VOICE } from "./elevenlabs-roleplay.server";

describe("ElevenLabs prospect roleplay", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
  it("always gives female clients a female voice and male clients a male voice", () => {
    const female = new Set<string>([...PROSPECT_VOICES.female, ...PROSPECT_VOICES.olderFemale]);
    for (let i = 0; i < 300; i++) {
      const sc = createProspectScenario({ difficulty: "beginner" } as never);
      const tts = prospectInitiation(sc).conversation_config_override.tts;
      expect(female.has(tts.voice_id)).toBe(sc.client.gender === "female");
      expect(tts.voice_id).toBe(prospectVoice(sc));
    }
  });
  it("moves former Advanced hostile personas to Intermediate", () => {
    for (let i = 0; i < 50; i++) {
      const sc = createProspectScenario({ difficulty: "intermediate" } as never);
      expect(INTERMEDIATE_INTRO_REACTIONS).toContain(sc.introReaction);
      expect(INTERMEDIATE_PERSONALITIES).toContain(sc.personality);
      expect(sc.advancedDisposition).toBeUndefined();
    }
  });
  it("keeps Beginner moderate without hostile persona pools or hangup dispositions", () => {
    for (let i = 0; i < 50; i++) {
      const sc = createProspectScenario({ difficulty: "beginner" } as never);
      expect(INTERMEDIATE_INTRO_REACTIONS).not.toContain(sc.introReaction);
      expect(ADVANCED_INTRO_REACTIONS).not.toContain(sc.introReaction);
      expect(sc.advancedDisposition).toBeUndefined();
    }
  });
  it("gives new Advanced extreme personas and a private actual-hangup disposition", async () => {
    const { publicProspectClient } = await import("./roleplay-scenario.server");
    const dispositions = new Set<string>();
    for (let i = 0; i < 150; i++) {
      const sc = createProspectScenario({ difficulty: "advanced" } as never);
      expect(ADVANCED_INTRO_REACTIONS).toContain(sc.introReaction);
      expect(ADVANCED_PERSONALITIES).toContain(sc.personality);
      expect(sc.advancedDisposition).toBe(sc.storyline.id);
      if (sc.advancedDisposition) dispositions.add(sc.advancedDisposition);
      expect(publicProspectClient(sc)).not.toHaveProperty("advancedDisposition");
    }
    expect(dispositions.size).toBe(8);
  });
  it("draws a different storyline, objections and twist for every difficulty", () => {
    for (const difficulty of ["beginner", "intermediate", "advanced"] as const) {
      const storylines = new Set<string>();
      const plans = new Set<string>();
      for (let i = 0; i < 200; i++) {
        const sc = createProspectScenario({ difficulty } as never);
        storylines.add(sc.storyline.id);
        plans.add(sc.objectionPlan.join("|"));
        expect(new Set(sc.objectionPlan).size).toBe(sc.objectionPlan.length);
        expect(sc.twist).toBeTruthy();
      }
      expect(storylines.size).toBeGreaterThanOrEqual(6);
      expect(plans.size).toBeGreaterThan(100);
    }
  });
  it("never repeats a storyline the trainee just played", () => {
    for (let i = 0; i < 100; i++) {
      const sc = createProspectScenario({ difficulty: "advanced" } as never, new Date(), { avoidStorylines: ["confused", "scam_wary", "burned_before"] });
      expect(["confused", "scam_wary", "burned_before"]).not.toContain(sc.storyline.id);
    }
  });
  it("makes Advanced the hardest: most objections, guarded throughout and a short fuse", async () => {
    const { getProspectBehaviorInstructions } = await import("./prospect-rules.server");
    const count = (difficulty: "beginner" | "intermediate" | "advanced") => createProspectScenario({ difficulty } as never).objectionPlan.length;
    expect(count("advanced")).toBeGreaterThan(count("intermediate"));
    expect(count("intermediate")).toBeGreaterThan(count("beginner"));
    expect(count("advanced")).toBeGreaterThanOrEqual(10);
    const advanced = getProspectBehaviorInstructions("advanced");
    expect(advanced).toContain("Stay difficult and guarded throughout the call");
    expect(advanced).toContain("Your opening emotion matches your private storyline");
    expect(advanced).toMatch(/You never turn friendly/);
    expect(advanced).toMatch(/handles two objections in a row badly/);
    expect(advanced).not.toMatch(/Your terrible attitude comes from CONFUSION/);
  });
  it("delivers natural opening and single-concern rules for every Advanced storyline", () => {
    for (const storyline of ADVANCED_STORYLINES) {
      const sc = createProspectScenario({ leadType: "veteran", difficulty: "advanced", coverage: "with" } as never, new Date(), { avoidStorylines: ADVANCED_STORYLINES.filter(x => x.id !== storyline.id).map(x => x.id) });
      expect(sc.storyline.id).toBe(storyline.id);
      const prompt = prospectInitiation(sc).conversation_config_override.agent.prompt.prompt;
      expect(prompt).toContain("Let the agent finish identifying themselves and explaining why they called before raising real pushback");
      expect(prompt).toContain("Raise ONE relevant opening concern at a time, then listen to the answer");
      expect(prompt).toContain("If the next reply still does not fix the problem, use end_call");
      expect(prompt).toContain("ADVANCED SOCIAL GATE");
      expect(prompt).not.toContain("promise that isn't true");
      expect(prompt).not.toContain("rejects even clear explanations");
      expect(prompt).not.toContain("every answer becomes another objection");
    }
  });
  it("replaces the burned-before caricature with concerns tied to what was actually discussed", () => {
    const burned = ADVANCED_STORYLINES.find(x => x.id === "burned_before");
    expect(burned).toBeDefined();
    expect(burned?.openingMoves).toContain("After hearing this is about insurance, says they had a bad experience with a previous policy");
    expect(burned?.openingMoves).toContain("When the agent discusses price, asks whether that monthly price can change");
    expect(burned?.signatureObjections).toContain("What happens when the price goes up like before?");
  });
  it("enables provider-native end_call for real hangups", () => {
    expect(prospectModelConfig().built_in_tools.end_call.params.system_tool_type).toBe("end_call");
    expect(prospectAgentConfig().conversation_config.agent.prompt.built_in_tools.end_call.type).toBe("system");
  });
  it("allows 30-minute conversations for new agents", () => {
    expect(prospectAgentConfig().conversation_config.conversation.max_duration_seconds).toBe(1800);
  });
  it("updates existing agents to the same 30-minute limit", async () => {
    vi.stubEnv("ELEVENLABS_API_KEY", "test-key");
    const request = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ agents: [{ agent_id: "existing-agent", name: "Vantage Academy Prospect v1" }] })))
      .mockResolvedValueOnce(new Response("{}"));
    vi.stubGlobal("fetch", request);
    const { ensureProspectAgent } = await import("./elevenlabs-roleplay.server");
    await ensureProspectAgent();
    const update = request.mock.calls[1]?.[1] as RequestInit | undefined;
    if (typeof update?.body !== "string") throw new Error("Existing agent update missing");
    expect(JSON.parse(update.body).conversation_config.conversation.max_duration_seconds).toBe(1800);
    expect(JSON.parse(update.body).conversation_config.agent.prompt.built_in_tools.end_call.params.system_tool_type).toBe("end_call");
  });
  const generated = createProspectScenario({ dayId: "00000000-0000-4000-8000-000000000000", leadType: "veteran", difficulty: "intermediate", coverage: "without" });
  const scenario = { ...generated, firstName: "Robert", age: 59, client: { ...generated.client, firstName: "Robert", age: 59, gender: "male" as const } };
  it("requires authentication for the shared agent", () => { expect(prospectAgentConfig().platform_settings.auth.enable_auth).toBe(true); });
  it("matches American voices to prospect gender and male age", () => {
    expect(PROSPECT_VOICES.male).toContain(prospectVoice(scenario));
    expect(PROSPECT_VOICES.olderMale).toContain(prospectVoice({ ...scenario, age: 71 }));
    expect(PROSPECT_VOICES.female).toContain(prospectVoice({ ...scenario, client: { ...scenario.client, gender: "female" } }));
    expect(PROSPECT_VOICES.olderFemale).toContain(prospectVoice({ ...scenario, age: 72, client: { ...scenario.client, gender: "female" } }));
    expect(prospectAgentConfig().conversation_config.tts.voice_id).toBe(DEFAULT_PROSPECT_VOICE);
  });
  it("injects the stored scenario server-side rather than using client overrides", () => { const init = prospectInitiation(scenario); expect(init.conversation_config_override.agent.prompt.prompt).toContain(JSON.stringify(scenario)); expect(init.conversation_config_override.tts.voice_id).toBe(prospectVoice(scenario)); });
  function deliveredRules() {
    const prompt = prospectInitiation(scenario).conversation_config_override.agent.prompt.prompt;
    const json = prompt.split("\n").find(line => line.startsWith('{"veteranAge":'));
    if (!json) throw new Error("Authoritative customer rules missing from live initiation");
    return JSON.parse(json);
  }
  it("delivers the moderate 2–4 objection budget in the live server prompt", () => {
    expect(deliveredRules().moderateObjections).toEqual({ min: 2, max: 4 });
  });
  it("delivers a usual one and maximum two sensitive objections in the live prompt", () => {
    expect(deliveredRules().sensitiveObjections).toEqual({ usual: 1, max: 2 });
  });
  it("delivers a brief default reply budget without requiring full sentences", () => {
    expect(deliveredRules().replies).toEqual({ defaultMaxWords: 12, maxSentences: 2, maxTokens: 80 });
  });
  it("caps output for both newly created and refreshed existing agents", () => {
    expect(prospectAgentConfig().conversation_config.agent.prompt.max_tokens).toBe(80);
    expect(prospectModelConfig().max_tokens).toBe(80);
  });
});
describe("prospect voice cadence", () => {
  it("keeps every speaking style in a natural, live-safe range", async () => {
    const { SPEAKING_STYLES } = await import("./roleplay-scenario.server");
    for (const s of SPEAKING_STYLES) { expect(s.speed).toBeGreaterThanOrEqual(0.88); expect(s.speed).toBeLessThanOrEqual(1.1); expect(s.stability).toBeGreaterThanOrEqual(0.55); expect(s.stability).toBeLessThanOrEqual(0.7); }
  });
  it("sends the persona's pace and tone with the voice", async () => {
    const { createProspectScenario } = await import("./roleplay-scenario.server");
    const sc = createProspectScenario({ leadType: "veteran", difficulty: "intermediate" } as never);
    const tts = prospectInitiation(sc).conversation_config_override.tts;
    expect(tts.speed).toBe(sc.speakingStyle.speed);
    expect(tts.stability).toBe(sc.speakingStyle.stability);
  });
  it("isolates the selected difficulty rules and raises Advanced resistance above the former level", async () => {
    const { prospectRules, getProspectBehaviorInstructions } = await import("./prospect-rules.server");
    expect(prospectRules.moderateObjections).toEqual({ min: 2, max: 4 });
    expect(prospectRules.intermediateObjections).toEqual({ min: 6, max: 10 });
    expect(prospectRules.advancedObjections).toEqual({ min: 10, max: 16 });
    expect(getProspectBehaviorInstructions("beginner")).not.toContain("INTERMEDIATE GAUNTLET");
    expect(getProspectBehaviorInstructions("intermediate")).toContain("INTERMEDIATE GAUNTLET");
    expect(getProspectBehaviorInstructions("advanced")).not.toContain("never be impossible");
    expect(getProspectBehaviorInstructions("advanced")).not.toContain("INTERMEDIATE GAUNTLET");
  });
  it("keeps the hidden backstory server-side and off the lead sheet", async () => {
    const { publicProspectClient } = await import("./roleplay-scenario.server");
    const s = createProspectScenario({ dayId: "00000000-0000-4000-8000-000000000000", leadType: "veteran", difficulty: "advanced", coverage: "with" });
    expect(s.backstory.career).toBeTruthy();
    expect(JSON.stringify(publicProspectClient(s))).not.toContain(s.backstory.career);
  });
});
