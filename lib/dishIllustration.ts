/**
 * Pictures for the illustrated menu when a restaurant has not added its own. Always shown with the
 * word "Illustration" so nobody takes a stock picture for the real dish. Same file on web and mobile.
 */
const BASE = 'https://tavvy.com/images/dishes/';
const plain = (value?: string | null) => (value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** First match wins, so specific dishes come before general ones ("corn dog" before "dog", "waffle fries" before "waffle"). */
const RULES: [RegExp, string][] = [
  // Drinks
  [/\bmock\b|sem alcool|mojito|caipirinha/, 'lime-cooler'],
  [/spritz|ipanema|sex on the beach|jaguar|camboriu|kungaloosh/, 'spritz'],
  [/negroni|old fashioned|destilad|cachaca|whisk/, 'whiskey-cocktail'],
  [/margarita|martini|cosmopolitan|fitzgerald|pina colada|cocktail|coquetel/, 'cocktail'],
  [/cerveja|\bbeers?\b/, 'beer'],
  [/\bvinhos?\b|\bwines?\b|^barolo|prosecco/, 'wine'],
  [/hot (chocolate|cocoa)|chocolate milk/, 'hot-chocolate'],
  [/frappuccino|pumpkin spice/, 'whipped-coffee'],
  [/iced .*(macchiato|coffee|latte)|cold brew/, 'iced-coffee'],
  [/coffee|\bcafe\b|macchiato|\blatte\b|espresso|cappuccino/, 'coffee'],
  [/hot tea/, 'tea'],
  [/smoothie|refresher|parfait/, 'smoothie'],
  [/lemonade|refrigerante|guarana/, 'lemonade'],
  [/water\b/, 'water'],
  [/juice|sucos?\b|orange slush|sunshine delight/, 'orange-juice'],
  [/fountain|frozen (coke|fanta|apple cider)|slush/, 'iced-tea'],
  // Sweets
  [/float|milkshake/, 'milkshake'],
  [/funnel cake|churro/, 'churros'],
  [/sundae/, 'sundae'],
  [/ice cream|gelato|soft serve|dole whip|citrus swirl|cone\b|affogato|sorvete|mickey premium bar|shortcake bar|coconut bar/, 'ice-cream'],
  [/tiramisu/, 'tiramisu'],
  [/panna cotta|mousse|pudding|grey stuff|creme brulee/, 'panna-cotta'],
  [/brownie|fudge/, 'brownie'],
  [/cookie|rice krispie/, 'cookies'],
  [/(candy|caramel) apple/, 'fruit'],
  [/candy|lollipop|lowfat milk/, 'table'],
  [/green beans/, 'greens'],
  [/cinnamon roll/, 'cinnamon-roll'],
  [/doughnut|donut|bombolone/, 'donut'],
  [/croissant|cornetto|sfogliatella|cannoli|cat tail/, 'croissant'],
  [/cobbler|\btart\b|\bpie\b/, 'pie'],
  [/apple pie|strawberr(y|ies)$|mandarin|\bfruit$/, 'fruit'],
  [/cake pop|torta di cioccolato|\bcakes?\b(?!s)(?<!pancake)(?<!crab cake)/, 'chocolate-cake'],
  // Handhelds
  [/corn dog|hot dog|\bdog\b/, 'hot-dog'],
  [/burger|patty melt|x-tudo/, 'burger'],
  [/pizza|flatbread|focaccia farcita/, 'pizza'],
  [/taco|cachapa|tamale|quesadilla|masa/, 'tacos'],
  [/nacho/, 'nachos'],
  [/fries/, 'fries'],
  [/pancake/, 'pancakes'],
  [/(chicken|fruit) waffle|waffle/, 'waffle'],
  [/avocado toast/, 'avocado-toast'],
  [/bruschetta/, 'bruschetta'],
  [/panino|panini/, 'panini'],
  [/sandwich|uncrustables|lobster roll|wrap\b|no pao|o brasileiro/, 'sandwich'],
  // Starters
  [/coxinha|pastelzinho|bolinho|dadinho|tapioca|hush puppies|falafel|carciofi fritti|blooming|spring roll|signature rolls|shu mai|pao de queijo/, 'fried-pastry'],
  [/isca de peixe|calamari|fish platter|peixe frito|tilapia frito|fried fish/, 'fish-fries'],
  [/torresmo|panceta/, 'roast-pork'],
  [/queijo coalho|burrata|cheese sauce/, 'cheese'],
  [/polpette|meatballs?$/, 'meatballs'],
  [/tabua|grelhados mistos|linguica|sausage|paulistinha/, 'grilled-meats'],
  // Pasta and rice
  [/mac (&|and) cheese|macaroni/, 'mac-cheese'],
  [/lasagna/, 'lasagna'],
  [/spaghetti (with |and )?meatballs|spaghetti|espaguete|tagliatelle|noodle|tantanmen/, 'spaghetti'],
  [/scampi|vongole/, 'shrimp-pasta'],
  [/alfredo|pappardelle|gnocchi|cacio/, 'creamy-pasta'],
  [/rigatoni|penne|pasta/, 'penne'],
  [/risotto|canjiquinha/, 'risotto'],
  [/rice bowl|\brice\b|arroz|baiao/, 'rice-bowl'],
  // Soups and salads
  [/tomato soup|bisque|stracciatella/, 'tomato-soup'],
  [/soup|chowder|zuppa|brodo|ribollita|minestrone|acquacotta|caldo|crew stew/, 'soup'],
  [/caesar|cesare/, 'caesar-salad'],
  [/salad|insalata|panzanella|slaw/, 'salad'],
  // Seafood
  [/salmon/, 'salmon'],
  [/moqueca|bobo|curry|concoction/, 'curry'],
  [/shrimp|camarao|gamberi/, 'shrimp'],
  [/fish|peixe|tilapia|branzino|tonno|tuna|catch of the day|cioppino|bacalhau/, 'fish'],
  // Eggs and breakfast
  [/acai|yogurt|avena|oat/, 'yogurt-bowl'],
  [/frittata|omelette|uova|\beggs?\b|ovos|breakfast buffet/, 'eggs'],
  // Meat and poultry
  [/(chicken|frango) (strips|nuggets|tenders)|nuggets|tenders|crispy chicken/, 'chicken-strips'],
  [/parmigiana|parmesan|milanes/, 'breaded-cutlet'],
  [/marsala/, 'chicken-skillet'],
  [/fried chicken/, 'fried-chicken'],
  [/chicken|frango|pollo|galinha|turkey/, 'roast-chicken'],
  [/\bribs\b|costolette/, 'ribs'],
  [/pork|maiale|porchetta|lombo|\bham\b|saltimbocca/, 'roast-pork'],
  [/feijoada|ossobuco|osso buco|brasato|chili\b|braised|escondidinho|beans|feijao/, 'stew'],
  [/picanha|tagliata|bistecca/, 'sliced-steak'],
  [/prego|filetto|new york/, 'steak-fries'],
  [/steak|costata|carpaccio|vitello/, 'steak'],
  [/bife|carne|beef|manzo/, 'steak-plate'],
  // Sides
  [/spinaci|vegetables|verdure|endive/, 'greens'],
  [/bread|pao\b|focaccia/, 'bread'],
];
/** Used only when the dish name says nothing, from the menu section it is in. */
const SECTIONS: [RegExp, string][] = [
  [/caipirinha|coquetei|cocktail/, 'cocktail'], [/drink|bebida|beverage/, 'lemonade'], [/dessert|dolci|sobremesa|sweet/, 'sundae'],
  [/soup|sopa|zuppe/, 'soup'], [/salad|insalate/, 'salad'], [/grill|bistecca/, 'grilled-meats'], [/pasta/, 'pasta'], [/burger|sandu/, 'sandwich'], [/pescador|seafood|pesce/, 'fish'],
];
const find = (rules: [RegExp, string][], text: string) => rules.find(([pattern]) => pattern.test(text))?.[1];
export function dishIllustration(name: string, section?: string | null): string {
  return BASE + (find(RULES, plain(name)) || find(SECTIONS, plain(section)) || 'table') + '.webp';
}
/** Stock photo links saved on some menus are pictures of other food, so they never count as the restaurant's own photo. */
export const isStockPhoto = (url?: string | null) => /^https?:\/\/(images|plus)\.unsplash\.com\//i.test(url || '');
export interface DishPicture { url: string; illustration: boolean }
export function dishPicture(item: { name: string; image_url?: string | null; category_name?: string | null }): DishPicture {
  if (item.image_url && !isStockPhoto(item.image_url)) return { url: item.image_url, illustration: false };
  return { url: dishIllustration(item.name, item.category_name), illustration: true };
}
