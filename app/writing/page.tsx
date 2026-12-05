import Shell from '@/components/Shell'

export const metadata = { title: 'Writing | Sparsh Shah' }

const POSTS = [
  {
    title: 'Adaptive Guardrails: Code-form attacks on retrieval-based AI safety memory',
    href: '/blog/adaptive-guardrails',
    kind: 'Research',
  },
  {
    title: 'Qualities I Want to Bring in My Life: Surrender',
    href: '/writing/surrender',
    kind: 'Blog',
  },
]

export default function WritingPage() {
  return (
    <Shell title="Writing">
      <ul className="posts">
        {POSTS.map(p => (
          <li key={p.href}>
            <a href={p.href} className="post">
              <span className="post-kind">{p.kind}</span>
              <span className="post-title">{p.title}</span>
              <span className="post-arrow" aria-hidden="true">→</span>
            </a>
          </li>
        ))}
      </ul>
    </Shell>
  )
}
