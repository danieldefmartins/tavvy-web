import { coreForCategory, EvidenceSubject, normalizeEvidenceText, SERIOUS_ISSUE } from './placeEvidence';
import type { ReviewSection, ReviewTileKey, ReviewTopic } from './placeReviewSummary';

/**
 * The short answer shown instead of stars: what a place is about, and whether it suits
 * what someone is looking for. Everything here is worked out from the counted reviews on
 * every read, so it follows new, edited and removed reviews. Shared with mobile.
 */
export const ANSWER_MIN_PEOPLE = 10;
const MIN_MENTIONS = 3;

export type AnswerFactKind = 'known' | 'feels' | 'care';
export interface AnswerFact { kind: AnswerFactKind; section: ReviewTileKey; topic: ReviewTopic }
export type AnswerVerdict = 'yes' | 'careful' | 'early' | 'unknown';
export interface AnswerNeed { id: string; label: string; verdict: AnswerVerdict; yes?: ReviewTopic; concern?: ReviewTopic }
export interface PlaceAnswer { people: number; early: boolean; sentence?: string; facts: AnswerFact[]; needs: AnswerNeed[] }

type Aspect = { label: string; yes: RegExp; no: RegExp };
/** `yes` is only ever tested on praise and atmosphere, `no` only on concerns. */
export const ANSWER_ASPECTS: Record<string, Aspect> = {
  food: { label: 'Good food', yes: /\b(great|amazing|delicious|good|excellent|tasty|fresh|authentic|perfect) (food|flavors?|flavou?rs?|ingredients|pasta|pizza|sushi|seafood|steaks?|tacos?|bbq|burgers?|meal|dishes)\b|^(delicious|authentic|flavou?rful)$/, no: /\b(bland|undercooked|overcooked|burnt|stale|soggy|greasy|cold food|food came cold|bad taste|inconsistent food|bad food|poor food|tasteless|dry meat)\b/ },
  coffee: { label: 'Good coffee', yes: /\b(coffee|espresso|latte|cold brew)\b/, no: /\b(bitter|burnt|weak|bad|bland|lukewarm|cold) (coffee|espresso)\b|^(bitter|lukewarm)$/ },
  drinks: { label: 'Good drinks', yes: /\b(cocktails?|drinks|beer|wine list|wine selection)\b/, no: /\b(watered down|weak drinks|bad drinks|limited drinks|warm beer)\b/ },
  quiet: { label: 'Quiet', yes: /\b(quiet|peaceful|calm|restful)\b/, no: /\b(noisy|loud|noise|thin walls)\b/ },
  seats: { label: 'A place to sit', yes: /\b(plenty of seating|lots of seating|comfortable seating|comfy seating|good seating)\b/, no: /\b(limited seating|few seats|no seating|small space|hard to find (a )?seat|not enough seat\w*|cramped)\b/ },
  wifi: { label: 'Good Wi-Fi', yes: /\b(wi ?fi)\b/, no: /\b(wi ?fi)\b/ },
  fast: { label: 'Fast service', yes: /\b((fast|quick)(?! (wi ?fi|paced|casual|lube|speed|& casual))|short wait|no wait|efficient)\b/, no: /\b(slow (service|kitchen|pumps|response|to respond)|very slow|long (wait|checkout |security )?(lines?|waits?|queues?)|long wait)\b/ },
  value: { label: 'Fair prices', yes: /\b(good value|great value|fair pric\w+|reasonable|affordable|good price\w*|great price\w*|budget friendly)\b/, no: /\b(expensive(?! parking)|overpriced|pricey|poor value|high (fuel )?(prices?|cost)|not worth the price|portions don['’ ]?t match price)\b/ },
  parking: { label: 'Easy parking', yes: /\b(easy parking|free parking|good parking|ample parking|plenty of parking|great parking)\b/, no: /\bparking\b/ },
  clean: { label: 'Clean', yes: /\b(clean|spotless|well maintained)\b/, no: /\b(dirty|unclean|needs cleaning|not clean|filthy|poorly maintained|cleanliness)\b/ },
  staff: { label: 'Friendly people', yes: /\b(friendly (staff|service|hosts?|owner|bartenders?|crew|cast|team)|helpful staff|welcoming|attentive service|great service|excellent service)\b/, no: /\b(rude|unfriendly|poor service|bad service|unhelpful)\b/ },
  kids: { label: 'Good for kids', yes: /\b(kids?|family|families|all ages)\b(?! (owned|style|practice))/, no: /\b(not (for |good for )?(kids?|kid friendly|family friendly)|adults only|no kids menu|not for small kids|not stroller friendly)\b/ },
  groups: { label: 'Good for groups', yes: /\bgroups?\b/, no: /\b(not (good )?for groups|small tables)\b/ },
  dates: { label: 'Date night', yes: /\b(dates?|date night|date spot|romantic)\b/, no: /^$/ },
  work: { label: 'Working', yes: /\b(perfect for work|work friendly|laptop friendly|study spot)\b/, no: /\b(no outlets|no laptops?|laptops? not)\b/ },
  pets: { label: 'Pets welcome', yes: /\b(pet|dog) friendly\b/, no: /\b(no pets|no dogs|not (pet|dog) friendly)\b/ },
  outside: { label: 'Outdoor seats', yes: /\b(outdoor seating|outdoor dining|patio|rooftop)\b/, no: /\bno outdoor seating\b/ },
  sleep: { label: 'Good sleep', yes: /\b(comfortable beds?|comfy beds?|great beds?|good sleep|slept well|restful|quiet rooms?)\b/, no: /\b(uncomfortable beds?|bad beds?|hard beds?|thin walls)\b/ },
  breakfast: { label: 'Good breakfast', yes: /\bbreakfast\b/, no: /\bbreakfast\b/ },
  quality: { label: 'Quality work', yes: /\b(quality work|great work|excellent work|skilled|craftsmanship|attention to detail|great results?|great haircuts?)\b/, no: /\b(poor quality|inconsistent (quality|results)|missed details|unfinished work|left a mess|poor work|bad work|sloppy|unprofessional|poor results?|bad results?)\b/ },
  price: { label: 'Clear prices', yes: /\b(fair pric\w+|transparent pric\w+|honest pric\w+|upfront pric\w+|clear pric\w+|no hidden fees|no surprise\w*|transparent)\b/, no: /\b(hidden fees?|surprise bills?|surprise fees?|overcharg\w+|billing (issues?|surprises?)|unexpected costs?|hidden costs?|overcharges?|not transparent|unclear extra charges)\b/ },
  time: { label: 'On time', yes: /\b(on time|punctual|on schedule|quick response|short wait)\b/, no: /\b(late|delays?|delayed|no shows?|long wait|behind schedule|runs late|missed deadlines?|no show issues|slow to respond|slow response|very slow)\b/ },
  explains: { label: 'Explains things', yes: /\b(explains?|good communicat\w+|great communicat\w+|excellent communicat\w+|listens?|good listener|clear communicat\w+)\b/, no: /\b(poor communicat\w+|bad communicat\w+|didn['’ ]?t listen|doesn['’ ]?t listen|rushed|unclear options|confusing process|hard to reach|unresponsive)\b/ },
  gentle: { label: 'Gentle', yes: /\b(gentle|painless|caring|patient)\b/, no: /\b(rough handling|painful)\b/ },
  honest: { label: 'Honest', yes: /\b(honest|trustworthy|no upsell\w*|integrity)\b/, no: /\b(upsell\w*|pushy|dishonest|hard sell)\b/ },
  thrill: { label: 'Thrills', yes: /\b(thrill\w*|adrenaline|exciting)\b/, no: /^$/ },
  line: { label: 'Short line', yes: /\b(short waits?|short lines?|no wait|fast pass|quick lines?)\b/, no: /\b(long waits?|long lines?|long queues?)\b/ },
  smooth: { label: 'A smooth ride', yes: /\bsmooth ride\b/, no: /\b(rough ride|motion sickness)\b/ },
  theming: { label: 'Great theming', yes: /\b(well themed|theming|immersive)\b/, no: /\bpoor(ly)? them\w+\b/ },
  access: { label: 'Accessible', yes: /\b(wheelchair|accessible)\b/, no: /\b(not accessible|inaccessible|no wheelchair|poor accessibility|accessibility)\b/ },
  safe: { label: 'Feels safe', yes: /\b(safe|well lit|secure)\b/, no: /\b(unsafe|sketchy|poor lighting|poorly lit|security concerns?|safety|unsafe areas|pickpocket risk)\b/ },
  stocked: { label: 'Well stocked', yes: /\b(well stocked|stocked|soap)\b/, no: /\b(no (soap|toilet paper|paper towels?|supplies)|out of (soap|supplies))\b/ },
  selection: { label: 'Good selection', yes: /\b(selection|variety|well stocked)\b/, no: /\b(limited selection|out of stock|poor selection|limited stock|small collection|limited menu)\b/ },
  sites: { label: 'Level sites', yes: /\blevel sites?\b/, no: /\b(unlevel|uneven)\b/ },
  hookups: { label: 'Good hookups', yes: /\bhookups?\b/, no: /\b(poor hookups?|no hookups?|weak power|low (water )?pressure)\b/ },
  signal: { label: 'Cell signal', yes: /\b(cell (signal|service)|good signal)\b/, no: /\b(cell (signal|service)|no signal|weak signal|poor signal)\b/ },
  trails: { label: 'Good trails', yes: /\btrails?\b/, no: /\btrails?\b/ },
  views: { label: 'Great views', yes: /\b(views?|scenery|scenic)\b/, no: /^$/ },
  crowds: { label: 'Not crowded', yes: /\b(not crowded|uncrowded|never crowded)\b/, no: /\b(crowded|overcrowded|packed|full\/busy)\b/ },
};

/** What people usually want to know, by the kind of place. Keys are coreForCategory labels. */
const NEEDS: Record<string, string[]> = {
  'The food': ['food', 'fast', 'value', 'quiet', 'kids', 'groups', 'dates', 'outside', 'parking', 'staff'],
  'The coffee & food': ['coffee', 'quiet', 'seats', 'wifi', 'work', 'fast', 'outside', 'value', 'staff'],
  'The drinks': ['drinks', 'groups', 'dates', 'quiet', 'value', 'staff', 'fast', 'parking'],
  'The night out': ['drinks', 'groups', 'value', 'staff', 'crowds', 'dates', 'parking'],
  'The sleep': ['sleep', 'clean', 'quiet', 'breakfast', 'parking', 'wifi', 'kids', 'pets', 'value'],
  'The campsite': ['sites', 'hookups', 'quiet', 'clean', 'signal', 'wifi', 'pets', 'kids'],
  'The stay': ['sites', 'hookups', 'quiet', 'clean', 'signal', 'wifi', 'pets', 'kids'],
  'The overnight stay': ['sites', 'quiet', 'safe', 'signal', 'clean'],
  'The facilities': ['clean', 'stocked', 'safe', 'access', 'line'],
  'The ride experience': ['thrill', 'line', 'smooth', 'theming', 'kids'],
  'The attractions': ['thrill', 'line', 'kids', 'value', 'clean', 'staff', 'food'],
  'The outdoor experience': ['trails', 'views', 'quiet', 'crowds', 'clean', 'kids', 'pets', 'parking'],
  'The beach experience': ['views', 'crowds', 'clean', 'kids', 'pets', 'parking'],
  'The work': ['quality', 'price', 'time', 'explains', 'clean', 'honest'],
  'The result': ['quality', 'time', 'explains', 'clean', 'value', 'staff'],
  'The care': ['explains', 'gentle', 'time', 'price', 'clean', 'staff'],
  'The real estate service': ['explains', 'honest', 'time', 'staff'],
  'The shopping experience': ['selection', 'value', 'staff', 'clean', 'parking', 'fast'],
  'The travel experience': ['line', 'clean', 'staff', 'food', 'seats', 'wifi', 'access'],
  'The onboard experience': ['food', 'sleep', 'quiet', 'clean', 'kids', 'staff'],
  'The pool': ['clean', 'views', 'crowds', 'kids', 'quiet', 'staff'],
  'The lounge': ['food', 'quiet', 'seats', 'wifi', 'crowds', 'clean', 'staff'],
  'The show': ['views', 'kids', 'line', 'seats', 'value'],
  'The pet care': ['gentle', 'clean', 'staff', 'time', 'value'],
};
const DEFAULT_NEEDS = ['staff', 'fast', 'clean', 'value', 'explains', 'kids', 'parking', 'access'];

/** Atmosphere words that read naturally in "A calm coffee shop". Everything else stays out of the sentence. */
const FEELINGS: Record<string, string> = {
  quiet: 'quiet', peaceful: 'peaceful', 'quiet retreat': 'quiet', cozy: 'cozy', 'cozy & intimate': 'cozy', intimate: 'intimate', casual: 'casual', chill: 'relaxed', 'chill & relaxing': 'relaxed', relaxing: 'relaxing', 'relaxing getaway': 'relaxing', 'zen & relaxing': 'relaxing',
  lively: 'lively', 'lively & energetic': 'lively', 'buzzy & energetic': 'lively', 'fun & lively': 'lively', bustling: 'bustling', 'high energy': 'lively', trendy: 'trendy', 'trendy spot': 'trendy', hipster: 'trendy', upscale: 'upscale', classy: 'classy', luxury: 'luxury', luxurious: 'luxurious', romantic: 'romantic', 'romantic getaway': 'romantic', candlelit: 'candlelit',
  modern: 'modern', 'modern & sleek': 'modern', contemporary: 'modern', rustic: 'rustic', 'rustic & natural': 'rustic', 'rustic feel': 'rustic', historic: 'historic', 'historic charm': 'historic', vintage: 'vintage', classic: 'classic', 'old school': 'old-school', 'bright & airy': 'bright', artsy: 'artsy', minimalist: 'minimalist', nostalgic: 'nostalgic', adventurous: 'adventurous', immersive: 'immersive', interactive: 'interactive',
  'warm & welcoming': 'welcoming', friendly: 'friendly', approachable: 'approachable', patient: 'patient', professional: 'professional', straightforward: 'straightforward', 'detail oriented': 'careful', 'family friendly': 'family-friendly', 'kid friendly': 'kid-friendly', 'pet friendly': 'pet-friendly', 'secluded & private': 'secluded', 'loud & fun': 'loud, fun',
};
const PURPOSES: [RegExp, string][] = [
  [/^(perfect for work|work friendly|laptop friendly)$/, 'working'], [/^study spot$/, 'studying'],
  [/^(great for dates|good for dates|perfect date spot|date night|date night perfect)$/, 'date nights'],
  [/^(good for groups|great for groups)$/, 'groups'], [/^(great for business meals|business meals)$/, 'business meals'],
  [/^(good for kids|great for kids|kid friendly)$/, 'kids'], [/^(family friendly|fun for all ages|family fun)$/, 'families'],
  [/^special occasion$/, 'special occasions'], [/^(business|business hotel)$/, 'work trips'], [/^big rig friendly$/, 'big rigs'], [/^beginner friendly$/, 'beginners'],
];
const NATIONAL = /^(italian|mexican|chinese|japanese|thai|indian|korean|vietnamese|mediterranean|greek|french|brazilian|american|spanish|turkish|lebanese|cuban|peruvian|ethiopian|german|irish|portuguese|filipino|caribbean|asian)\b/;
const HEAD_NOUN = /\b(restaurant|pizzeria|diner|bistro|steakhouse|bakery|cafe|café|coffee shop|food truck|hotel|motel|inn|resort|bar|pub|brewery|winery|lounge|nightclub|museum|gallery|theater|theatre|zoo|aquarium|park|beach|campground|rv park|gym|salon|barbershop|spa|dentist|clinic|pharmacy|hospital|contractor|plumber|electrician|roofer|painter|landscaper|car wash|gas station|laundromat|library|school|church|airport|ride|roller coaster|theme park|supermarket|grocery store|bookstore|clothing store|shoe store|store|restroom)$/;
const NOUNS: Record<string, string> = {
  restaurant: 'restaurant', restaurants: 'restaurant', cafe: 'coffee shop', cafes: 'coffee shop', hotel: 'hotel', hotels: 'hotel', lodging: 'place to stay', bar: 'bar', nightlife: 'night out', 'rv camping': 'campground', park: 'park', beauty: 'salon', fitness: 'gym', restroom: 'restroom', airport: 'airport', 'theme park ride': 'ride', ride: 'ride', rides: 'ride', 'home services': 'home service', shopping: 'store',
  bbq: 'BBQ restaurant', pizza: 'pizza place', seafood: 'seafood restaurant', burgers: 'burger place', 'food truck': 'food truck', steakhouse: 'steakhouse',
};

const leaf = (value?: string | null) => normalizeEvidenceText((value || '').split('>').at(-1)!.replace(/[\[\]'"]/g, ''));
export function placeNoun(subject?: EvidenceSubject): string | undefined {
  const values = typeof subject === 'string' ? [subject] : [subject?.subcategory, subject?.category];
  for (const value of values) {
    const key = leaf(value);
    if (!key) continue;
    const noun = NOUNS[key] || (HEAD_NOUN.test(key) ? key : NATIONAL.test(key) && !key.includes(' ') ? `${key} restaurant` : undefined);
    if (noun) return noun.replace(NATIONAL, word => word[0].toUpperCase() + word.slice(1)).replace(/^(rv|bbq)\b/i, word => word.toUpperCase());
  }
  return undefined;
}

const text = (topic: ReviewTopic) => normalizeEvidenceText(topic.label);
const most = (topics: ReviewTopic[]) => topics.reduce<ReviewTopic | undefined>((best, topic) => !best || topic.count > best.count ? topic : best, undefined);
/** A store type such as "Wine Bar" is a fact about the place, not how it feels. */
const TYPE_WORD = /\b(bar|store|shop|museum|clinic|gym|club|box|studio|dealership|daycare|salon|spa|center|centre|firm|practice|school|company|airport|hub|preserve|park|market|hotel|tutor|lessons|venue|stop|room|spot|facility|property|parks?|provider)$/;

export function buildPlaceAnswer(sections: ReviewSection[], people: number, subject?: EvidenceSubject, leads: { main?: string; good?: string; vibe?: string } = {}): PlaceAnswer {
  const topics = (key: ReviewTileKey) => sections.find(section => section.key === key)?.topics || [];
  const praise = topics('main').filter(topic => topic.tone !== 'concern');
  const good = topics('good');
  const vibe = topics('vibe');
  // Only the last six months count here; older reports stay in the full list with their date.
  const concerns = [...topics('main').filter(topic => topic.tone === 'concern'), ...topics('headsup')].filter(topic => !topic.older)
    .sort((a, b) => Number(SERIOUS_ISSUE.test(text(b))) - Number(SERIOUS_ISSUE.test(text(a))) || b.count - a.count);
  const lead = (list: ReviewTopic[], label?: string) => {
    const top = most(list), held = list.find(topic => topic.label === label);
    return top && held && top.count - held.count < 2 ? held : top;
  };
  const mainTop = lead(praise, leads.main), goodTop = lead(good, leads.good);
  // The core experience leads unless people clearly come for something else.
  const known = mainTop && (!goodTop || mainTop.count * 2 >= goodTop.count) ? { section: 'main' as const, topic: mainTop } : goodTop && { section: 'good' as const, topic: goodTop };
  const feeling = lead(vibe.filter(topic => topic.label !== known?.topic.label && !TYPE_WORD.test(text(topic))), leads.vibe);
  const facts: AnswerFact[] = [
    ...(known ? [{ kind: 'known' as const, ...known }] : []),
    ...(feeling ? [{ kind: 'feels' as const, section: 'vibe' as const, topic: feeling }] : []),
    ...(concerns[0] ? [{ kind: 'care' as const, section: topics('headsup').includes(concerns[0]) ? 'headsup' as const : 'main' as const, topic: concerns[0] }] : []),
  ];
  const early = people < ANSWER_MIN_PEOPLE;
  const positives = [...praise, ...good, ...vibe];
  const needs = (NEEDS[coreForCategory(subject).label] || DEFAULT_NEEDS).map((id): AnswerNeed => {
    const aspect = ANSWER_ASPECTS[id];
    // One word per side, never a sum: the same person may have tapped several.
    const yes = most(positives.filter(topic => aspect.yes.test(text(topic))));
    const concern = most(concerns.filter(topic => aspect.no.test(text(topic))));
    const up = yes?.count || 0, down = concern?.count || 0;
    const verdict: AnswerVerdict = !up && !down ? 'unknown' : early || Math.max(up, down) < MIN_MENTIONS ? 'early' : down * 2 > up ? 'careful' : 'yes';
    return { id, label: aspect.label, verdict, ...(yes ? { yes } : {}), ...(concern ? { concern } : {}) };
  });
  // Keep the usual order, but wants nobody has mentioned go last.
  needs.sort((a, b) => Number(a.verdict === 'unknown') - Number(b.verdict === 'unknown'));
  return { people, early, facts, needs: needs.slice(0, 8), ...(early ? {} : sentenceFor(positives, feeling, people, subject)) };
}

function sentenceFor(positives: ReviewTopic[], feeling: ReviewTopic | undefined, people: number, subject?: EvidenceSubject): { sentence?: string } {
  const noun = placeNoun(subject);
  if (!noun) return {};
  // One in five people is the least that can speak for a whole place.
  const enough = Math.max(MIN_MENTIONS, Math.ceil(people / 5));
  const adjective = feeling && feeling.count >= enough ? FEELINGS[text(feeling)] : undefined;
  let purpose: string | undefined, votes = enough - 1;
  for (const topic of positives) {
    const match = PURPOSES.find(([pattern]) => pattern.test(text(topic)))?.[1];
    if (match && topic.count > votes) { purpose = match; votes = topic.count; }
  }
  if (purpose && adjective && ((/famil|kid/.test(adjective) && /famil|kid/.test(purpose)) || (adjective === 'romantic' && purpose === 'date nights'))) purpose = undefined;
  if (!adjective && !purpose) return {};
  const words = `${adjective ? `${adjective} ` : ''}${noun}`;
  return { sentence: `${/^([aeiou]|RV)/i.test(words) ? 'An' : 'A'} ${words}${purpose ? ` for ${purpose}` : ''}.` };
}
