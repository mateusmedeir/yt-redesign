import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { afterMutations, WAIT } from '../wait'
import {
  $,
  getStatsBlocks,
  formatCompact,
  expandDescription,
  getInfoText,
  loadFixture,
  getMetadata,
  mountWatchMenu,
  isNativeLineHidable,
  setTooltip,
  setVisibleLine,
  getShownStats,
  showOnlyTooltip,
  startWatchPage,
  stopWatchPage,
} from './watch-menu-page'

beforeEach(startWatchPage)

afterEach(stopWatchPage)

describe('watch-menu views and date', () => {
  beforeEach(() => {
    loadFixture('public')
  })

  it('writes page text as text, never as markup', () => {
    const markup = '<img src="x" onerror="alert(1)">'
    showOnlyTooltip(`1,000 views • ${markup}`)

    mountWatchMenu()

    expect(getShownStats()).toEqual([formatCompact(1000), markup])
    expect(getStatsBlocks()[0]!.querySelectorAll('img')).toHaveLength(2)
  })

  it.each([
    ['German', '449.684.641 Aufrufe • 23.04.2005', 449684641, '23.04.2005'],
    [
      'French',
      '1\u202f234\u00a0567 vues • 23 avr. 2005',
      1234567,
      '23 avr. 2005',
    ],
    ['Indian grouping', '12,34,567 views • 1 May 2026', 1234567, '1 May 2026'],
    ['Chinese', '7000次观看 • 2026年5月1日', 7000, '2026年5月1日'],
    [
      'live',
      '1,234 watching now • Started streaming 2 hours ago',
      1234,
      'Started streaming 2 hours ago',
    ],
  ])('reads a %s tooltip', (_, tooltip, count, date) => {
    showOnlyTooltip(tooltip)

    mountWatchMenu()

    expect(getShownStats()).toEqual([formatCompact(count), date])
  })

  it.each([
    ['an abbreviated count', ['1.2M views', '2d ago'], ['1.2M', '2d ago']],
    [
      'a magnitude written as a word, kept whole',
      ['7 mil visualizações', 'há 6 dias'],
      ['7 mil visualizações', 'há 6 dias'],
    ],
    [
      'a Korean count that does not open the text',
      ['조회수 7.1만회', '6일 전'],
      ['7.1만', '6일 전'],
    ],
    [
      'the date after a hashtag and a second count',
      ['12K views', '#shorts', '1,234 watching now', '2d ago'],
      ['12K', '2d ago'],
    ],
    [
      'a small count, kept whole',
      ['12 views', '1h ago'],
      ['12 views', '1h ago'],
    ],
  ])('shows %s from the visible line', (_, segments, expected) => {
    setVisibleLine(...segments)

    mountWatchMenu()

    expect(getShownStats()).toEqual(expected)
  })

  it('picks the tooltip date by what it is, not by where it is', () => {
    showOnlyTooltip('1,000 views • #shorts • 23.04.2005 • SAN DIEGO ZOO')

    mountWatchMenu()

    expect(getShownStats()).toEqual([formatCompact(1000), '23.04.2005'])
  })

  it('skips a link among the visible segments when picking the date', () => {
    setVisibleLine('12K views', 'SAN DIEGO ZOO', '2d ago')
    const link = document.createElement('a')
    link.textContent = 'SAN DIEGO ZOO'
    $('#info > span:nth-child(2)', getInfoText()).replaceChildren(link)

    mountWatchMenu()

    expect(getShownStats()).toEqual(['12K', '2d ago'])
  })

  it('reads a grouped count that does not open the tooltip', () => {
    showOnlyTooltip('조회수 449,684,641회 • 2005. 4. 23.')

    mountWatchMenu()

    expect(getShownStats()).toEqual([formatCompact(449684641), '2005. 4. 23.'])
  })

  it('formats counts in the language of the page', () => {
    document.documentElement.lang = 'de'
    showOnlyTooltip('449.684.641 Aufrufe • 23.04.2005')

    mountWatchMenu()
    const shown = getShownStats()[0]
    document.documentElement.removeAttribute('lang')

    expect(shown).toBe(
      new Intl.NumberFormat('de', {
        notation: 'compact',
        maximumFractionDigits: 1,
      }).format(449684641),
    )
  })

  it('shows a small count the same way with and without the tooltip', async () => {
    setVisibleLine('12 views', '1h ago')
    mountWatchMenu()
    const withoutTooltip = getShownStats()[0]

    const tooltip = document.createElement('tp-yt-paper-tooltip')
    tooltip.innerHTML = '<div id="tooltip">12 views • May 1, 2026</div>'
    await afterMutations(getMetadata(), () => getInfoText().append(tooltip))

    expect(getShownStats()).toEqual([withoutTooltip, 'May 1, 2026'])
  })

  it('does not read an abbreviated tooltip count as an exact one', () => {
    showOnlyTooltip('1.2M views • May 1, 2026')

    mountWatchMenu()

    expect(getStatsBlocks()).toEqual([])
  })

  it.each([
    ['only a count and a hashtag', ['12K views', '#shorts']],
    ['a premiere without views', ['Premiered Nov 21, 2026']],
    ['an upcoming premiere', ['Premieres Nov 30, 2026', 'Notify me']],
    ['a video without views', ['No views', '1h ago']],
    ['an empty line', []],
  ])('keeps YouTube’s line for %s', (_, segments) => {
    setVisibleLine(...segments)

    expect(mountWatchMenu()).toBe(true)

    expect(getStatsBlocks()).toEqual([])
    expect(isNativeLineHidable()).toBe(false)
  })
})

