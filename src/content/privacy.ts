import { AI_NOTE_PRIVACY, AI_ROLE_TEXT, FOLLOW_PRIVACY, KEPT_PRIVACY, PATH_PRIVACY, RELATE_PRIVACY, SCENE_PRIVACY, WALK_PRIVACY } from "@/lib/brand";

export const PRIVACY_SECTIONS = [
  {
    lead: "In short.",
    body: `${AI_ROLE_TEXT} ${AI_NOTE_PRIVACY} The text is then saved for a person to read later, not right away. No names or accounts. ${KEPT_PRIVACY} ${WALK_PRIVACY} ${SCENE_PRIVACY} ${FOLLOW_PRIVACY} ${RELATE_PRIVACY}`,
  },
  {
    lead: "What is saved.",
    body: `A question typed in the question box is saved with the date and the topic page it was typed on. A message sent to a guide is saved with the date, and with an email address only if one is offered for a reply. These are read by one person, later, not right away, to answer and to improve the library. ${PATH_PRIVACY}`,
  },
  {
    lead: "What is never asked for.",
    body: "No names, no accounts, no passwords. The library uses no analytics, no tracking, and no cookies, and loads nothing from advertising or font services.",
  },
  {
    lead: "Kept on the device only.",
    body: `The answer to the 18 or older screen, a count of messages sent, the last results, and whether the welcome lines and the home screen hint were already shown stay on the device and are never sent anywhere. ${KEPT_PRIVACY} ${WALK_PRIVACY} ${SCENE_PRIVACY}`,
  },
  {
    lead: "What is never done.",
    body: "Questions and messages are never sold and never shared for advertising.",
  },
  {
    lead: "Where typed text goes.",
    body: `${AI_ROLE_TEXT} The AI is run by Anthropic. Only the typed question is sent, and nothing else about the person goes with it. ${AI_NOTE_PRIVACY} ${FOLLOW_PRIVACY} ${RELATE_PRIVACY} Saved questions and messages are stored and hosted by Lovable, which may keep ordinary server records. A message to a guide is delivered by email through Resend and arrives in a Proton inbox, where one person reads it. Each of these services has its own privacy policy covering how it handles what it receives.`,
  },
  {
    lead: "How long.",
    body: "Questions and messages are reviewed at least once a year, and older ones are deleted. Email copies of guide messages are cleared from the guide inbox on the same schedule.",
  },
  {
    lead: "Leaving and removal.",
    body: "Anyone may stop at any time. A person who left an email address can ask for a message to be removed by writing to the guide address. A question left without an email address cannot be traced to anyone, so it cannot be singled out for removal.",
  },
  {
    lead: "Not for emergencies.",
    body: "This library is not professional care, crisis care, or medical advice. For someone in danger, call or text 988. For immediate danger, call 911.",
  },
];