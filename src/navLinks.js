import { ExternalLink, Inbox, LifeBuoy, Settings } from 'lucide-react'

// Mirrors license-manager's navLinks.js convention (a function, not a static
// array, since the Queue link depends on which desk is current). `desk` is
// the current desk if the page has one (Queue/Ticket); on a page with no
// single current desk (Admin), pass the agent's first desk so "Queue" still
// goes somewhere sensible.
export function getLinks({ desk, isDeskAdmin, isSuperAdmin } = {}) {
  return [
    ...(desk ? [{ to: `/d/${desk.slug}`, label: 'Tickets', icon: Inbox }] : []),
    { to: '/help', label: 'Customer portal', icon: ExternalLink, newTab: true },
    // Carries the current desk's slug so Admin opens on it instead of
    // defaulting to the first desk alphabetically.
    ...(isDeskAdmin || isSuperAdmin ? [{ to: desk ? `/admin?desk=${desk.slug}` : '/admin', label: 'Admin', icon: Settings }] : []),
  ]
}

// Reporter-facing pages (My Tickets, a ticket, Help center, an article,
// Account) use this instead: nobody there has agent_desks access, and Help
// center is public (spec decision 23). "My tickets" is left off the sidebar
// for now — email ingestion isn't live, so nobody has tickets yet; the
// /my-tickets route itself still works for anyone who lands on it directly.
export function getReporterLinks() {
  return [
    { to: '/help', label: 'Help center', icon: LifeBuoy },
  ]
}
