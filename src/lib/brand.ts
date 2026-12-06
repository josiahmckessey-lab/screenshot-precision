// User-facing names and copy shared across screens.
// Banned words (see src/test/product-rules.test.ts) must never appear in user-facing text.
// The library may address readers directly, but never speaks in first person.
export const APP_NAME = "The Gift";
export const APP_TAGLINE = "A quiet library of ideas about how people change.";
export const APP_PREVIEW_TITLE = `${APP_NAME}, ${APP_TAGLINE.charAt(0).toLowerCase()}${APP_TAGLINE.slice(1)}`;
export const APP_DESCRIPTION = `${APP_TAGLINE} For adults 18 and older.`;
export const RESEARCH_LINK = "About this library";
export const RESEARCH_NOTICE = "The Gift is a wellbeing library for personal growth, not a standalone source of help.";

export const CRISIS_TEXT =
  "For someone in danger, call or text 988 (Suicide and Crisis Lifeline). For immediate danger, call 911.";

export const AGE_ACCEPTED_KEY = "daybreak-adult-v1";
export const LAMP_LABEL = "A lamp glowing on a shelf in a dark room";
export const HOME_GUIDE_TEXT = "Josiah, a guide, keeps this library. Messages are read in time, and a reply may take a few days.";
export const INSTALL_HINT_TITLE = "Keep The Gift close";
export const INSTALL_LABEL = "Add to home screen";
export const INSTALL_NOT_NOW = "Not now";
export const INSTALL_HINT_BODY = "Keep The Gift on the home screen, one tap away.";
export const INSTALL_PAGE_TITLE = "Add The Gift to a home screen";
export const INSTALL_SECTIONS = [
  { heading: "iPhone", steps: ["Open the library in Safari.", "Tap the Share button, the square with an arrow.", "Scroll down and tap Add to Home Screen.", "Tap Add."] },
  { heading: "Android", steps: ["Open the library in Chrome.", "Tap the menu, the three dots.", "Tap Install app or Add to Home screen.", "Confirm."] },
] as const;

// A quoted line the owner supplied verbatim; quotation marks are part of the text.
export const WELCOME_QUOTE = "\u201cWe are the gift, and life unwraps us.\u201d";

export const ABOUT_TEXT =
  "This library is a collection of ideas drawn from one model of change. It is not professional care, not crisis care, and not medical advice. Questions left in the question box are saved without names or accounts and are read by a person later, not right away.";

