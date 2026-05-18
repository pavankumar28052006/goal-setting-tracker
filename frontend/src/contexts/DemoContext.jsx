import { createContext, useContext, useState } from 'react'

const DemoContext = createContext(null)

// Demo mode is on when VITE_DEMO_MODE=true in .env
// The role switcher shows up in the bottom-right corner
export function DemoProvider({ children }) {
  const isDemoMode = import.meta.env.VITE_DEMO_MODE === 'true' || true // always on for hackathon

  // Pre-seeded credentials for the demo personas
  const demoPersonas = [
    {
      label: 'Priya',
      sublabel: 'Employee',
      email: 'priya@atomquest.in',
      password: 'demo123',
      color: 'brand',
      initials: 'PS',
    },
    {
      label: 'Arjun',
      sublabel: 'Manager',
      email: 'arjun@atomquest.in',
      password: 'demo123',
      color: 'emerald',
      initials: 'AN',
    },
    {
      label: 'Kavitha',
      sublabel: 'Admin / HR',
      email: 'kavitha@atomquest.in',
      password: 'demo123',
      color: 'amber',
      initials: 'KH',
    },
  ]

  return (
    <DemoContext.Provider value={{ isDemoMode, demoPersonas }}>
      {children}
    </DemoContext.Provider>
  )
}

export function useDemo() {
  return useContext(DemoContext)
}
