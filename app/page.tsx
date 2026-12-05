import Shell from '@/components/Shell'

function Hl({ href, children }: { href?: string; children: React.ReactNode }) {
  if (!href) return <strong className="hl">{children}</strong>
  return (
    <a className="hl" href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  )
}

export default function Page() {
  return (
    <Shell title="Hey, I'm Sparsh" avatar>
      <div className="prose">
        <p>
          Joining the Data Science Team as an intern at{' '}
          <Hl href="https://www.mackenzieinvestments.com/">Mackenzie Investments</Hl>.
        </p>
        <p>
          Management Engineering student at <Hl href="https://uwaterloo.ca/future-students/programs/management-engineering">Waterloo</Hl>, focused on data and AI.
        </p>
        <p>
          Currently on the Supplier Analytics team as a Data Analyst Intern at{' '}
          <Hl href="https://www.super.com/">Super.com</Hl>, running marketplace experiments and cutting booking errors by{' '}
          <Hl>20%</Hl>.
        </p>
        <p>
          Before that, I built dashboards and outage-data pipelines for labour planning as an Analytics Engineer Intern at{' '}
          <Hl href="https://modernniagara.com/">Modern Niagara</Hl>.
        </p>
        <p>
          Outside of work, I ran the <Hl href="https://www.hamiltonmarathon.ca/">Hamilton Marathon</Hl> in <Hl>4:50</Hl>, I&apos;m always on the hunt for a good cup of{' '}
          <Hl>coffee</Hl>, I&apos;ll watch just about any hockey, football, basketball or baseball game, and I love playing{' '}
          <Hl href="https://krillion.io">Krillion</Hl> (so much that I made my own rarity game,{' '}
          <a className="hl" href="/play">Outlier</a>).
        </p>
        <p className="muted">
          What I try to live by: be grateful, be curious, have good intentions, and keep working hard.
        </p>
      </div>
    </Shell>
  )
}