export const TOPIC_PICTURE_LABEL = "The picture";
export const TOPIC_SENTENCE_LABEL = "In one sentence";
export const KNOW_MORE_LABEL = "Want to know more about this?";
export const BACK_LABEL = "Back";
export const KEEP_READING_LABEL = "Keep reading";
export const ASK_DIFFERENT_LABEL = "Ask a different question";
export const showAllSayingsLabel = (count: number) => `Show all ${count} sayings`;
export const DEPTH_TITLES = ["The plain why", "How it works", "Research and roots"] as const;
export const TRY_LABEL = "One small thing to try";
export const SCRIPTURE_LABEL = "For readers who want Scripture";
export const SCRIPTURE_WHY_LABEL = "Why this verse fits";
export const SCRIPTURE_MORE_LABEL = "Want more verses on this topic?";
export const DEEPER_PROMPT = "Was this specific enough for you?";
export const DEEPER_FITS = "Yes, this fits";
export const DEEPER_OPEN = "Something more specific";
export const DEEPER_ACCEPTED = "Take what fits. The rest of the library stays open.";
export const DEEPER_BROWSE = "Browse the topics";
export const DEEPER_NONE = "None of these";
export const DEEPER_TRY = "One thing to try";
export const DEEPER_SURE = "How sure";
export const DEEPER_END_TITLE = "This is as far as the library goes on that question.";
export const DEEPER_END_BODY = "This library is built from one body of work and points only to that. It does not search the internet or draw on anything else. The author is sorry when a question reaches past what is here.";
export const DEEPER_REMINDER_TITLE = "A friendly reminder from the author";
export const DEEPER_REMINDER = "This is said again on purpose. A person is made to be whole, with every part of life held together as one identity, and that wholeness starts with love. Every topic in this library grows from that starting point, and a question usually reads differently when it is held from there.";
export const DEEPER_ROOM = "Choose any room and begin there.";
export const DEEPER_CARE = "A hard season in life can need more than a library can give. Professional care and the people close to a person can go where this cannot. If safety is a concern, help is available right now.";
export const DEEPER_GUIDE = "Write to a guide";
export const DEEPER_WORDS = "Words used on this page";
export const DEEPER_RELATED = "Also related";
export const DEEPER_BACK = "Back to the other sayings";
export const DEEPER_OTHER = "Other sayings on this topic";
export const QUESTION_TITLE = "Set a question down here";
export const QUESTION_TOPIC_TITLE = QUESTION_TITLE;
export const QUESTION_EXAMPLES_LINK = "Just looking around? Try a few of these";
export const QUESTION_PLACEHOLDER = "What has been on your mind?";
export const QUESTION_SHOW_OTHERS = "Show others";
export const QUESTION_HANDLED_LINK = "How this is handled";
export const QUESTION_FINDING = "Finding ideas that relate";
export const HOME_LINK_TOPICS = "Browse the topics";
export const HOME_LINK_EXAMPLES = "Try a few of these";
export const HOME_DOOR_ASK_TITLE = "Ask a question";
export const HOME_DOOR_ASK_LINE = "Put one in your own words.";
export const HOME_DOOR_EXPLORE_TITLE = "Be curious";
export const HOME_DOOR_EXPLORE_LINE = "Pick one that catches you.";
export const HOME_DOOR_WHY_TITLE = "Why questions?";
export const HOME_DOOR_WHY_LINE = "A short reason to ask at all.";
export const ASK_HEADING = "The best answer starts with a good question.";
export const ASK_SUB_START = "A good question is rarely the first one that comes to mind. It is usually the one underneath. Start with a sentence starter, write your own, or ";
export const ASK_WALK_LINK = "walk through the whole thing";
export const ASK_PLACEHOLDER = "Finish a sentence, or begin your own.";
export const ASK_STARTERS = [
  "Why does it feel like",
  "What would change if",
  "How is ___ different from ___?",
  "What makes it so hard to",
  "Where does ___ come from?",
] as const;
export const ASK_SEND = "Find where this fits";
export const ASK_BLANK = "___";
export const CLOSEST_SAYING_LABEL = "Closest saying";
export const IDEAS_LEAD_CLOSE = "Try a few of these. They sit close to what you set down.";
export const IDEAS_LEAD_LOOSE = "Nothing here matches exactly, so here are a few pictures that sit nearby.";
export const IDEAS_ECHO_LABEL = "What you set down";
export const IDEAS_ECHO_END = "...";
export const LENS_LABELS = {
  brain: "Brain science",
  mind: "Psychology",
  growth: "Learning and development",
  together: "Relationships and groups",
  thought: "Philosophy and ideas",
  faith: "Scripture and theology",
} as const;
export const thinNote = (fieldName: string) => `${fieldName}: this picture rests mostly on other fields. The sources on each topic page show what it draws on.`;
export const NOTE_AI_CAPTION = "Written by an AI from this library's sources.";
export const NOTE_SOURCES_BUTTON = "See what it drew from";
export const AI_ROLE_TEXT = "An AI picks which ideas relate to a question, and may write one short note, up to 45 words, from this library's own sources. It does not answer questions, give advice, or write anything else.";
export const AI_NOTE_PRIVACY = "The same question text is used once more to write that short note. It is not kept by this library beyond the question itself.";
export const LANDING_LABEL = "Where does this land?";
export const LANDING_CHOICES = [
  { id: "fits", label: "This fits", reply: "Good. A picture that fits is worth keeping. One small thing is enough for now." },
  { id: "part", label: "Part of it fits", reply: "Part is a fine place to begin. Parts can be looked at one at a time." },
  { id: "not", label: "Not quite", reply: "That is useful to know. Some ideas land and some do not. Another question may open a better door." },
  { id: "curious", label: "Just curious", reply: "Curiosity is a good reason to read. Anything here can be tried, kept, or simply thought about." },
] as const;
export const KEEP_LATER_LABEL = "Keep this for later";
export const KEPT_CONFIRMATION = "Kept on this device only. It will be waiting on the home screen.";
export const SEE_SAYINGS_LABEL = "See the sayings";
export const keptTopicLabel = (title: string) => `A small thing kept from ${title}`;
export const KEPT_QUESTION = "How did it go?";
export const KEPT_CHOICES = [
  { id: "tried", label: "Tried it", reply: "One point counts. The next one tends to be a little easier. Keeping it small is the whole trick." },
  { id: "later", label: "Not yet", reply: "That is fine. It will keep. One small go, whenever a moment shows up." },
  { id: "else", label: "Tried something else", reply: "Something that fits is the one to keep. That counts too." },
] as const;
export const KEPT_DONE = "Done";
export const KEPT_TOPIC_LINK = "Look at the topic again";
export const KEPT_PRIVACY = "If a small thing is kept for later, a note of which topic stays on this device only. It is never sent anywhere, and it is cleared once it has been answered.";
export const EXAMPLES_TITLE = "Some questions open more than they ask.";
export const EXPLORE_SUB_START = "Pick one that catches you. Each opens one picture, then a way to look closer. Or ";
export const EXPLORE_WALK_LINK = "walk through the whole thing, step by step";
export const EXAMPLES_ASK_LINK = "Ask a question of your own";
export const QUESTION_SENT_SHORT = "Question saved. A person will read it later, not right away.";
export const QUESTION_ERROR = "The question could not be saved. Please try again later.";
export const FIND_GUIDE = "Find a guide";
export const TOPIC_FOOTER = "This library is not professional care or crisis care.";
export const GUIDE_TEXT = "A guide is not professional care and not crisis care.";
export const QUESTION_CRISIS_TEXT =
  "If someone is in danger, call or text 988 (Suicide and Crisis Lifeline). For immediate danger, call 911.";
