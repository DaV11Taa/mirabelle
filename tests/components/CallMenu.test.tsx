import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CallMenu } from '@/components/site/CallMenu'
import { siteDict } from '@/lib/i18n/site'

/* The phone button in the header: a menu with a phone call and WhatsApp. */

const setup = (lang: 'en' | 'ka' = 'en') =>
  render(<CallMenu phone="+995568880032" phoneDisplay="+995 568 880 032" whatsappUrl="https://wa.me/995568880032" labels={siteDict[lang].call} />)
const button = () => screen.getByRole('button', { name: 'Call or message us' })
const menu = () => screen.queryByRole('menu')
const frame = () => act(() => new Promise((r) => requestAnimationFrame(() => r(null))))

describe('call menu', () => {
  it('is an icon button that still dials without JavaScript (a real tel: link)', () => {
    setup()
    expect(button().getAttribute('href')).toBe('tel:+995568880032')
    expect(button().textContent).toBe('') // icon only, named by aria-label
    expect(button().getAttribute('aria-haspopup')).toBe('menu')
    expect(button().getAttribute('aria-expanded')).toBe('false')
    expect(menu()).toBeNull()
  })
  it('opens with both choices, linked correctly', () => {
    setup()
    fireEvent.click(button())
    expect(button().getAttribute('aria-expanded')).toBe('true')
    const [call, wa] = screen.getAllByRole('menuitem')
    expect(call.getAttribute('href')).toBe('tel:+995568880032')
    expect(call.textContent).toContain('+995 568 880 032')
    expect(wa.getAttribute('href')).toBe('https://wa.me/995568880032')
    expect(wa.getAttribute('target')).toBe('_blank')
    expect(wa.getAttribute('rel')).toContain('noopener')
    expect(wa.textContent).toContain('(opens WhatsApp)')
  })
  it('clicking the button again, a choice, outside, or scrolling closes it', () => {
    setup()
    fireEvent.click(button())
    fireEvent.click(button())
    expect(menu()).toBeNull()

    fireEvent.click(button())
    fireEvent.click(screen.getAllByRole('menuitem')[1])
    expect(menu()).toBeNull()

    fireEvent.click(button())
    fireEvent.pointerDown(document.body)
    expect(menu()).toBeNull()

    fireEvent.click(button())
    fireEvent.scroll(window)
    expect(menu()).toBeNull()
  })
  it('works from the keyboard: open, arrows move, Escape returns to the button', async () => {
    setup()
    button().focus()
    fireEvent.keyDown(button(), { key: ' ' })
    await frame()
    const [call, wa] = screen.getAllByRole('menuitem')
    expect(document.activeElement).toBe(call)
    fireEvent.keyDown(call, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(wa)
    fireEvent.keyDown(wa, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(call)
    fireEvent.keyDown(call, { key: 'End' })
    expect(document.activeElement).toBe(wa)
    fireEvent.keyDown(wa, { key: 'Escape' })
    expect(menu()).toBeNull()
    expect(document.activeElement).toBe(button())
  })
  it('speaks Georgian on the Georgian page', () => {
    setup('ka')
    fireEvent.click(screen.getByRole('button', { name: siteDict.ka.call.aria }))
    expect(screen.getAllByRole('menuitem')[0].textContent).toContain('დარეკვა')
  })
})
