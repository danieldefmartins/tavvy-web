/** The tools list, shared by the website and the phone app. */
export const TOOL_GROUPS = [
  { id: 'discover', title: 'Find places' },
  { id: 'connect', title: 'People' },
  { id: 'personal', title: 'Your things' },
];
export const TOOL_DETAILS: Record<string, { name: string; description: string; group: string }> = {
  'food-menu': { name: 'Food menus', description: 'Search by dish', group: 'discover' },
  universes: { name: 'Universes', description: 'Everything inside a park or airport', group: 'discover' },
  rides: { name: 'Rides', description: 'Theme park rides', group: 'discover' },
  cities: { name: 'Cities', description: 'Get to know a city', group: 'discover' },
  cruises: { name: 'Cruises', description: 'Ships, cabins and decks', group: 'discover' },
  'rv-camping': { name: 'RV & Camping', description: 'Where to park and camp', group: 'discover' },
  atlas: { name: 'Atlas', description: 'Guides and stories', group: 'discover' },
  onthego: { name: 'On The Go', description: 'Food trucks near you', group: 'discover' },
  happening: { name: 'Happening Now', description: 'Events near you', group: 'discover' },
  experiences: { name: 'Experiences', description: 'A day out, planned', group: 'discover' },
  pros: { name: 'Pros', description: 'Local help for your home', group: 'connect' },
  realtors: { name: 'Realtors', description: 'Buy, sell or rent a home', group: 'connect' },
  messages: { name: 'Messages', description: 'Your conversations', group: 'connect' },
  ecard: { name: 'eCard', description: 'One link about you', group: 'personal' },
  wallet: { name: 'Wallet', description: 'Cards you kept', group: 'personal' },
  saved: { name: 'Saved', description: 'Places you love', group: 'personal' },
  create: { name: 'Add a place', description: 'Anything people can review', group: 'personal' },
  account: { name: 'Account', description: 'Your name and photo', group: 'personal' },
  settings: { name: 'Settings', description: 'Language, look and alerts', group: 'personal' },
};
export const toolKey = (id: string) => id === 'digital-card' ? 'ecard' : id === 'on-the-go' ? 'onthego' : id;
/**
 * Tools with nothing to show yet, so they are left out of the directory. Their pages still work for
 * businesses that sign up there. Take one off this list once it has real content.
 */
export const TOOLS_WAITING_FOR_CONTENT = ['realtors', 'onthego', 'experiences', 'happening'];
export const toolMatches = (id: string, query: string, ...translated: string[]) => {
  if (TOOLS_WAITING_FOR_CONTENT.includes(toolKey(id))) return false;
  const detail = TOOL_DETAILS[toolKey(id)];
  return [detail?.name, detail?.description, ...translated].some(text => text?.toLowerCase().includes(query.trim().toLowerCase()));
};
