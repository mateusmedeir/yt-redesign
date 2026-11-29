const MENTIONS = /@\S+/gu
const BIDI_MARKS = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g

const NUMBER = String.raw`\p{Nd}+(?:[.,'’\u00a0\u202f\u066b\u066c]\p{Nd}+)*`
const FRACTION_ENDING = /(?:\u066b\p{Nd}+|[.,'’\u00a0\u202f\u066c]\p{Nd}{1,2})$/u

const SPACED_OR_ATTACHED_WORD_MAGNITUDE = [
  String.raw`(?:mila|mil|mijë|ming|tuh|hilj|tūkst|tsd|tys|tis|tn|t|þ|rb|jt|lakh|crore|cr|[kmbelnjg])\.?`,
  String.raw`(?:mill|milj|mio|mia|mi|mln|mn|tr|mljrd|mlrd|mlr|mld|mjd|mrd|mr|md|mm|ma|bn|bi)\.?`,
  String.raw`(?:тыс|тис|хиљ|хил|илј|миң|мың|мян|милј|мил|млрд|млд|млн|м|сая|тэрбум|χιλ|εκ|δισ)\.?`,
  String.raw`(?:հզր|մլրդ|մլն|ათ|მლრდ|მლნ)\.?|ሺ|ሚ|ቢ|אלף`,
  'ألف|آلاف|مليون|مليار|هزار|میلیون|میلیارد|ہزار|لاکھ|کروڑ|ارب',
  String.raw`ह(?:ज\u093c?|\u095b)ार|लाख|करो(?:ड\u093c?|\u095c)|कोटी|अब्ज|अरब|क॰|अ॰|ह`,
  String.raw`হাজাৰ|হাজার|হা|লাখ|লা|কোটি|কো|নিযুত|শঃ\s?কোঃ`,
  String.raw`ਹ(?:ਜ\u0a3c?|\u0a5b)ਾਰ|ਲੱਖ|ਕਰੋੜ|ਅਰਬ|હજાર|લાખ|કરોડ|અબજ`,
  'ହ|ନି|ବି|லட்சம்|கோடி|ஆ|மி|பி|వే|మి|బి|ಸಾ|ಮಿ|ಬಿ',
].join('|')
const UNSPACED_SCRIPT_MAGNITUDE = [
  '[万萬亿億兆천만억]',
  'พัน|หมื่น|แสน|ล้าน|ພັນ|ລ້ານ|ຕື້|ពាន់|លាន|ប៊ីលាន',
  'ထောင်|သောင်း|သိန်း|သန်း|ကုဋေ|ဋေ',
].join('|')
const LEADING_MAGNITUDE = String.raw`(?<![\p{L}\p{M}])(?:elfu|ද|මි|බි)`

const REPLY_COUNT = new RegExp(
  String.raw`(?<leading>${LEADING_MAGNITUDE}\s?)?(?<number>${NUMBER})(?<trailing>\s?(?:(?:${SPACED_OR_ATTACHED_WORD_MAGNITUDE})(?![\p{L}\p{M}])|${UNSPACED_SCRIPT_MAGNITUDE}))?`,
  'iu',
)

export function parseReplyCount(
  text: string | null | undefined,
): string | null {
  if (!text) return null

  const label = text.replace(BIDI_MARKS, '').replace(MENTIONS, ' ')
  const match = label.match(REPLY_COUNT)
  if (!match?.groups) return null

  const { leading, number = '', trailing } = match.groups
  const isBareFraction = !leading && !trailing && FRACTION_ENDING.test(number)
  return isBareFraction ? null : match[0]
}
