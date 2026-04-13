import Link from 'next/link';

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <span className="text-xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Thinkzaar
          </span>
          <nav className="flex items-center gap-4">
            <Link href="/problems" className="text-sm text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors">
              Problems
            </Link>
            <Link href="/auth/login" className="text-sm px-4 py-2 rounded-lg bg-zinc-900 text-white dark:bg-white dark:text-zinc-900 hover:opacity-90 transition-opacity">
              Sign in
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto px-6 py-24 flex flex-col items-center text-center">
        <span className="inline-block mb-4 px-3 py-1 rounded-full text-xs font-medium bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
          Now in Beta
        </span>
        <h1 className="text-5xl font-bold tracking-tight text-zinc-900 dark:text-white max-w-3xl leading-tight">
          Crowd-Powered{' '}
          <span className="text-indigo-600 dark:text-indigo-400">Problem Solving</span>{' '}
          & Innovation
        </h1>
        <p className="mt-6 text-lg text-zinc-600 dark:text-zinc-400 max-w-xl leading-relaxed">
          Post real-world challenges, submit versioned solutions, collaborate with a trusted community, and build a reputation that matters.
        </p>
        <div className="mt-10 flex flex-col sm:flex-row gap-4">
          <Link
            href="/auth/register"
            className="px-6 py-3 rounded-xl bg-indigo-600 text-white font-semibold hover:bg-indigo-700 transition-colors"
          >
            Post a Problem
          </Link>
          <Link
            href="/problems"
            className="px-6 py-3 rounded-xl border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            Browse Problems
          </Link>
        </div>

        <div className="mt-24 grid grid-cols-1 sm:grid-cols-3 gap-8 w-full max-w-4xl text-left">
          <div className="p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <div className="text-2xl mb-3">🎯</div>
            <h3 className="font-semibold text-zinc-900 dark:text-white mb-2">Post Challenges</h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Individuals and organizations submit real-world problems with full context and acceptance criteria.
            </p>
          </div>
          <div className="p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <div className="text-2xl mb-3">🔬</div>
            <h3 className="font-semibold text-zinc-900 dark:text-white mb-2">Iterative Solutions</h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Solvers submit versioned, editable solutions. Full edit history preserved. Community upvotes the best ideas.
            </p>
          </div>
          <div className="p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <div className="text-2xl mb-3">⭐</div>
            <h3 className="font-semibold text-zinc-900 dark:text-white mb-2">Trust & Reputation</h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Every action builds your reputation score. The best contributors rise through transparent, auditable metrics.
            </p>
          </div>
        </div>
      </main>

      <footer className="border-t border-zinc-200 dark:border-zinc-800 py-6">
        <div className="max-w-6xl mx-auto px-6 flex items-center justify-between text-xs text-zinc-500">
          <span>© {new Date().getFullYear()} Thinkzaar</span>
          <span>Built with Next.js · PostgreSQL · Redis</span>
        </div>
      </footer>
    </div>
  );
}
