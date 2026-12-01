export const meta = {
  title: "How I built moster.dev",
  description:
    "The Bun pipeline, React 19 and Tailwind v4, the theme toggle, and how a change gets from qa to master.",
  date: "2026-12-01",
};

export const readingMinutes = 4;

export default function HowIBuiltMosterDev() {
  return (
    <>
      <p>
        This is a draft. I took it from the repo — the scripts, the config, and
        the git history — and I will edit the voice before it merges.
      </p>
      <h2>The Bun pipeline</h2>
      <p>
        Bun is the package manager, the dev server, the HTML bundler, and the
        test runner. This project does not use Vite, webpack, esbuild, or
        Next.js.
      </p>
      <p>
        <code>bun run dev</code> starts <code>scripts/dev.ts</code> under{" "}
        <code>bun --hot</code>. <code>Bun.serve</code> listens on port 3000 with
        hot reload and console forwarding. The <code>/</code> route and the
        catch-all both serve <code>src/index.html</code>. Images,{" "}
        <code>cv.pdf</code>, the favicon, and <code>robots.txt</code> are read
        from <code>public/</code>.
      </p>
      <p>
        <code>bun run build</code> runs <code>scripts/build.ts</code>.{" "}
        <code>Bun.build</code> bundles <code>src/index.html</code> into{" "}
        <code>dist/</code>, minifies, writes a linked sourcemap, and sets{" "}
        <code>process.env.NODE_ENV</code> to <code>production</code>. The
        Tailwind plugin is <code>bun-plugin-tailwind</code>. The script copies{" "}
        <code>public/</code> into <code>dist/</code>, copies the shell to{" "}
        <code>dist/404.html</code>, and writes{" "}
        <code>dist/articles/&lt;slug&gt;/index.html</code> for each article.{" "}
        <code>vercel.json</code> sets <code>trailingSlash</code> to false, so
        that file is the URL <code>/articles/&lt;slug&gt;</code>. Vercel builds
        with <code>bun run build</code> and publishes <code>dist/</code>.
      </p>
      <p>
        An article is a TSX module, not MDX. It exports <code>meta</code>,{" "}
        <code>readingMinutes</code>, and a default component. I add one by
        putting the file in <code>src/content/articles/</code> and registering
        it on the <code>modules</code> record in{" "}
        <code>src/content/articles/index.ts</code>. <code>getAllArticles</code>{" "}
        sorts by date, newest first.
      </p>
      <p>
        <code>bun run check</code> runs Biome, then <code>tsc --noEmit</code>.{" "}
        <code>tsconfig.json</code> has <code>strict</code> on.{" "}
        <code>bun test</code> runs the unit tests. The Husky pre-commit hook
        runs <code>bun run check</code>. GitHub Actions runs that check on pull
        requests and on pushes to <code>qa</code> and <code>master</code>: a
        frozen install, Playwright's Chromium, check, build,{" "}
        <code>bun test</code>, the dev Playwright suite, and the built-artifact
        suite. The job does not deploy.
      </p>
      <h2>React 19 and Tailwind v4</h2>
      <p>
        The UI depends on React 19, React DOM 19, and{" "}
        <code>react-router-dom</code> v7. <code>src/main.tsx</code> mounts the
        tree with <code>createRoot</code>, <code>StrictMode</code>, and{" "}
        <code>BrowserRouter</code>. <code>src/App.tsx</code> routes{" "}
        <code>/</code>, <code>/about</code>, <code>/articles</code>,{" "}
        <code>/articles/:slug</code>, <code>/projects</code>, <code>/uses</code>
        {", and a catch-all not-found page."}
      </p>
      <p>
        Each page renders its own <code>&lt;title&gt;</code> and{" "}
        <code>&lt;meta name="description"&gt;</code>. React 19 deduplicates the
        title. It does not dedupe meta tags, so <code>src/index.html</code>{" "}
        ships a title and no description meta. That title is the fallback before
        the app mounts. Article pages take the title and description from the
        article <code>meta</code>.
      </p>
      <p>
        Tailwind v4 enters through <code>@import "tailwindcss"</code> in{" "}
        <code>src/styles/globals.css</code>, with the typography plugin. Dark
        mode is the class variant{" "}
        <code>@custom-variant dark (&amp;:where(.dark, .dark *))</code>. Light
        tokens set the accent to <code>#e51636</code>. The <code>.dark</code>{" "}
        tokens set it to <code>#ff4f5e</code>. The <code>@theme</code> block
        maps the color tokens to utilities such as <code>bg-bg</code>,{" "}
        <code>text-fg</code>, and <code>text-accent</code>. Article text goes
        through <code>Prose</code> (<code>prose dark:prose-invert</code>).{" "}
        <code>article</code> and <code>.prose</code> are capped at 65ch. The
        font stacks in that file are system fonts. I do not load a hosted font.
      </p>
      <h2>The theme toggle</h2>
      <p>
        <code>useTheme</code> stores <code>light</code>, <code>dark</code>, or{" "}
        <code>system</code> in <code>localStorage</code> under{" "}
        <code>theme</code>. Anything else, or a storage error, is{" "}
        <code>system</code>. <code>system</code> follows{" "}
        <code>prefers-color-scheme</code>. The resolved theme toggles the{" "}
        <code>dark</code> class on <code>document.documentElement</code> and
        sets <code>theme-color</code> to <code>#09090b</code> or{" "}
        <code>#fafafa</code>.
      </p>
      <p>
        The header button does not cycle through <code>system</code>. It reads
        the resolved theme and writes the other one, <code>light</code> or{" "}
        <code>dark</code>. Its accessible name is "Switch to light theme" or
        "Switch to dark theme". The sun icon is hidden under <code>.dark</code>.
        The moon icon is hidden until <code>.dark</code>.
      </p>
      <p>
        A script in the head of <code>src/index.html</code> runs before React
        and applies the same class and <code>theme-color</code>, so the first
        paint matches the saved choice. After mount, the hook subscribes to{" "}
        <code>prefers-color-scheme</code> and reapplies the class while the
        choice is <code>system</code>.
      </p>
      <h2>How a change ships</h2>
      <p>
        Feature branches are cut from <code>qa</code>. Pull requests target{" "}
        <code>qa</code>. I open one with <code>scripts/open-pr.sh</code>. That
        script creates the pull request as the moster-dev GitHub App.{" "}
        <code>.github/CODEOWNERS</code> is <code>* @jlvmoster</code>, and the
        file says the owner reviews every change. The pull request is merged
        after that review. Merge commits in the history come from
        moster-dev[bot], from me, and from Cursor Agent.
      </p>
      <p>
        A release is a pull request from <code>qa</code> into{" "}
        <code>master</code>. Pull request #100 is one of those. It merged{" "}
        <code>qa</code>, and the commit message records a release of that{" "}
        <code>qa</code> commit (<code>668174f</code>) to <code>master</code>.
      </p>
      <p>
        GitHub Actions does not deploy. Vercel Git Integration does. A pull
        request branch gets a preview, and <code>master</code> is production.
        The repo has no deploy credentials in Actions secrets. The Vercel GitHub
        App authenticates the deploy.
      </p>
      <p>
        Dependabot opens grouped Bun version bumps against <code>qa</code>,
        weekly, with an open pull request limit of 5. Pull request #85 pointed
        those version updates at <code>qa</code>.
      </p>
    </>
  );
}
