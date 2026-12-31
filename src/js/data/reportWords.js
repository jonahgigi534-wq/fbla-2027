/**
 * The words the report assistant listens for, and the questions it suggests.
 */

/** Words that show what a question wants, checked in this order. */
export const REPORT_TOPICS = [
  {
    id: 'stock',
    pattern:
      /\b(?:stock|inventory|restock|reorder|sold out|run(?:ning)? (?:low|out)|almost out|low on|make more|bake more)\b/,
  },
  {
    id: 'why',
    pattern: /\b(?:why|reason|cause|caused|behind|what changed|what happened to|explain)\b/,
  },
  {
    id: 'moves',
    pattern:
      /\b(?:grew|grow|growing|growth|fell|falling|fall|dropped|dropping|drop|rose|rising|rise|trending|improved|improving|declined|declining|gained|lost ground|moved)\b/,
  },
  {
    id: 'summary',
    pattern:
      /\b(?:miss|missed|summary|summarize|sum up|recap|overview|highlights|stands? out|whats new|whats happening|happened|know about|how (?:are|is|was|were|did) (?:we|it|things|business|everything)(?: all)? (?:doing|going|do|go))\b/,
  },
];

/** Words that ask for the top or the bottom of a list. */
export const TOP_WORDS =
  /\b(?:best|top|most|highest|biggest|busiest|strongest|largest|favorite|popular|peak|busy|rush|leading|first|sells?|sellers?)\b/;
export const BOTTOM_WORDS =
  /\b(?:worst|least|lowest|slowest|weakest|bottom|quietest|quiet|slow|fewest|poorest|smallest|last place)\b/;

/** What each measure is called. The first one found is used. */
export const METRIC_WORDS = [
  { id: 'averageOrder', pattern: /\b(?:average|avg|per order|typical order|order size|ticket)\b/ },
  {
    id: 'revenue',
    pattern:
      /\b(?:revenue|money|made|make|makes|making|earn|earned|earning|earnings|income|dollars|took in|bring in|brought in|sales)\b/,
  },
  {
    id: 'units',
    pattern: /\b(?:items sold|units?|how many .*(?:sold|sell)|sold|sell|sells|selling|sellers?)\b/,
  },
  {
    id: 'orders',
    pattern: /\b(?:orders?|busy|busiest|customers|traffic|quiet|quietest|slow|slowest|rush)\b/,
  },
];

/** What each way of splitting the report is called. */
export const GROUP_WORDS = [
  { id: 'hour', pattern: /\b(?:hours?|time of day|what time|times?|rush|peak)\b/ },
  {
    id: 'weekday',
    pattern:
      /\b(?:days? of the week|weekdays?|weekends?|(?:which|what) days?|busiest day|slowest day|quietest day)\b/,
  },
  {
    id: 'day',
    pattern: /\b(?:best day|worst day|single day|biggest day|record|which date|what date)\b/,
  },
  { id: 'week', pattern: /\b(?:which|what|best|worst|busiest) weeks?\b/ },
  { id: 'orderType', pattern: /\b(?:order types?|types? of orders?|kinds? of orders?)\b/ },
  { id: 'location', pattern: /\b(?:restaurants?|locations?|stores?|branch|branches|place)\b/ },
  { id: 'category', pattern: /\b(?:category|categories|section|sections|part of the menu)\b/ },
  {
    id: 'item',
    pattern:
      /\b(?:items?|dish|dishes|sellers?|sells?|selling|menu|food|products?|popular|favorite)\b/,
  },
];

/** What each order type is called. */
export const ORDER_TYPE_WORDS = [
  { id: 'pickup', pattern: /\b(?:pickups?|pick ups?|picked up|takeout|take out|to go)\b/ },
  { id: 'delivery', pattern: /\b(?:delivery|deliveries|delivered)\b/ },
  { id: 'dine-in', pattern: /\b(?:dine ins?|dining in|dined in|eat in|eating in)\b/ },
];

/** Words the speller must leave alone, since none of them is on the menu. */
export const REPORT_VOCABULARY = `
  stock inventory restock reorder running low out why reason cause behind changed happened explain
  grew grow growing growth fell falling fall dropped dropping drop rose rising rise trending
  improved improving declined declining gained moved miss missed summary summarize recap overview
  highlights stand stands whats business doing going everything best top most highest biggest
  busiest strongest largest favorite popular peak busy rush leading sells sell seller sellers
  worst least lowest slowest weakest bottom quietest quiet slow fewest poorest smallest average
  typical size ticket revenue money made make makes making earn earned earning earnings income
  dollars took bring brought sales sale items item units unit sold selling orders order customers
  traffic hour hours time times day days week weeks weekday weekdays weekend weekends month months
  date record type types kind kinds restaurant restaurants location locations store stores branch
  branches place places category categories section sections part menu dish dishes product products
  food pickup pickups takeout delivery deliveries delivered dine dining eating today tonight
  yesterday last past previous this during since versus compare compared than period before report
  numbers figures total totals overall everywhere across january february march april may june july
  august september october november december sunday monday tuesday wednesday thursday friday
  saturday sundays mondays tuesdays wednesdays thursdays fridays saturdays two three four which
  worse better down up share percent customer names name phone email weather staff forecast predict
  next tomorrow profit cost costs employees hire should could would joke hello thanks thank please
`
  .trim()
  .split(/\s+/);

/** Questions offered as buttons, each worded so it always gets an answer. */
export const REPORT_SUGGESTIONS = [
  'Why did revenue change?',
  'What sells best?',
  'When are we busiest?',
  'Which restaurant is slowest?',
  'What is running low?',
  'What stands out?',
];
