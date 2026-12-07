// Simple moderation for the prototype. Rules live in data/moderation-rules.json
// so the youth consultants can change them without touching code.
// Order matters: danger first, so a post that shows harm always gets help,
// even if it also has personal details or unkind words in it.
// NOTE: in a real app this must run on the server, not in the browser.

window.moderate = function moderate(text, rules) {
  const lower = " " + text.toLowerCase().replace(/\s+/g, " ") + " ";
  const has = (phrase) => lower.includes(phrase.toLowerCase());

  const dangerHit = rules.danger.phrases.find(has);
  if (dangerHit) return { status: "with_adult", reason: "Possible danger: \"" + dangerHit + "\"", message: rules.messages.danger };

  const infoHit = rules.personalInfo.patterns.find((p) => new RegExp(p, "i").test(text));
  if (infoHit) return { status: "sent_back", reason: "Personal details", message: rules.messages.personalInfo };

  const unkindHit = rules.unkind.phrases.find((w) => new RegExp("\\b" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i").test(text));
  if (unkindHit) return { status: "held_for_peer", reason: "May be unkind: \"" + unkindHit + "\"", message: rules.messages.unkind };

  return { status: "published", reason: "", message: rules.messages.published };
};
