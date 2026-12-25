import { useState, useEffect, useRef } from "react";
import ToolShell from "./ToolShell.jsx";
import SignInModal from "./SignInModal.jsx";
import {
  LEVELS, SIGNIN_THEME, displayName, StepHead, TextField, ToggleGroup, CarriedPanel, Reading, SharpenPanel,
  OutputBox, NextOnRecord, AddedNote, ResultBar, LastFree, UpgradeModal, Drawer, DrawerItem, HowItWorks, ToolFoot,
} from "./ToolParts.jsx";

// PDF file names: tool, person, then what the work is about, so a saved file says what it is.
const pdfName = (...parts) => parts
  .map(s => String(s || "").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60).trim())
  .filter(Boolean).join(" - ") + ".pdf";

import {
  createSuiteClient,
  personIdFromUrl,
  loadPerson,
  loadManagerName,
  hasSuiteAccess,
  saveToolSession,
  sourceSessionIdFromUrl,
  loadSession,
  parseSharpened,
  findPersonByName,
  createPerson,
  personRecordUrl,
  splitName,
  openNextTool,
  clearChainFromUrl,
  carriedFrom,
  fromLine,
} from "./mi-session.js";

const supabase = createSuiteClient({
  url: "https://fdiitxhgfytvlbtokbok.supabase.co",
  anonKey: "sb_publishable_JQMFDaTz5g-2ZlitosUTeA_C9B48-Lc",
});

// These colours are saved with each challenge zone. The page itself is styled by class in tool.css.
const COLORS = {
  navy: "#1b2a4a",        // ink: headlines, primary buttons
  navyMid: "#2a3d63",     // ink-2: body copy
  slate: "#5d6b7f",
  slateLight: "#f6f8fb",  // canvas
  border: "#e2e7ee",      // rule
  text: "#1b2a4a",
  muted: "#5d6b7f",
  white: "#ffffff",
  amber: "#8a5300",       // warn
  amberLight: "#fff3e0",
  red: "#b3261e",         // danger
  green: "#1e6b45",
  greenLight: "#e8f4ec",
  blue: "#2a3d63",
  blueLight: "#eef2f6",
  teal: "#0e7c7b",        // accent
  tealLight: "#e9f3f3",   // accent-soft; text on it is ink
  canvas: "#f6f8fb",
  sunk: "#eef2f6",
};

// ─── Challenge / Support Zone ────────────────────────────────────────────────