export const QUESTION_SEND = "Send";
export const QUESTION_IDEAS_HEADING = "Ideas from this library's model that relate";
export const QUESTION_SIT_LABEL = "A question to sit with";
export const QUESTION_KNOW_MORE = "Know more";
export const QUESTION_ENDS =
  "That is where this library ends. For anything further, a guide can be reached here.";
export const QUESTION_START_OVER = "Start over";
export const ASK_ANOTHER_QUESTION = "Ask another question";
export const BACK_TO_IDEAS = "Back to the ideas";
export const BACK_TO_LIBRARY = "Back to the library";
export const NEED_MORE_TITLE = "Need more than this?";
export const NEED_MORE_TEXT = "If this is not enough, or if there is feedback to share, a message can go straight to Josiah, a guide.";
export const MESSAGE_GUIDE = "Message a guide";
export const GUIDE_MESSAGE_LABEL = "Message";
export const GUIDE_MESSAGE_TITLE = "Send a message or feedback to Josiah, a guide";
export const GUIDE_MESSAGE_PLACEHOLDER = "A message or feedback, in a few words or a few paragraphs.";
export const GUIDE_REPLY_LABEL = "An email address, only if a reply is wanted";
export const GUIDE_INCLUDE_LABEL = "Include the last question asked in the library";
export const GUIDE_MESSAGE_NOTICE = "Messages are sent to a person, who reads them later, not right away. Replies may take a few days. Not for emergencies. For someone in danger, call or text 988. For immediate danger, call 911. An email address is used only to reply and is never shown anywhere else.";
export const GUIDE_SEND_LABEL = "Send message";
export const GUIDE_RECEIVED = "Received. A person reads these later, not right away.";
export const GUIDE_SEND_ERROR = "The message could not be received. Please try again later.";
export const GUIDE_LIMIT_TEXT = "The message limit has been reached. Please try again later.";
export const GUIDE_INVALID_TEXT = "A message of 1 to 3000 characters and a valid optional email address are required.";
export const GUIDE_REPLY_INVALID = "That email address does not look complete. Check it, or leave it empty.";

// Guide page. All three contact lines are real.
export const GUIDE_TITLE = "Find a guide";
export const GUIDE_INTRO =
  "A guide is a steady person a little further along the same road, who has walked something similar and walks with another in ordinary life. A guide is not professional care and not crisis care. This library can point toward a guide. It cannot be one.";
export const GUIDE_CONTACT_LABEL = "For now, a guide can be reached here:";
export const GUIDE_NAME = "Josiah";
export const GUIDE_PHONE = "(407) 243-8448";
export const GUIDE_PHONE_HREF = "tel:+14072438448";
export const GUIDE_EMAIL = "JosiahMcKessey@proton.me";
export const GUIDE_EMAIL_HREF = "mailto:JosiahMcKessey@proton.me";
export const GUIDE_HOURS = "Replies to calls, texts, and messages may take a few days.";
export const GUIDE_CRISIS_TEXT =
  "If someone is in danger, call or text 988. For immediate danger, call 911.";
export const WALK_TITLE = "Walk the whole path";
export const WALK_INTRO = "Twenty pictures, one at a time, from the first to the last. Each ends with one question and a few ways to answer. Nothing is scored, and the walk can be left at any point.";
export const WALK_BEGIN = "Begin";
export const WALK_CONTINUE = "Continue";
export const WALK_RESTART = "Start from the beginning";
export const WALK_QUESTION_LABEL = "A question";
export const WALK_NEXT = "Next";
export const WALK_PICTURE_LABEL = (n: number) => `Picture ${n}`;
export const HOME_BUTTON_TEXT = "Home";
export const HOME_BUTTON_LABEL = "Back to home";
export const WALK_READ_TOPIC = "Read this topic";
export const WALK_DONE_TITLE = "That is the whole path.";
export const WALK_DONE_TEXT = "From the first picture to the last. The path has no finish line, and nothing here needs to be completed. The best next step is often a conversation with a steady person a little further along the same road.";
export const WALK_AGAIN = "Walk it again";
export const WALK_LOAD_ERROR = "The path could not be opened. Please try again later.";
export const WALK_RETRY = "Try again";
export const WALK_PRIVACY = "If the walk is started, the number of the last picture stays on this device only. It is never sent anywhere.";