describe('watch-menu when the description expands', () => {
  beforeEach(() => {
    loadFixture('public')
  })

  it('renders the same compact count collapsed and expanded', async () => {
    mountWatchMenu()
    const collapsed = getShownStats()

    await expandDescription('449,779,814 views', 'Apr 23, 2005')

    expect(collapsed).toEqual(['449M', 'Apr 23, 2005'])
    expect(getShownStats()).toEqual(collapsed)
  })

  it('keeps the count when the full line arrives before the description is marked expanded', async () => {
    mountWatchMenu()

    await afterMutations(getMetadata(), () =>
      setVisibleLine('449,779,814 views', 'Apr 23, 2005'),
    )

    expect(getShownStats()).toEqual(['449M', 'Apr 23, 2005'])
  })

  it('keeps the count read from the line when there is no tooltip', async () => {
    loadFixture('signedIn')
    mountWatchMenu()

    await expandDescription('7,034 views', 'Nov 23, 2026')

    expect(getShownStats()).toEqual(['7K', 'Nov 23, 2026'])
  })

  it('keeps a count under a thousand as it was while collapsed', async () => {
    setTooltip('12 views • May 1, 2026')
    $('#info > span', getInfoText()).textContent = '12 views'
    mountWatchMenu()

    await expandDescription('12 views', 'May 1, 2026')

    expect(getShownStats()).toEqual(['12 views', 'May 1, 2026'])
  })

  it('formats the full count when the collapsed magnitude was a word', async () => {
    setVisibleLine('7 mil visualizações', 'há 6 dias')
    mountWatchMenu()

    await expandDescription('7.034 visualizações', '23 de nov. de 2026')

    expect(getShownStats()).toEqual([formatCompact(7034), '23 de nov. de 2026'])
  })

  it('formats the full count compactly when it never saw the collapsed line', () => {
    getMetadata().removeAttribute('description-collapsed')
    setVisibleLine('449,779,814 views', 'Apr 23, 2005')

    mountWatchMenu()

    expect(getShownStats()).toEqual([formatCompact(449779814), 'Apr 23, 2005'])
  })

  it('does not reuse the count of another video', async () => {
    mountWatchMenu()

    getMetadata().setAttribute('video-id', 'video000001')
    await expandDescription('1,234 views', 'May 1, 2026')

    expect(getShownStats()).toEqual([formatCompact(1234), 'May 1, 2026'])
  })

  it('follows a live count that grows past a thousand while collapsed', async () => {
    setVisibleLine('856 watching now', 'Started streaming 2 hours ago')
    mountWatchMenu()

    setVisibleLine('1,002 watching now', 'Started streaming 2 hours ago')

    await vi.waitFor(() => expect(getShownStats()[0]).toBe(formatCompact(1002)), WAIT)
  })

  it('keeps following a live count written in full', async () => {
    setVisibleLine('1,234 watching now', 'Started streaming 2 hours ago')
    mountWatchMenu()

    setVisibleLine('2,345 watching now', 'Started streaming 2 hours ago')

    await vi.waitFor(() => expect(getShownStats()[0]).toBe(formatCompact(2345)), WAIT)
  })
})