function getChallengeZone(skillLevel, confidenceLevel) {
  const highSkill = skillLevel === "High";
  const medSkill = skillLevel === "Medium";
  const highConf = confidenceLevel === "High";
  const medConf = confidenceLevel === "Medium";
  const lowConf = confidenceLevel === "Low";
  const lowSkill = skillLevel === "Low";

  if (highSkill && highConf) return {
    zone: "Growth Zone",
    color: COLORS.green, colorLight: COLORS.greenLight, icon: "🚀",
    summary: "High capability, high confidence. This person is ready to be stretched and will thrive with the right challenge. Your coaching here is about unlocking potential, not building basics.",
    managerGuidance: "Set high expectations and give genuine autonomy. Ask questions that push their thinking rather than directing. Your role is to challenge assumptions and help them see further than they currently do.",
    supportLevel: "High challenge, lighter touch support. Monthly coaching rhythm."
  };
  if (highSkill && medConf) return {
    zone: "Growth Zone",
    color: COLORS.green, colorLight: COLORS.greenLight, icon: "✅",
    summary: "Strong capability but not fully confident in it. Your coaching should surface the evidence of their competence and help them trust what they already know.",
    managerGuidance: "Focus on building confidence through evidence. Remind them of past successes. Ask them what they would advise someone else in this situation: they usually know the answer.",
    supportLevel: "Moderate support. Regular check-ins focused on reinforcing capability."
  };
  if (medSkill && medConf) return {
    zone: "Growth Zone",
    color: COLORS.green, colorLight: COLORS.greenLight, icon: "📈",
    summary: "Building capability with reasonable confidence. Good coaching territory: they are open to learning and have enough confidence to engage honestly with development areas.",
    managerGuidance: "Balance challenge with support. Introduce stretch gradually. Use the GROW sequence carefully: ensure they leave each conversation with clarity and commitment, not just a list of things to improve.",
    supportLevel: "Regular structured support. Fortnightly coaching conversations."
  };
  if (lowSkill && highConf) return {
    zone: "Danger Zone",
    color: COLORS.red, colorLight: "#FEF2F2", icon: "⚠️",
    summary: "High confidence masking genuine skill gaps is one of the most delicate coaching situations. They may not fully see the gap, or may be defensive about it. Handle with care.",
    managerGuidance: "Do not let confidence do the work of competence. Create space for honest reflection without deflating them. Use reality-checking questions carefully. Agree specific, measurable development steps.",
    supportLevel: "Intensive coaching. Weekly sessions with clear milestones and agreed measures of progress."
  };
  if (lowSkill && lowConf) return {
    zone: "Danger Zone",
    color: COLORS.red, colorLight: "#FEF2F2", icon: "⚠️",
    summary: "Low skill and low confidence together require careful, structured support. This person needs both practical capability-building and consistent encouragement: in that order.",
    managerGuidance: "Start with small, achievable wins. Build confidence through success before raising the bar. Coaching questions need to be carefully chosen: open-ended questions can feel overwhelming at this stage. Be more directive than usual.",
    supportLevel: "Intensive support. Weekly sessions, very clear actions, short feedback loops."
  };
  if (lowSkill && medConf) return {
    zone: "Moderate Challenge",
    color: COLORS.amber, colorLight: COLORS.amberLight, icon: "📊",
    summary: "Developing skill with reasonable confidence. Good foundation for coaching: they are willing but need structured support to build the right capabilities.",
    managerGuidance: "Focus on one development area at a time. Use GROW to build clear action plans. Celebrate progress visibly: it reinforces the link between effort and improvement.",
    supportLevel: "Regular support. Weekly or fortnightly coaching with structured action review."
  };
  if (highSkill && lowConf) return {
    zone: "Coasting",
    color: COLORS.amber, colorLight: COLORS.amberLight, icon: "😐",
    summary: "High skill, low confidence: often the most frustrating combination for a manager to witness. This person is capable of far more than they are doing. The blocker is internal.",
    managerGuidance: "The coaching here is entirely confidence-focused. Surface evidence of their competence. Ask them what they notice about their own performance. Avoid over-praising, instead, help them develop their own accurate self-assessment.",
    supportLevel: "Focused support. Regular coaching conversations centred on confidence and self-belief."
  };
  return {
    zone: "Moderate Challenge",
    color: COLORS.amber, colorLight: COLORS.amberLight, icon: "📊",
    summary: "A mixed profile: some capability, some confidence. The right coaching approach depends on which factor is the limiting one. Explore both before settling on an approach.",
    managerGuidance: "Start by establishing which factor (skill or confidence) is the main limiter right now. Then direct your coaching questions accordingly.",
    supportLevel: "Regular structured support. Fortnightly coaching conversations."
  };
}

// ─── Cadence ─────────────────────────────────────────────────────────────────

function getCadenceGuidance(skillLevel, confidenceLevel, coachingGoal) {
  const lowSkill = skillLevel === "Low";
  const highSkill = skillLevel === "High";
  const lowConf = confidenceLevel === "Low";
  const highConf = confidenceLevel === "High";

  if (lowSkill || lowConf) return {
    frequency: "Weekly coaching sessions",
    format: "Structured 30-minute conversation with agreed actions and written follow-up",
    rationale: "Developing skill or confidence requires consistent contact. Weekly sessions catch problems early and ensure momentum is maintained between conversations.",
    managerNote: "Book weekly 30-minute sessions. Come prepared with 2–3 coaching questions focused on progress, blockers, and next steps. Keep a brief written record of what was agreed.",
    delegateeNote: "I would like us to meet weekly while you are working through this: 30 minutes, with a brief update from you beforehand covering what progress you have made and what you would like to think through together."
  };
  if (highSkill && highConf) return {
    frequency: "Monthly coaching conversation",
    format: "60-minute development conversation with written reflection beforehand",
    rationale: "A highly capable, confident person does not need close coaching oversight. Monthly gives space for genuine reflection and keeps the development relationship alive without becoming management.",
    managerNote: "Monthly sessions: 60 minutes, with a written reflection from them in advance. Focus on bigger questions: what are they learning, where are they heading, what would they want to be doing differently in twelve months?",
    delegateeNote: "I would like a monthly development conversation. I will ask you to send a brief written reflection beforehand so we can use the time well."
  };
  if (coachingGoal === "reflection") return {
    frequency: "Single structured debrief session",
    format: "60-minute post-event coaching conversation",
    rationale: "Reflective coaching after a significant event requires depth rather than frequency. One well-structured session with the right questions produces more learning than several brief check-ins.",
    managerNote: "Book a 60-minute session within a week of the event. Come with GROW questions prepared. The goal is insight and commitment, not evaluation.",
    delegateeNote: "I would like to set aside 60 minutes to think through what happened together. The conversation is there to help you draw out the learning."
  };
  return {
    frequency: "Fortnightly coaching check-in",
    format: "30-minute structured conversation with brief written update beforehand",
    rationale: "Fortnightly contact maintains momentum and gives enough space between sessions for real progress to occur. It is close enough to catch problems early without feeling like surveillance.",
    managerNote: "Fortnightly 30-minute sessions. Ask for a brief written update beforehand: what progress, what blockers, what they want to think through. Use the session to coach, not to report.",
    delegateeNote: "I would like a brief update from you a day before each fortnightly session: what progress you have made, what is getting in the way, and what you would like to work through together."
  };
}

