// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/features/player-config/style.css', 'utf8')

const pseudoTarget = /(\.[\w-]+)(?:\[[^\]]*\])?::after\s*$/

function afterBlocks(): { target: string; declarations: string }[] {
  return [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].flatMap(([, selectors = '', declarations = '']) =>
    selectors.split(',').flatMap((selector) => {
      const target = selector.trim().match(pseudoTarget)?.[1]
      return target ? [{ target, declarations }] : []
    }),
  )
}

describe('player-config toggle knobs', () => {
  it('finds the positioned ::after knobs', () => {
    const targets = new Set(afterBlocks().map((block) => block.target))
    expect(targets).toContain('.ytp-menuitem-toggle-checkbox')
    expect(targets).toContain('.ytp-autonav-toggle-button')
  })

  it('resets the margin YouTube puts on every knob it positions with top or left', () => {
    const blocks = afterBlocks()
    const positioned = new Set(
      blocks.filter((block) => /(^|[\s;])(top|left)\s*:/.test(block.declarations)).map((block) => block.target),
    )
    const reset = new Set(
      blocks.filter((block) => /margin\s*:\s*0\s*!important/.test(block.declarations)).map((block) => block.target),
    )

    expect([...positioned].filter((target) => !reset.has(target))).toEqual([])
  })
})
