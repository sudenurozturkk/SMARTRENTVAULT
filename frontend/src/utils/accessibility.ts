// Accessibility utilities

// Focus management
export function focusElement(selector: string): void {
  const element = document.querySelector<HTMLElement>(selector)
  element?.focus()
}

export function focusFirstFocusable(container: HTMLElement): void {
  const focusable = container.querySelector<HTMLElement>(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  )
  focusable?.focus()
}

// Trap focus within a container (for modals)
export function trapFocus(container: HTMLElement): () => void {
  const focusableElements = container.querySelectorAll<HTMLElement>(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  )
  
  const firstElement = focusableElements[0]
  const lastElement = focusableElements[focusableElements.length - 1]

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Tab') return

    if (e.shiftKey) {
      if (document.activeElement === firstElement) {
        e.preventDefault()
        lastElement?.focus()
      }
    } else {
      if (document.activeElement === lastElement) {
        e.preventDefault()
        firstElement?.focus()
      }
    }
  }

  container.addEventListener('keydown', handleKeyDown)
  firstElement?.focus()

  return () => {
    container.removeEventListener('keydown', handleKeyDown)
  }
}

// Screen reader announcements
let announcer: HTMLElement | null = null

function getAnnouncer(): HTMLElement {
  if (!announcer) {
    announcer = document.createElement('div')
    announcer.setAttribute('aria-live', 'polite')
    announcer.setAttribute('aria-atomic', 'true')
    announcer.className = 'sr-only'
    document.body.appendChild(announcer)
  }
  return announcer
}

export function announce(message: string, priority: 'polite' | 'assertive' = 'polite'): void {
  const el = getAnnouncer()
  el.setAttribute('aria-live', priority)
  el.textContent = ''
  
  // Small delay to ensure screen reader picks up the change
  setTimeout(() => {
    el.textContent = message
  }, 100)
}

// Keyboard navigation helpers
export function handleArrowNavigation(
  e: KeyboardEvent,
  items: HTMLElement[],
  currentIndex: number,
  orientation: 'horizontal' | 'vertical' = 'vertical'
): number {
  const prevKey = orientation === 'vertical' ? 'ArrowUp' : 'ArrowLeft'
  const nextKey = orientation === 'vertical' ? 'ArrowDown' : 'ArrowRight'

  if (e.key === prevKey) {
    e.preventDefault()
    const newIndex = currentIndex > 0 ? currentIndex - 1 : items.length - 1
    items[newIndex]?.focus()
    return newIndex
  }

  if (e.key === nextKey) {
    e.preventDefault()
    const newIndex = currentIndex < items.length - 1 ? currentIndex + 1 : 0
    items[newIndex]?.focus()
    return newIndex
  }

  if (e.key === 'Home') {
    e.preventDefault()
    items[0]?.focus()
    return 0
  }

  if (e.key === 'End') {
    e.preventDefault()
    items[items.length - 1]?.focus()
    return items.length - 1
  }

  return currentIndex
}

// Skip link
export function createSkipLink(targetId: string, text = 'Skip to main content'): HTMLAnchorElement {
  const link = document.createElement('a')
  link.href = `#${targetId}`
  link.className = 'skip-link'
  link.textContent = text
  return link
}

// Reduced motion check
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// High contrast check
export function prefersHighContrast(): boolean {
  return window.matchMedia('(prefers-contrast: more)').matches
}

// Generate unique IDs for form elements
let idCounter = 0
export function generateId(prefix = 'id'): string {
  return `${prefix}-${++idCounter}`
}

// ARIA helpers
export function setAriaExpanded(element: HTMLElement, expanded: boolean): void {
  element.setAttribute('aria-expanded', String(expanded))
}

export function setAriaSelected(element: HTMLElement, selected: boolean): void {
  element.setAttribute('aria-selected', String(selected))
}

export function setAriaDisabled(element: HTMLElement, disabled: boolean): void {
  element.setAttribute('aria-disabled', String(disabled))
}

export default {
  focusElement,
  focusFirstFocusable,
  trapFocus,
  announce,
  handleArrowNavigation,
  createSkipLink,
  prefersReducedMotion,
  prefersHighContrast,
  generateId,
  setAriaExpanded,
  setAriaSelected,
  setAriaDisabled
}