// ─── ICS download ────────────────────────────────────────────────────────────

function generateICS({ coachingTopic, personName, managerName, cadence }) {
  const freq = cadence.frequency.toLowerCase();
  let rrule = "RRULE:FREQ=MONTHLY";
  if (freq.includes("weekly")) rrule = "RRULE:FREQ=WEEKLY";
  else if (freq.includes("fortnightly")) rrule = "RRULE:FREQ=WEEKLY;INTERVAL=2";
  const now = new Date(), start = new Date(now);
  start.setDate(now.getDate() + 7);
  const day = start.getDay();
  if (day === 0) start.setDate(start.getDate() + 1);
  if (day === 6) start.setDate(start.getDate() + 2);
  start.setHours(9, 0, 0, 0);
  const end = new Date(start.getTime() + 30 * 60000);
  const pad = (n) => String(n).padStart(2, "0");
  const fmt = (d) => `${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const lines = [
    "BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//The Message Business//CoachIgnite//EN",
    "CALSCALE:GREGORIAN","METHOD:PUBLISH","BEGIN:VEVENT",
    `UID:coachignite-${Date.now()}@themessagebusiness.com`,
    `SUMMARY:Coaching: ${coachingTopic}, ${personName}`,
    `DTSTART:${fmt(start)}`,`DTEND:${fmt(end)}`,
    `DESCRIPTION:${cadence.managerNote.replace(/\n/g,"\\n")}`,
    `ORGANIZER;CN=${managerName}:mailto:organizer@coachignite.app`,
    rrule,"STATUS:CONFIRMED","BEGIN:VALARM","TRIGGER:-PT15M","ACTION:DISPLAY",
    "DESCRIPTION:Reminder","END:VALARM","END:VEVENT","END:VCALENDAR"
  ].join("\r\n");
  const blob = new Blob([lines], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `coachignite-${personName.replace(/\s+/g,"-").toLowerCase()}.ics`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ─── Local storage ────────────────────────────────────────────────────────────

function getUsageCount() { try { return parseInt(localStorage.getItem("ci_usage") || "0"); } catch { return 0; } }
function incrementUsage() { try { localStorage.setItem("ci_usage", String(getUsageCount() + 1)); } catch {} }
function getSavedSessions() { try { return JSON.parse(localStorage.getItem("ci_saved") || "[]"); } catch { return []; } }
function saveLocalSession(data) {
  try {
    const s = getSavedSessions();
    s.unshift({ ...data, id: Date.now(), date: new Date().toLocaleDateString("en-GB") });
    localStorage.setItem("ci_saved", JSON.stringify(s.slice(0, 20)));
  } catch {}
}

const FREE_LIMIT = 3;

function HistoryPanel({ items, onClose }) {
  return (
    <Drawer title="Session history" onClose={onClose}>
      {items.length === 0 ? <p className="mi-text">No saved sessions yet.</p> : items.map(item => (
        <DrawerItem key={item.id} title={item.coachingTopic || "Untitled session"} date={item.date || ""} line={`${item.managerName} coaching ${item.personName}`}>
          {item.coachingGoal && <span className="mi-tag">{item.coachingGoal}</span>}
        </DrawerItem>
      ))}
    </Drawer>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────

export default function CoachIgnite() {
  const [form, setForm] = useState({
    managerName: "", personName: "", personRole: "",
    coachingTopic: "", context: "", coachingGoal: "",
    skillLevel: "", confidenceLevel: "",
    saveLocally: false,
  });
  const [result, setResult] = useState(null);
  const [person, setPerson] = useState(null);
  const [saveState, setSaveState] = useState("idle");
  // The saved session, kept so the hand-over never saves twice.
  const [savedSession, setSavedSession] = useState(null);
  const [handOverState, setHandOverState] = useState("idle");
  // What the last tool handed over, shown exactly as the manager wrote it.
  const [carried, setCarried] = useState(null);
  const [carryError, setCarryError] = useState("");
  // Started in the tool rather than from the app: is this person already on the team?
  const [teamMatch, setTeamMatch] = useState(null);
  const [addedPerson, setAddedPerson] = useState(null);
  const [fromSession, setFromSession] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [upgradeTrigger, setUpgradeTrigger] = useState("manual");
  const [showHistory, setShowHistory] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [usageCount, setUsageCount] = useState(getUsageCount());
  const [history, setHistory] = useState(getSavedSessions());
  // Access has one source: the signed-in account's subscription, read below.
  const [isPro, setIsPro] = useState(false);
  const [user, setUser] = useState(null);
  const [topicCheck, setTopicCheck] = useState(null);
  const [sharpenedTopic, setSharpenedTopic] = useState("");
  const [topicAccepted, setTopicAccepted] = useState(false);
  const [challengeZone, setChallengeZone] = useState(null);
  const [cadence, setCadence] = useState(null);
  const resultsRef = useRef(null);
  const f = (k) => (v) => setForm(p => ({ ...p, [k]: v }));

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => { if (session?.user) setUser(session.user); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      if (session?.user) setUser(session.user); else setUser(null);
    });
    return () => subscription.unsubscribe();
  }, []);

  // The manager's name comes from their account. Keyed on the id, so it fills once and never
  // comes back over a name the manager has cleared or changed.
  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    loadManagerName(supabase, user.id).then(name => {
      if (!cancelled && name) setForm(prev => ({ ...prev, managerName: prev.managerName || name }));
    });
    return () => { cancelled = true; };
  }, [user?.id]);

  // The suite. Who is signed in, do they have access, and which person are
  // they working on. Entitlement is one call now, replacing the local flag.
  useEffect(() => {
    if (!user) { setPerson(null); setIsPro(false); return; }
    let cancelled = false;

    (async () => {
      const paid = await hasSuiteAccess(supabase);
      if (!cancelled && paid) setIsPro(true);

      // A session handed across from another tool. Feedback sends the
      // development point here so the coaching starts from it.
      const from = await loadSession(supabase, sourceSessionIdFromUrl());
      if (!cancelled && !from && sourceSessionIdFromUrl()) {
        setCarryError("The work this came from could not be loaded, so nothing was carried over.");
      }
      if (!cancelled && from) {
        setFromSession(from);
        const c = carriedFrom(from);
        setCarried({ ...c, from });
        // The manager's own notes, not the letter written from them: the letter carries a
        // salutation and a sign-off, and the coaching needs the facts behind it.
        const notes = from.inputs?.inputText || from.inputs?.taskDescription || "";
        const note = notes
          ? `From your ${from.tool === "feedback" ? "feedback" : "earlier"} notes: ${notes.trim()}`
          : (from.outputs?.output || from.outputs?.briefingNote || "");
        setForm(prev => ({
          ...prev,
          context: prev.context || note,
          coachingTopic: prev.coachingTopic || c.subject || "",
        }));
      }

      const p = await loadPerson(supabase, personIdFromUrl());
      if (cancelled || !p) return;
      setPerson(p);

      setForm(prev => ({
        ...prev,
        personName: prev.personName
          || [p.first_name, p.last_name].filter(Boolean).join(" "),
        personRole: prev.personRole || p.role_title || "",
      }));
    })();

    return () => { cancelled = true; };
  }, [user]);

  // Earlier versions kept a Pro flag in the browser. It no longer counts for anything.
  useEffect(() => { try { localStorage.removeItem("ci_pro"); } catch {} }, []);

  useEffect(() => {
    if (form.skillLevel && form.confidenceLevel) {
      setChallengeZone(getChallengeZone(form.skillLevel, form.confidenceLevel));
      setCadence(getCadenceGuidance(form.skillLevel, form.confidenceLevel, form.coachingGoal));
    } else {
      setChallengeZone(null); setCadence(null);
    }
  }, [form.skillLevel, form.confidenceLevel, form.coachingGoal]);

  const validate = () => {
    if (!form.managerName.trim()) return "Manager name is required.";
    if (!form.personName.trim()) return "Person name is required.";
    if (!form.coachingTopic.trim()) return "Coaching topic is required.";
    if (!form.coachingGoal) return "Please select a goal for this conversation.";
    if (!form.skillLevel) return "Please select a skill level.";
    if (!form.confidenceLevel) return "Please select a confidence level.";
    return null;
  };

  const buildCheckPrompt = () =>
    `You are reviewing a manager's coaching topic before they generate a coaching guide.

COACHING TOPIC: ${form.coachingTopic}
CONTEXT: ${form.context || "Not provided"}

Decide whether the topic is specific enough to produce useful coaching questions.

A topic is TOO VAGUE if it describes a general area rather than a specific situation, behaviour, or development need. For example: "communication" is vague. "Struggling to give clear direction to the team in project kick-off meetings" is specific.

A topic is SPECIFIC ENOUGH if it describes a clear situation, behaviour, or development goal with enough context to generate relevant GROW questions.

Respond in EXACTLY this format:
STATUS: [PASS or FAIL]
REASON: [One plain sentence.]
SHARPENED: [If FAIL, rewrite as a specific coaching topic, one sentence at most. If PASS, repeat original unchanged. Write nothing after it.]`;

  const buildPrompt = (topic) => {
    const zone = getChallengeZone(form.skillLevel, form.confidenceLevel);
    const c = getCadenceGuidance(form.skillLevel, form.confidenceLevel, form.coachingGoal);
    return `You are an expert management coach helping a manager prepare for a coaching conversation with a team member. Generate a practical, GROW-structured coaching guide.

INPUTS:
- Manager: ${form.managerName}
- Person being coached: ${form.personName}${form.personRole ? ` (${form.personRole})` : ""}
- Coaching topic: ${topic}
- Additional context: ${form.context || "Not provided"}
- Goal for this conversation: ${form.coachingGoal}
- Skill level: ${form.skillLevel}
- Confidence level: ${form.confidenceLevel}

CHALLENGE / SUPPORT ZONE:
- Zone: ${zone.zone}
- Summary: ${zone.summary}
- Manager guidance: ${zone.managerGuidance}
- Support level: ${zone.supportLevel}

COACHING GOAL DEFINITIONS:
- Awareness: Help the person understand their own strengths, gaps, or blind spots more clearly.
- Commitment: Help the person who knows what to do but isn't doing it to commit to action.
- Reflection: Post-event debrief: extract learning from something that has already happened.

FIXED COACHING PRINCIPLES (always include both in the conversation guide):
1. Give the person advance notice of the topic before the conversation: never ambush with developmental feedback.
2. Ask for their view before sharing yours: good people are usually harder on themselves than you would be.

CADENCE (use exactly):
- Frequency: ${c.frequency}
- Format: ${c.format}
- Rationale: ${c.rationale}
- Manager note: ${c.managerNote}
- Person note: ${c.delegateeNote}

OUTPUT RULES (apply to every section below, without exception):
- Plain text only. No markdown of any kind. No asterisks for bold or emphasis, no ## or ### headings, no hyphen, asterisk, or bullet lists, no backticks. Where you work through the GROW stages, label each one in plain text followed by a colon, exactly like this: "Goal: ..." then "Reality: ..." then "Options: ..." then "Will: ...". Never put asterisks or bold around the GROW labels or any other heading. For lists of questions, write them as a simple numbered list ("1. ... 2. ...") in plain text. End every question with a question mark.
- No exclamation marks anywhere.
- No rallying-cry or cheerleading closings. Do not end on lines like "you've got this", "you'll smash it", or "I believe in you". Close on something concrete: the next step, or when the next conversation will be.
- UK English throughout. Plain, direct, warm. Active voice.
- Do not use em dashes in the output: use a comma, a colon, or a full stop instead. Do not use the words "leverage", "empower", "unlock", "journey", "delve", "robust", "seamless", "inspire", or the phrase "moving forward".
- Write to and about ${form.personName} by first name. Do not feed evaluative ratings back to the reader: never write "your low confidence" or "given your medium skill". Write the implication instead.

YOUR RESPONSE MUST USE EXACTLY THIS FORMAT:

COACHING_APPROACH: [One sentence: the single most important thing for ${form.managerName} to hold in mind going into this conversation.]

CONVERSATION_GUIDE: [A structured coaching guide for ${form.managerName}. Begin with the two fixed principles (advance notice; ask first). Then work through GROW: for each stage, give 3–4 specific, open questions tailored to this topic and this person's profile. After the Will section, include a commitment check: ask them on a scale of 1–10 how committed they are. If the answer is below 7, instruct the manager to go back to Options: something is unresolved. Practical, direct, minimum 450 words.]

DEVELOPMENT_SUMMARY: [A post-session summary written for ${form.personName} to receive after the conversation. Written in ${form.managerName}'s voice. Covers: what was discussed, what was agreed, what ${form.personName} has committed to, and when the next conversation will be. Warm and plain: the warmth comes from being specific and genuine, not from praise or encouragement. This summary is written before the conversation happens, so deliberately leave blank fields for the things that can only be filled in afterwards: write them as plain square brackets, for example [agreed actions], [by when], [next session date]. These blanks are intentional and the manager completes them after the session: do not invent or guess them. Keep the brackets as plain text with no asterisks or formatting. Minimum 200 words.]`;
  };

  const generate = async () => {
    const err = validate();
    if (err) { setError(err); return; }
    if (!isPro && usageCount >= FREE_LIMIT) { setUpgradeTrigger("limit"); setShowUpgrade(true); return; }
    setError("");
    if (!topicAccepted) {
      setLoading(true); setTopicCheck(null);
      try {
        const r = await fetch("/api/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: buildCheckPrompt() }] }) });
        const d = await r.json();
        const text = d.choices?.[0]?.message?.content || "";
        const status = (text.match(/STATUS:\s*(PASS|FAIL)/i)?.[1] || "PASS").toUpperCase();
        const reason = text.match(/REASON:\s*(.+)/i)?.[1]?.trim() || "";
        const sharpened = parseSharpened(text, form.coachingTopic, 250);
        if (status === "PASS") { setSharpenedTopic(form.coachingTopic); setTopicAccepted(true); await runGenerate(form.coachingTopic); }
        else { setTopicCheck({ reason, sharpened }); setSharpenedTopic(sharpened); setLoading(false); }
      } catch { setError("Something went wrong. Please try again."); setLoading(false); }
      return;
    }
    await runGenerate(sharpenedTopic || form.coachingTopic);
  };

  const runGenerate = async (topic) => {
    setLoading(true); setResult(null);
    try {
      const r = await fetch("/api/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: buildPrompt(topic) }] }) });
      const d = await r.json();
      const text = d.choices?.[0]?.message?.content || "";
      const approachMatch = text.match(/COACHING_APPROACH:\s*([\s\S]+?)(?=CONVERSATION_GUIDE:|$)/i);
      const guideMatch = text.match(/CONVERSATION_GUIDE:\s*([\s\S]+?)(?=DEVELOPMENT_SUMMARY:|$)/i);
      const summaryMatch = text.match(/DEVELOPMENT_SUMMARY:\s*([\s\S]+)/i);
      const approach = approachMatch?.[1]?.trim() || "";
      const guide = guideMatch?.[1]?.trim() || text;
      const summary = summaryMatch?.[1]?.trim() || "";
      const parsed = {
        approach, guide, summary,
        coachingTopic: topic,
        managerName: form.managerName,
        personName: form.personName,
        coachingGoal: form.coachingGoal,
        challengeZone: getChallengeZone(form.skillLevel, form.confidenceLevel),
        cadence: getCadenceGuidance(form.skillLevel, form.confidenceLevel, form.coachingGoal),
      };
      setResult(parsed);
      if (!isPro) { incrementUsage(); setUsageCount(getUsageCount()); }
      if (form.saveLocally) { saveLocalSession({ coachingTopic: topic, managerName: form.managerName, personName: form.personName, coachingGoal: form.coachingGoal }); setHistory(getSavedSessions()); }
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    } catch { setError("Something went wrong. Please try again."); }
    finally { setLoading(false); }
  };

  const resetAll = () => { setSaveState("idle"); setSavedSession(null); clearChainFromUrl(); setAddedPerson(null);
    setTopicCheck(null); setSharpenedTopic(""); setTopicAccepted(false);
    setResult(null); window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    if (!result || !user || person) { setTeamMatch(null); return; }
    let cancelled = false;
    findPersonByName(supabase, (result?.personName || form.personName)).then(({ person: match, error: findError }) => {
      if (findError) console.error("findPersonByName failed:", findError.message);
      if (!cancelled) setTeamMatch(match || null);
    });
    return () => { cancelled = true; };
  }, [result, user, person]);

  const saveToPerson = async () => {
    if (!result) return;
    setSaveState("saving");

    // Three cases: sent here from the app with a person; started here with a name that is
    // already on the team; started here with someone new, who is added first.
    let target = person || teamMatch;
    if (!target) {
      const { person: created, error: addError } = await createPerson(supabase, (result?.personName || form.personName));
      if (addError || !created) {
        console.error("createPerson failed:", addError?.message);
        setSaveState("idle");
        setError("That person could not be added to your team, so nothing was saved.");
        return;
      }
      target = created;
      setAddedPerson(created);
    }
    setPerson(target);

    const { data: savedRow, error: saveError } = await saveToolSession(supabase, {
      tool: "coach",
      personId: target.id,
      sourceSessionId: fromSession?.id || null,
      title: result.coachingTopic,
      inputs: form,
      outputs: {
        approach: result.approach,
        guide: result.guide,
        summary: result.summary,
        coachingGoal: result.coachingGoal,
        cadence: result.cadence,
        challengeZone: result.challengeZone,
      },
    });

    if (saveError) {
      setSaveState("idle");
      setError("That could not be saved to the person record.");
      return null;
    }
    setSavedSession(savedRow);
    setSaveState("saved");
    return { session: savedRow, person: target };
  };

  // A new result is a new piece of work until it is saved.
  useEffect(() => { if (!result) { setSavedSession(null); setSaveState("idle"); } }, [result]);

  // The chain. Save first and confirm the id, then open the next tool with it.
  const handOver = async () => {
    if (handOverState !== "idle") return;
    setHandOverState("saving");
    let session = savedSession;
    let target = person || teamMatch;
    if (!session) {
      const saved = await saveToPerson();
      if (!saved || !saved.session?.id) { setHandOverState("idle"); return; }
      session = saved.session;
      target = saved.person;
    }
    try {
      openNextTool("goal", { personId: target.id, fromSessionId: session.id, threadId: session.thread_id });
    } catch (err) {
      console.error("handOver failed:", err.message);
      setHandOverState("idle");
      setError("The next tool could not be opened. Your work is saved.");
    }
  };

  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const downloadPdf = async () => {
    if (!result) return;
    if (!isPro) { setUpgradeTrigger("pdf"); setShowUpgrade(true); return; }
    setDownloadingPdf(true);
    try {
      const res = await fetch("/api/generate-pdf", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tool: "coach", form, result }) });
      if (!res.ok) throw new Error("PDF generation failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = pdfName("Coach Ignite", result.personName || form.personName, form.coachingTopic);
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError("The PDF could not be generated. Please try again.");
    } finally {
      setDownloadingPdf(false);
    }
  };
  const signOut = async () => {
    await supabase.auth.signOut(); setUser(null); setIsPro(false);
  };
  const remaining = isPro ? null : Math.max(0, FREE_LIMIT - usageCount);

  const typedName = result?.personName || form.personName;
  const onTeam = person || teamMatch;
  const canSave = Boolean(user && splitName(typedName));
  const shortName = onTeam?.first_name || displayName(splitName(typedName)?.first_name || typedName);
  const upgrade = (trigger) => () => { setUpgradeTrigger(trigger); setShowUpgrade(true); };

  return (
    <ToolShell
      tool="coach"
      tag="Pride · the fourth P"
      line="Describe the person and the situation. Get a GROW-structured coaching guide and a development summary, ready before you walk in."
      methodSlug="coaching"
      user={user}
      isPro={isPro}
      remaining={remaining}
      onHistory={() => setShowHistory(true)}
      onSignIn={() => setShowAuth(true)}
      onSignOut={signOut}
      onUpgrade={upgrade("manual")}
    >
      {showUpgrade && <UpgradeModal toolName="Coach Ignite" limitHeading={`You have used your ${FREE_LIMIT} free sessions`} onClose={() => setShowUpgrade(false)} triggered={upgradeTrigger} />}
      {showHistory && <HistoryPanel items={history} onClose={() => setShowHistory(false)} />}
      {showAuth && <SignInModal toolName="Coach Ignite" supabase={supabase} theme={SIGNIN_THEME} onClose={() => setShowAuth(false)} />}

      {carryError && <p role="alert" className="mi-alert">{carryError}</p>}

      <section className="mi-panel">
        <StepHead n="1">The coaching situation</StepHead>
        <div className="mi-stack">
          <CarriedPanel carried={carried} firstName={person?.first_name} />
          <div className="mi-two">
            <TextField label="Your name" value={form.managerName} onChange={f("managerName")} placeholder="Your name" required />
            <TextField label="Person you are coaching" value={form.personName} onChange={f("personName")} placeholder="Their name" required />
          </div>
          <TextField label="Their role" value={form.personRole} onChange={f("personRole")} placeholder="e.g. Senior Account Manager" />
          <TextField label="Coaching topic" value={form.coachingTopic} onChange={f("coachingTopic")}
            placeholder="e.g. Struggling to give clear direction in project kick-off meetings"
            hint="Be specific. Describe a situation, behaviour or development need, not just a general area."
            required multiline />
          <TextField label="Context and what you have observed" value={form.context} onChange={f("context")}
            placeholder="What have you seen? What has happened? What makes this the right time to address it?"
            multiline />
        </div>
      </section>

      <section className="mi-panel">
        <StepHead n="2">Goal for this conversation</StepHead>
        <ToggleGroup label="What do you most want this person to leave with?" value={form.coachingGoal} onChange={f("coachingGoal")} wide
          options={[
            { value: "Awareness", label: "Awareness", desc: "Understand themselves better" },
            { value: "Commitment", label: "Commitment", desc: "Agree to take action" },
            { value: "Reflection", label: "Reflection", desc: "Extract learning from experience" },
          ]} />
      </section>

      <section className="mi-panel">
        <StepHead n="3">About {displayName(form.personName) || "the person"}</StepHead>
        <div className="mi-two">
          <ToggleGroup label="Skill level for this area" value={form.skillLevel} onChange={f("skillLevel")} options={LEVELS} />
          <ToggleGroup label="Confidence level" value={form.confidenceLevel} onChange={f("confidenceLevel")} options={LEVELS} />
        </div>
        {challengeZone && cadence && (
          <div className="mi-two" style={{ marginTop: 24, alignItems: "stretch" }}>
            <Reading label="Challenge and support assessment" title={challengeZone.zone} lines={[challengeZone.summary, challengeZone.supportLevel]} />
            <Reading label="Suggested coaching cadence" title={cadence.frequency} lines={[cadence.format, cadence.rationale]} />
          </div>
        )}
        <div className="mi-stack" style={{ marginTop: 20 }}>
          <label className="mi-check">
            <input type="checkbox" checked={form.saveLocally} onChange={e => setForm(p => ({ ...p, saveLocally: e.target.checked }))} />
            Save this session to history
          </label>
          {error && !result && <p role="alert" className="mi-error">{error}</p>}
          <div>
            <button type="button" className="mi-btn main" onClick={generate} disabled={loading}>
              {loading ? "Generating your coaching guide..." : "Generate coaching guide"}
            </button>
          </div>
          {!isPro && remaining <= 1 && !loading && <LastFree remaining={remaining} noun="session" onUpgrade={upgrade("limit")} />}
        </div>
      </section>

      {topicCheck && !topicAccepted && (
        <SharpenPanel title="Your coaching topic needs sharpening" reason={topicCheck.reason} value={sharpenedTopic} onChange={setSharpenedTopic} rows={3}
          onUse={() => { setTopicAccepted(true); runGenerate(sharpenedTopic); }}
          onKeep={() => { setTopicCheck(null); setTopicAccepted(true); setSharpenedTopic(form.coachingTopic); runGenerate(form.coachingTopic); }} />
      )}

      {result && (
        <div ref={resultsRef} className="mi-stack" style={{ gap: 24 }}>
          <h2 className="mi-h2" style={{ fontSize: 32 }}>Your coaching guide</h2>

          <section className="mi-navy">
            {result.approach && (
              <>
                <p className="mi-label" style={{ margin: 0 }}>The most important thing to hold in mind</p>
                <p className="mi-lead">{result.approach}</p>
              </>
            )}
            <div className="mi-inset" style={result.approach ? undefined : { marginTop: 0 }}>
              <div>
                <p className="mi-label">Challenge and support zone</p>
                <h3 className="mi-h3">{result.challengeZone.zone}</h3>
                <p className="mi-text" style={{ marginTop: 6 }}>{result.challengeZone.managerGuidance}</p>
              </div>
              <div>
                <p className="mi-label">Coaching cadence</p>
                <h3 className="mi-h3">{result.cadence.frequency}</h3>
                <p className="mi-text" style={{ marginTop: 6 }}>{result.cadence.format}</p>
              </div>
            </div>
          </section>

          <div className="mi-two outputs">
            <OutputBox toolName="Coach Ignite" kind="send" label={`For ${shortName} · share after the conversation`} title="Development summary" shareTitle={`Development summary for ${displayName(result.personName)}`} content={result.summary} />
            <OutputBox toolName="Coach Ignite" kind="private" label="For you · private" title="Your conversation guide" shareTitle={`Coaching conversation guide for ${displayName(result.managerName)}`} content={result.guide}>
              <div className="mi-cadence">
                <p className="mi-label">Recommended coaching rhythm</p>
                <p className="mi-text">{result.cadence.managerNote}</p>
                <p className="mi-text" style={{ marginTop: 10 }}><strong>What to say to {shortName}:</strong> {result.cadence.delegateeNote}</p>
                {!result.cadence.frequency.toLowerCase().includes("single") && (
                  <button type="button" className="mi-btn on-navy" style={{ marginTop: 16 }} onClick={() => generateICS({ coachingTopic: result.coachingTopic, personName: result.personName, managerName: result.managerName, cadence: result.cadence })}>Add to calendar</button>
                )}
              </div>
            </OutputBox>
          </div>

          {error && <p role="alert" className="mi-error">{error}</p>}

          {canSave && (
            <NextOnRecord tool="goal" name={shortName} onTeam={onTeam} line="A goal, to hold on to what you agree."
              saveState={saveState} onSave={saveToPerson} handOverState={handOverState} onHandOver={handOver} action={`Make this ${shortName}'s next goal`} />
          )}
          {addedPerson && saveState === "saved" && <AddedNote person={addedPerson} />}

          <ResultBar note="Both outputs are editable. Adjust to fit your voice before the conversation.">
            <button type="button" className="mi-btn ghost" onClick={downloadPdf} disabled={downloadingPdf}>{downloadingPdf ? "Preparing PDF..." : (isPro ? "Download PDF" : "Download PDF (Pro)")}</button>
            <button type="button" className="mi-btn ghost" onClick={resetAll}>New session</button>
          </ResultBar>
        </div>
      )}

      {!result && !loading && (
        <HowItWorks steps={[
          ["Describe the situation", "Tell us who you are coaching, what the topic is, and what you have observed."],
          ["Set the conversation goal", "Awareness, commitment or reflection. The goal shapes the questions you will ask."],
          ["Get your guide", "Receive a GROW conversation guide and a development summary ready to share."],
        ]} />
      )}

      <ToolFoot toolName="Coach Ignite" isPro={isPro} remaining={remaining} onUpgrade={upgrade("manual")} />
    </ToolShell>
  );
}
