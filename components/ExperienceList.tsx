import Image from 'next/image'

const sans = "Satoshi, system-ui, -apple-system, sans-serif"
const body = "Satoshi, system-ui, -apple-system, sans-serif"

type Role = {
  title: string
  company: string
  href: string
  logo: string
  location: string
  period: string
  incoming?: boolean
  description: string
}

export const ROLES: Role[] = [
  {
    title: 'Data Science Intern',
    company: 'Mackenzie Investments',
    href: 'https://www.mackenzieinvestments.com/',
    logo: '/logos/logo-mackenzie.png',
    location: 'Toronto, ON',
    period: 'Winter 2027',
    incoming: true,
    description: 'Joining the Data Science Team in January 2027.',
  },
  {
    title: 'Data Analyst Intern',
    company: 'Super.com',
    href: 'https://www.super.com/',
    logo: '/logos/logo-super.png',
    location: 'San Francisco, CA',
    period: 'Fall 2026',
    description:
      'On the Supplier Analytics team, I ran marketplace rate-matching (MRM) experiments to spot growth opportunities, then pitched them to suppliers and saw them through to launch, growing GMV and bookings. I also dug into the causes of booking errors and partnered with suppliers on targeted fixes that cut errors by 20%.',
  },
  {
    title: 'Analytics Engineer Intern',
    company: 'Modern Niagara',
    href: 'https://modernniagara.com/',
    logo: '/logos/logo-modern-niagara-mark.png',
    location: 'Vaughan, ON',
    period: 'Summer 2026',
    description:
      'On the company\'s sole data team, I built scalable dashboards to track labour demand and inform large capital expenditures on equipment. I also built ETL pipelines that pull power outage data from an external API every day, enabling labour planning across 15 locations.',
  },
]

export default function ExperienceList() {
  return (
    <section aria-label="Experience" style={{ margin: '8px 0 40px' }}>
      <style>{`
        .xp-item { transition: transform .2s ease; }
        .xp-item:hover { transform: translateX(3px); }
        .xp-item:hover .xp-logo { box-shadow: 0 4px 16px rgba(0,0,0,0.25); transform: scale(1.05); }
        .xp-logo { transition: transform .2s ease, box-shadow .2s ease; }
        .xp-co { color: var(--fg); text-decoration: none; border-bottom: 1px solid var(--line); transition: border-color .2s ease; }
        .xp-co:hover { border-color: var(--fg); }
      `}</style>


      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 28 }}>
        {ROLES.map(role => (
          <li key={role.company} className="xp-item" style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
            <div
              className="xp-logo"
              style={{
                width: 40, height: 40, flexShrink: 0, borderRadius: 10, border: '1px solid var(--line)',
                background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
            >
              <Image src={role.logo} alt={`${role.company} logo`} width={24} height={24} style={{ objectFit: 'contain' }} />
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12, rowGap: 2 }}>
                <span style={{ fontFamily: sans, fontSize: 17, fontWeight: 700, color: 'var(--fg)', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  {role.title}
                  {role.incoming && (
                    <span style={{
                      fontSize: 11, fontWeight: 500, letterSpacing: 0.2, color: 'var(--fg)', background: 'var(--chip-bg)',
                      border: '1px solid var(--chip-border)', backdropFilter: 'blur(4px)', borderRadius: 999, padding: '1px 8px',
                    }}>
                      Incoming
                    </span>
                  )}
                </span>
                <span style={{ fontFamily: sans, fontSize: 14, color: 'var(--fg-muted)', whiteSpace: 'nowrap' }}>{role.period}</span>
              </div>

              <div style={{ fontFamily: sans, fontSize: 15, color: 'var(--fg-2)', margin: '3px 0 6px' }}>
                <a className="xp-co" href={role.href} target="_blank" rel="noreferrer">{role.company}</a>
                <span style={{ margin: '0 6px', color: 'var(--fg-muted)' }}>·</span>
                {role.location}
              </div>

              <p style={{ fontFamily: body, fontSize: 16, color: 'var(--fg-soft)', lineHeight: 1.6, margin: 0 }}>
                {role.description}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}