describe('watch-menu on a live video', () => {
  const started = 'Started streaming on Nov 27, 2026'

  beforeEach(() => {
    loadFixture('public')
  })

  const countLabel = () => $('#view-count', getInfoText())

  function renderCollapsedLive(count: string, date = started): void {
    getMetadata().setAttribute('description-collapsed', '')
    countLabel().setAttribute('aria-label', `${count}  `)
    setVisibleLine(date, '', '', '')
    const tooltip = document.createElement('tp-yt-paper-tooltip')
    tooltip.innerHTML = '<div id="tooltip"></div>'
    tooltip.firstElementChild!.textContent = `${count} • ${date} • #news`
    getInfoText().append(tooltip)
  }

  async function expandLive(): Promise<void> {
    await afterMutations(getMetadata(), () => {
      getMetadata().removeAttribute('description-collapsed')
      $('tp-yt-paper-tooltip', getInfoText()).remove()
    })
  }

  it.each([
    ['under a thousand', '696 watching now', () => '696 watching now'],
    ['over a thousand', '1,696 watching now', () => formatCompact(1696)],
  ])(
    'keeps the block while the description is expanded, %s',
    async (_, count, shown) => {
      renderCollapsedLive(count)
      mountWatchMenu()
      const collapsed = getShownStats()

      await expandLive()

      expect(collapsed).toEqual([shown(), started])
      expect(getShownStats()).toEqual(collapsed)
      expect(getStatsBlocks()).toHaveLength(1)
      expect(isNativeLineHidable()).toBe(true)
    },
  )

  it('follows the count while expanded, when only the label changes', async () => {
    renderCollapsedLive('696 watching now')
    mountWatchMenu()
    await expandLive()

    countLabel().setAttribute('aria-label', '702 watching now')

    await vi.waitFor(
      () => expect(getShownStats()).toEqual(['702 watching now', started]),
      WAIT,
    )
  })

  it('follows the label of a count node YouTube re-created', async () => {
    renderCollapsedLive('696 watching now')
    mountWatchMenu()
    await expandLive()
    const replacement = countLabel().cloneNode(true) as HTMLElement
    await afterMutations(getMetadata(), () => countLabel().replaceWith(replacement))

    replacement.setAttribute('aria-label', '702 watching now')

    await vi.waitFor(
      () => expect(getShownStats()[0]).toBe('702 watching now'),
      WAIT,
    )
  })

  it('stops following the label on abort', async () => {
    renderCollapsedLive('696 watching now')
    mountWatchMenu()
    stopWatchPage()

    await afterMutations(getMetadata(), () => {
      countLabel().setAttribute('aria-label', '702 watching now')
      getInfoText().append(document.createElement('span'))
    })

    expect(getStatsBlocks()).toEqual([])
    expect(isNativeLineHidable()).toBe(false)
  })

  it.each(['2026/11/27 に配信開始', '2026年11月27日にライブ配信開始'])(
    'does not take a date that opens with digits for the count: %s',
    async (date) => {
      renderCollapsedLive('696 watching now', date)
      mountWatchMenu()

      await expandLive()

      expect(getShownStats()).toEqual(['696 watching now', date])
    },
  )

  it.each(['27 Nov 2026', '3 days ago', '3 watching days'])(
    'takes the date that opens with digits for what it is: %s',
    async (date) => {
      renderCollapsedLive('3 watching now', date)
      mountWatchMenu()

      await expandLive()

      expect(getShownStats()).toEqual(['3 watching now', date])
    },
  )

  it.each([
    ['an outdated count', '857 watching now', '856 watching now'],
    ['a grouped outdated count', '1,002 watching now', '999 watching now'],
  ])('does not take %s in the line for the date', async (_, label, stale) => {
    countLabel().setAttribute('aria-label', label)
    setVisibleLine(stale, started)

    mountWatchMenu()

    expect(getShownStats()[1]).toBe(started)
  })

  it.each([
    ['7.034 visualizações', '7 mil visualizações', () => formatCompact(7034)],
    ['조회수 71,034회', '조회수 7.1만회', () => '7.1만'],
  ])(
    'knows the shortened form of %s in the line is the count',
    (label, written, shown) => {
      countLabel().setAttribute('aria-label', label)
      setVisibleLine(written, '3 days ago')

      mountWatchMenu()

      expect(getShownStats()).toEqual([shown(), '3 days ago'])
    },
  )

  it('does not take another K count for the views', async () => {
    countLabel().setAttribute('aria-label', '50,891 views')
    setVisibleLine('173K hype points', 'Nov 29, 2026')

    mountWatchMenu()

    expect(getShownStats()).toEqual([formatCompact(50891), 'Nov 29, 2026'])
  })

  it('does not freeze a count written in the line while expanded', async () => {
    setVisibleLine('856 watching now', started)
    mountWatchMenu()
    await expandDescription('856 watching now', started)

    setVisibleLine('902 watching now', started)

    await vi.waitFor(
      () => expect(getShownStats()[0]).toBe('902 watching now'),
      WAIT,
    )
  })
})

