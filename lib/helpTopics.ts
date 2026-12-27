/** One list of answers for the website and the phone. Only write what Tavvy really does. */
export type HelpTopic = { question: string; answer: string; link?: { label: string; href: string; screen: string } };
export const HELP_TOPICS: HelpTopic[] = [
  { question: 'How do I write a review?', answer: 'Open any place and tap the review button. Tap what was true for you. Writing a few words is optional.', link: { label: 'Find a place', href: '/app/search', screen: 'Home' } },
  { question: 'Why are there no stars?', answer: 'A star does not say why. Tavvy shows what people said, so you can tell if a place is right for you.' },
  { question: 'Can I change my review?', answer: 'Yes. Open the same place, tap the review button and choose to edit your previous review.' },
  { question: 'A place is missing or wrong. What do I do?', answer: 'Add it in three short steps. If it is already on Tavvy, you can fix its details there.', link: { label: 'Add a place', href: '/app/add', screen: 'UniversalAdd' } },
  { question: 'How do I make an eCard?', answer: 'Pick a design, add your details and share it with a link or a QR code. You can change it any time.', link: { label: 'Open eCard', href: '/app/ecard', screen: 'ECardHub' } },
  { question: 'How do I find a pro?', answer: 'Browse the list and contact them directly, or save a short request.', link: { label: 'Find a pro', href: '/app/pros', screen: 'ProsHome' } },
  { question: 'How do I report something?', answer: 'Use the report button under any review. We check what you send.' },
  { question: 'How do I change the language?', answer: 'Open Settings and pick your language. Tavvy speaks 17.', link: { label: 'Settings', href: '/app/settings', screen: 'Settings' } },
  { question: 'How do I delete my account?', answer: 'Open Settings and choose Delete account. It is permanent.', link: { label: 'Settings', href: '/app/settings/delete-account', screen: 'Settings' } },
];
export const SUPPORT_EMAIL = 'support@tavvy.com';
