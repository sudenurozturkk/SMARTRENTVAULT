import { useState, useEffect, memo } from 'react'
import './ThemeToggle.css'

interface ThemeToggleProps {
  size?: 'small' | 'medium' | 'large'
}

export const ThemeToggle = memo(function ThemeToggle({ size = 'medium' }: ThemeToggleProps) {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const stored = localStorage.getItem('theme')
    return stored === 'light' ? 'light' : 'dark'
  })

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('theme', theme)
    
    if (theme === 'light') {
      document.documentElement.classList.add('light-theme')
      document.documentElement.classList.remove('dark-theme')
    } else {
      document.documentElement.classList.add('dark-theme')
      document.documentElement.classList.remove('light-theme')
    }
  }, [theme])

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark')
  }

  return (
    <button
      className={`theme-toggle-btn theme-toggle-${size}`}
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
      title={`Current: ${theme} mode - Click to switch`}
    >
      <span className="theme-icon">{theme === 'dark' ? '🌙' : '☀️'}</span>
    </button>
  )
})

export default ThemeToggle