export const SCENE_GUIDED_LINK = "Take the guided way";
export const SCENE_FULL_LINK = "Read the whole page";
export const SCENE_CONTINUE = "Continue";
export const SCENE_VIEWS_QUESTION = "What would you say is going on?";
export const SCENE_VIEWS_HINT = "Take any that fit, or none.";
export const SCENE_VIEWS_OTHER = "Another explanation";
export const SCENE_ANGLE_LEAD = "Here is one more angle to set beside it:";
export const SCENE_ANGLE_ASK = "Does it add anything to yours?";
// The reader's own answers and questions, supplied word for word.
export const SCENE_LANDED = [
  { id: "adds", label: "It adds to mine", reply: "Good. Two angles are better than one. Keep what is useful." },
  { id: "differs", label: "It differs from mine", reply: "That is useful to know. Two views can sit side by side without either having to give way." },
  { id: "no", label: "Not for me", reply: "Fair enough. Ideas are tools, and not every tool fits every hand." },
] as const;
export const SCENE_CLOSER = "Want to look closer?";
export const SCENE_DOORS = [
  { id: "why", label: "Why does it work like this?" },
  { id: "know", label: "How do we know?" },
  { id: "try", label: "What could be tried?" },
] as const;
export const SCENE_FURTHER = "Go further";
export const SCENE_SOURCES = "The sources";
export const SCENE_KNOW_LINE = "This picture draws on a few fields. Pick one to see what it rests on.";
export const SCENE_SURE: Record<string, string> = {
  Established: "Established. Strong, repeated research.",
  Supported: "Supported. Real research with limits.",
  Contested: "Contested. Serious researchers disagree.",
  "Model synthesis": "Model synthesis. A connection drawn by this library's model.",
};
export const SCENE_BEHIND = "This research also sits behind";
export const sceneBehindLabel = (title: string, shared: string[]) => `${title} (${shared.join(", ")})`;
export const SCENE_ALL_SOURCES = "All the sources";
export const SCENE_NEXT = "Where this could lead next";
export const SCENE_NEXT_CAPTION = "Picked by an AI from this library's own pages. It writes nothing here.";
export const SCENE_PRIVACY = "While a picture is read step by step, a short note of which choices were tapped stays on this device for the visit only. When next pages are picked, those tapped choices, and no typed words, are sent to the same AI that sorts questions.";

export const SCENE_RESTART = "Start this picture again";
export const FOLLOW_PLACEHOLDER = "Ask, or say what you are looking for";
export const FOLLOW_SEND = "Send";
export const FOLLOW_LABELS = { sources: "Sources", deeper: "Go deeper", try: "Something to try", new: "A different question" } as const;
export const followUnderstood = (label: string) => `Understood as: ${label}`;
export const followBanner = (title: string) => `Your question sits closest to ${title}. Here is where it is covered.`;
// Plain text, link to the examples, plain text, link to the Ask page, plain text.
export const FOLLOW_NONE = ["That did not match anything here yet. ", "Try the topics", ", or ", "ask a different question", "."] as const;
export const FOLLOW_OTHER_IDEAS = "See the other ideas that relate";
export const relateHeading = (title: string) => `How this relates to ${title}`;
export const relateOpen = (title: string) => `Open ${title}`;
export const RELATE_SHARED_LABEL = "Names both rest on";
export const RELATE_PRIVACY = "When a typed line asks how two ideas connect, the line is sent to the same AI to find the other idea and to write one short note from this library's own sources. It is not saved.";
export const FOLLOW_PRIVACY = "A line typed into the box that follows you is sent to the same AI that sorts questions, only to work out where it belongs. It is not saved and not read by a person.";

export const REFERENCES_HEADING = "Where this comes from";
export const REFERENCES_INTRO = "Every idea here rests on research, long human wisdom, or this library's own model. Each source is listed with how settled it is. Sources are listed as best known and are being checked against the originals.";
export const REFERENCES_LABELS_NOTE = "Established means strong, repeated research. Supported means real research with limits. Contested means serious researchers disagree. Model synthesis means a connection drawn by this library's model.";
export const REFERENCES_FOOTER_LABEL = "Sources";
export const REFERENCES_TOPIC_LINK = "Every source for this topic";
export const THEOLOGY_CARD_TEXT = "The faith underneath this library's model, laid out in the open. Nothing on that page is required.";