describe('watch-menu with the animated view counter', () => {
  beforeEach(() => {
    loadFixture('public')
  })

  interface LineState {
    label: string
    line: string
    tooltip?: string
  }

  function render({ label, line, tooltip }: LineState): void {
    getMetadata().toggleAttribute('description-collapsed', !!tooltip)
    const viewCount = $('#view-count', getInfoText())
    viewCount.setAttribute('aria-label', `${label}  `)
    viewCount.replaceChildren(
      document.createElement('yt-animated-rolling-number'),
    )
    $('#info', getInfoText()).replaceChildren(...(line ? [line] : []))
    $('tp-yt-paper-tooltip', getInfoText())?.remove()
    if (!tooltip) return

    const element = document.createElement('tp-yt-paper-tooltip')
    element.innerHTML = '<div id="tooltip"></div>'
    element.firstElementChild!.textContent = tooltip
    getInfoText().append(element)
  }

  const started = 'Started streaming on Nov 17, 2026'

  it.each([
    [
      'a live video',
      {
        label: '172 watching now',
        line: started,
        tooltip: `172 watching now • ${started}`,
      },
      { label: '172 watching now', line: started },
      () => ['172 watching now', started],
    ],
    [
      'a video',
      {
        label: '50K views',
        line: '',
        tooltip: '50,891 views • Nov 29, 2026',
      },
      { label: '50,891 views', line: 'Nov 29, 2026' },
      () => [formatCompact(50891), 'Nov 29, 2026'],
    ],
  ])(
    'keeps the block of %s through expand and collapse',
    async (_, collapsed, expanded, shown) => {
      render(collapsed)
      mountWatchMenu()
      expect(getShownStats()).toEqual(shown())

      for (const state of [expanded, collapsed, expanded]) {
        await afterMutations(getMetadata(), () => render(state))

        expect(getShownStats()).toEqual(shown())
        expect(getStatsBlocks()).toHaveLength(1)
        expect(isNativeLineHidable()).toBe(true)
      }
    },
  )

  it('prefers the exact tooltip count to a label shortened in words', () => {
    render({
      label: '50 mil visualizações',
      line: '',
      tooltip: '50.891 visualizações • 29 de nov. de 2026',
    })

    mountWatchMenu()

    expect(getShownStats()).toEqual([formatCompact(50891), '29 de nov. de 2026'])
  })

  it('follows a date written as bare text in the line', async () => {
    render({ label: '172 watching now', line: started })
    mountWatchMenu()

    $('#info', getInfoText()).firstChild!.textContent = '3 days ago'

    await vi.waitFor(
      () => expect(getShownStats()[1]).toBe('3 days ago'),
      WAIT,
    )
  })

  it('stops listening to a count node YouTube replaced', async () => {
    render({ label: '1,696 watching now', line: started })
    mountWatchMenu()
    const replaced = $('#view-count', getInfoText())
    await afterMutations(getMetadata(), () =>
      replaced.replaceWith(replaced.cloneNode(true)),
    )
    const shown = getShownStats()
    expect(getStatsBlocks()).toHaveLength(1)

    document.documentElement.lang = 'de'
    replaced.setAttribute('aria-label', '2,000 watching now')
    await afterMutations(getMetadata(), () =>
      getMetadata().append(document.createElement('div')),
    )
    document.documentElement.removeAttribute('lang')

    expect(getShownStats()).toEqual(shown)
  })
})
