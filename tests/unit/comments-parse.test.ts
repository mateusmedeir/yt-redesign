// @vitest-environment node
import { describe, expect, it } from 'vitest'

import { parseReplyCount } from '../../src/features/comments/parse'

describe('parseReplyCount', () => {
  it.each([
    ['12 replies', '12'],
    ['1 reply', '1'],
    ['\n  985 replies\n  ', '985'],
    ['Ver 12 respostas', '12'],
    ['1,234 replies', '1,234'],
    ['1\u202f234 réponses', '1\u202f234'],
    ['1.2K replies', '1.2K'],
    ['1,5 mil respostas', '1,5 mil'],
    ['1,5\u00a0mil respuestas', '1,5\u00a0mil'],
    ['1,2 M de respuestas', '1,2 M'],
    ['1,2 Mio. Antworten', '1,2 Mio.'],
    ['1,2 тыс. ответов', '1,2 тыс.'],
    ['3 件の返信', '3'],
    ['返信 1.2万 件', '1.2万'],
    ['查看12条回复', '12'],
    ['답글 1.5천개', '1.5천'],
    ['١٢ ردًا', '١٢'],
    ['\u200f12\u200f תגובות', '12'],
    ['\u202b985\u202c תגובות', '985'],
    ['2 Mr yanıt', '2 Mr'],
    ['48 லட்சம் பதில்கள்', '48 லட்சம்'],
    ['2 கோடி பதில்கள்', '2 கோடி'],
  ])('reads the count of %j as %j', (label, count) => {
    expect(parseReplyCount(label)).toBe(count)
  })

  it.each([
    ['3 messages', '3'],
    ['2 komentarze', '2'],
    ['4 bình luận', '4'],
  ])(
    'does not take the first letters of a word in %j as a magnitude',
    (label, count) => {
      expect(parseReplyCount(label)).toBe(count)
    },
  )

  it.each([
    ['uk', '1,2 тис. відповідей', '1,2 тис.'],
    ['uk', '2 тис. відповідей', '2 тис.'],
    ['uk', '1,2 млрд відповідей', '1,2 млрд'],
    ['bg', '1,2 хил. отговора', '1,2 хил.'],
    ['sr', '2 хиљ. одговора', '2 хиљ.'],
    ['mk', '2 илј. одговори', '2 илј.'],
    ['kk', '2 мың жауап', '2 мың'],
    ['ky', '2 миң жооп', '2 миң'],
    ['mn', '2 мян хариулт', '2 мян'],
    ['mn', '1.2 сая хариулт', '1.2 сая'],
    ['ar', '١٫٢ ألف رد', '١٫٢ ألف'],
    ['ar', '5 آلاف رد', '5 آلاف'],
    ['ar', '1.2 مليون رد', '1.2 مليون'],
    ['ar', '2 مليار رد', '2 مليار'],
    ['fa', '۱٫۲ هزار پاسخ', '۱٫۲ هزار'],
    ['ur', '2 ہزار جوابات', '2 ہزار'],
    ['he', '2 אלף תגובות', '2 אלף'],
    ['hi', '1.2 हज़ार जवाब', '1.2 हज़ार'],
    ['hi', '2 ह\u095bार जवाब', '2 ह\u095bार'],
    ['hi', '12 लाख जवाब', '12 लाख'],
    ['hi', '1.2 अ॰ जवाब', '1.2 अ॰'],
    ['mr', '२ ह प्रत्युत्तरे', '२ ह'],
    ['bn', '১.২ হা উত্তর', '১.২ হা'],
    ['pa', '2 ਹਜ਼ਾਰ ਜਵਾਬ', '2 ਹਜ਼ਾਰ'],
    ['gu', '2 હજાર જવાબો', '2 હજાર'],
    ['ta', '1.2ஆ பதில்கள்', '1.2ஆ'],
    ['te', '1.2వే ప్రత్యుత్తరాలు', '1.2వే'],
    ['kn', '1.2ಸಾ ಪ್ರತ್ಯುತ್ತರಗಳು', '1.2ಸಾ'],
    ['th', '1.2 พัน การตอบกลับ', '1.2 พัน'],
    ['th', '2 ล้านรายการ', '2 ล้าน'],
    ['lo', '2 ພັນ ຄຳຕອບ', '2 ພັນ'],
    ['km', '1.2ពាន់ការឆ្លើយតប', '1.2ពាន់'],
    ['my', 'ပြန်စာ ၂ ထောင်', '၂ ထောင်'],
    ['vi', '1,2 N phản hồi', '1,2 N'],
    ['vi', '2 Tr phản hồi', '2 Tr'],
    ['sv', '1,2 tn svar', '1,2 tn'],
    ['sv', '2 md svar', '2 md'],
    ['da', '1,2 t svar', '1,2 t'],
    ['da', '2 mia. svar', '2 mia.'],
    ['fi', '1,2 t. vastausta', '1,2 t.'],
    ['fi', '2 milj. vastausta', '2 milj.'],
    ['hu', '1,2 E válasz', '1,2 E'],
    ['el', '1,2 χιλ. απαντήσεις', '1,2 χιλ.'],
    ['el', '2 εκ. απαντήσεις', '2 εκ.'],
    ['lt', '1,2 tūkst. atsakymų', '1,2 tūkst.'],
    ['lv', '2 tūkst. atbildes', '2 tūkst.'],
    ['et', '2 tuh vastust', '2 tuh'],
    ['eu', '1,2 mila erantzun', '1,2 mila'],
    ['eu', '1,2 M erantzun', '1,2 M'],
    ['is', '2 þ. svör', '2 þ.'],
    ['hr', '2 hilj. odgovora', '2 hilj.'],
    ['sq', '2 mijë përgjigje', '2 mijë'],
    ['uz', '2 ming javob', '2 ming'],
    ['tr', '1,2 Mn yanıt', '1,2 Mn'],
    ['sw', 'Majibu elfu 2', 'elfu 2'],
    ['si', 'පිළිතුරු ද2', 'ද2'],
    ['hy', '2 հզր պատասխան', '2 հզր'],
    ['ka', '2 ათ. პასუხი', '2 ათ.'],
    ['am', '2 ሺ ምላሾች', '2 ሺ'],
    ['zh-CN', '1.2亿条回复', '1.2亿'],
  ])('reads the compact %s count of %j as %j', (_locale, label, count) => {
    expect(parseReplyCount(label)).toBe(count)
  })

  it.each([
    '1,2 xyz. respostas',
    '12.5 xyz replies',
    '١٫٢ xyz رد',
    '۱٫۲۵۰ xyz پاسخ',
    '1,2 respostas',
  ])(
    'returns null for the fraction in %j, whose magnitude is unknown',
    (label) => {
      expect(parseReplyCount(label)).toBeNull()
    },
  )

  it.each([
    ['3 tapaa', '3'],
    ['2 Ergebnisse', '2'],
    ['5 nya svar', '5'],
    ['4 trả lời', '4'],
    ['1,234 xyz replies', '1,234'],
  ])('reads the count of %j as %j without a magnitude', (label, count) => {
    expect(parseReplyCount(label)).toBe(count)
  })

  it('ignores digits inside a mentioned handle', () => {
    expect(parseReplyCount('@user123 · 5 replies')).toBe('5')
  })

  it.each([[null], [undefined], [''], ['Ver respostas'], ['@user123 replied']])(
    'returns null for %j, which has no reply count',
    (label) => {
      expect(parseReplyCount(label)).toBeNull()
    },
  )
})