// WELCOME: the opening flow before the home. Supplied word for word by the owner, so its own words stand.
export const WELCOME_HEADING_TEXT = "Welcome.";
export const WELCOME_ENTER = "Would you like to enter?";
export const WELCOME_AGE_LINE = "By entering, you confirm you are 18 or older.";
export const WELCOME_INVITE_TEXT = "We would like to help you on your journey through the human experience.";
export const WELCOME_INVITE_QUESTION = "Are you still interested?";
export const WELCOME_YES = "Yes";
export const WELCOME_NO = "No";
export const WELCOME_NEXT = "Next";
export const WELCOME_YES1_TEXT = ["I'm glad you've invited us to help.", "What we would like to do now is introduce you to questions. The first question is: why questions?"] as const;
export const WELCOME_YES1_BUTTON = "Begin with why questions";
export const WELCOME_SKIP = "Skip this. We strongly recommend the questions.";
export const WELCOME_YES2_TITLE = "This is why questions matter";
export const WELCOME_YES2_TEXT = "Socrates walked the market in Athens asking people what they meant by the words they used every day. Plato wrote those conversations down, and most of his books are questions put to real people. In the Bible, David looked up at the night sky and asked, 'What is man, that you are mindful of him?'";
export const WELCOME_YES3_TITLE = "Why start with questions?";
export const WELCOME_YES3_TEXT = "Because, to the best of our knowledge, every person in the history of humanity has asked questions to get further. You probably ask them without noticing. Should I open Instagram, or another app? Should I answer this now, or later? A question is how a thought starts moving.";
export const WELCOME_YES4_TITLE = "Now it is your turn";
export const WELCOME_YES4_TEXT = "Here is one question many people carry. Tell us if it sounds like you.";
export const WELCOME_BEGIN = "Begin";
export const WELCOME_LOOK_FIRST = "Or look around first";
export const WELCOME_NO1_TEXT = ["That is okay. Then we suggest curiosity instead.", "Curiosity does not ask you to have a problem. It only asks for an open mind. You may not need help. You might still enjoy looking closer.", "Would you like to be curious about the human experience?"] as const;
export const WELCOME_BE_CURIOUS = "Yes, I will be curious";
export const WELCOME_NOT_YET = "Not yet";
export const WELCOME_SOFT_TEXT = "That is fine. The door stays open.";
export const WELCOME_LOOK_AROUND = "Look around";
export const WELCOME_NO2_TITLE = "What curiosity looks like";
export const WELCOME_NO2_TEXT = "A child turns a clock over to see what is inside. You notice that a song from years ago still gives you a feeling. You watch two people argue and wonder what each of them is trying to protect. Nobody said they needed help. They just looked closer.";
export const WELCOME_NO3_TITLE = "You do not have to ask";
export const WELCOME_NO3_TEXT = "You can be curious without asking a single question out loud. Though if you look closely, curiosity is a question that has not been spoken yet.";
export const WELCOME_NO4_TITLE = "Pick one that catches you";
export const WELCOME_NO4_TEXT = "Here is something to be curious about. Tell us if it sounds familiar.";
export const WELCOME_BAR_PLACEHOLDER = "Ask a question, or type skip";
export const WELCOME_REPLAY = "Replay the welcome";

// PATH: the question cards on the home.
export const PATH_FAMILIAR = "That is familiar";
export const PATH_MAYBE = "Maybe";
export const PATH_NOT_REALLY = "Not really";
export const PATH_SKIP = "Skip this one";
export const PATH_ASK_OWN = "Ask your own";
export const PATH_EXPLORE = "Explore questions";
// PATH_WHY and PATH_SHOW_PICTURE are the reader's own voice, supplied word for word by the owner, so their words stand.
export const PATH_WHY = "Why am I here?";
export const PATH_YOUR_QUESTION = "So your question may be:";
export const PATH_SHOW_PICTURE = "Show me the picture";
export const PATH_NEXT = "Next question";
export const PATH_DIFFERENT = "That is fine. Here is a different one.";
export const PATH_REST = "That is enough for one sitting.";
export const PATH_NOTICED = "What you noticed";
export const PATH_KEEP_GOING = "Keep going";
export const PATH_REST_NOW = "Rest for now";
export const PATH_PRIVACY = "The question cards count taps by topic and by day. No words and no identity are saved.";
